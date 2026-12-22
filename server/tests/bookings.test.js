import request from 'supertest';
import bcrypt from 'bcrypt';
import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { floorToSlot, SLOT_MS } from '../src/utils/slots.js';
import { setupTestDB } from './setup.js';

setupTestDB();
const app = createApp();

async function createAndLogin(role, email, name) {
  const password = 'Password123!';
  const passwordHash = await bcrypt.hash(password, 4);
  await User.create({ name, email, passwordHash, role });
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return { token: res.body.token, user: res.body.user };
}

function futureSlot(offsetSlots) {
  const base = floorToSlot(new Date());
  return new Date(base.getTime() + offsetSlots * SLOT_MS).toISOString();
}

describe('Bookings & Conflict Prevention API', () => {
  let adminToken;
  let devOneToken;
  let devTwoToken;
  let envId;

  beforeEach(async () => {
    ({ token: adminToken } = await createAndLogin('admin', 'admin@example.com', 'Admin'));
    ({ token: devOneToken } = await createAndLogin('developer', 'dev1@example.com', 'Dev One'));
    ({ token: devTwoToken } = await createAndLogin('developer', 'dev2@example.com', 'Dev Two'));

    const envRes = await request(app)
      .post('/api/environments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'staging-api-01', type: 'staging' });
    envId = envRes.body.environment.id;
  });

  it('creates a booking with 30-min UTC slots and reflects busy status on dashboard', async () => {
    const startTime = futureSlot(0);
    const endTime = futureSlot(2);

    const res = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${devOneToken}`)
      .send({
        environmentId: envId,
        startTime,
        endTime,
        purpose: 'Verify JWT refresh flow',
        branch: 'feat/jwt-refresh'
      });

    expect(res.status).toBe(201);
    expect(res.body.booking.slots).toHaveLength(2);
    expect(res.body.booking.status).toBe('active');

    const envList = await request(app)
      .get('/api/environments')
      .set('Authorization', `Bearer ${devTwoToken}`);
    expect(envList.status).toBe(200);
    expect(envList.body.items[0].status).toBe('busy');
    expect(envList.body.items[0].currentBooking.branch).toBe('feat/jwt-refresh');
  });

  it('rejects unaligned times, past times, and inactive environments', async () => {
    const unaligned = new Date(Date.now() + 60 * 60 * 1000);
    unaligned.setUTCMinutes(17, 0, 0);

    const unalignedRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${devOneToken}`)
      .send({
        environmentId: envId,
        startTime: unaligned.toISOString(),
        endTime: futureSlot(4),
        purpose: 'Bad alignment',
        branch: 'fix/align'
      });
    expect(unalignedRes.status).toBe(400);

    const pastRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${devOneToken}`)
      .send({
        environmentId: envId,
        startTime: futureSlot(-3),
        endTime: futureSlot(-1),
        purpose: 'Past booking',
        branch: 'fix/past'
      });
    expect(pastRes.status).toBe(400);

    await request(app)
      .patch(`/api/environments/${envId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    const inactiveRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${devOneToken}`)
      .send({
        environmentId: envId,
        startTime: futureSlot(2),
        endTime: futureSlot(4),
        purpose: 'Inactive env',
        branch: 'feat/inactive'
      });
    expect(inactiveRes.status).toBe(400);
  });

  it('prevents double booking under two simultaneous conflicting requests (201 vs 409)', async () => {
    const payloadOne = {
      environmentId: envId,
      startTime: futureSlot(2),
      endTime: futureSlot(4),
      purpose: 'Concurrent request A',
      branch: 'feat/concurrent-a'
    };
    const payloadTwo = {
      environmentId: envId,
      startTime: futureSlot(3),
      endTime: futureSlot(5),
      purpose: 'Concurrent request B',
      branch: 'feat/concurrent-b'
    };

    const [resA, resB] = await Promise.all([
      request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${devOneToken}`)
        .send(payloadOne),
      request(app)
        .post('/api/bookings')
        .set('Authorization', `Bearer ${devTwoToken}`)
        .send(payloadTwo)
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
  });

  it('releases an active booking early, frees remaining slots, and preserves history', async () => {
    const createRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${devOneToken}`)
      .send({
        environmentId: envId,
        startTime: futureSlot(0),
        endTime: futureSlot(4),
        purpose: 'Long QA run',
        branch: 'feat/long-qa'
      });

    expect(createRes.status).toBe(201);
    const bookingId = createRes.body.booking.id;

    // Another developer cannot release someone else's booking
    const forbiddenRelease = await request(app)
      .post(`/api/bookings/${bookingId}/release`)
      .set('Authorization', `Bearer ${devTwoToken}`);
    expect(forbiddenRelease.status).toBe(403);

    // Owner releases early
    const releaseRes = await request(app)
      .post(`/api/bookings/${bookingId}/release`)
      .set('Authorization', `Bearer ${devOneToken}`);
    expect(releaseRes.status).toBe(200);
    expect(releaseRes.body.booking.status).toBe('released');
    expect(releaseRes.body.booking.releasedAt).toBeTruthy();

    // Another developer can now immediately book the freed window
    const rebookRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${devTwoToken}`)
      .send({
        environmentId: envId,
        startTime: futureSlot(0),
        endTime: futureSlot(2),
        purpose: 'Take over freed env',
        branch: 'feat/takeover'
      });
    expect(rebookRes.status).toBe(201);

    // History retains both the released booking and the new active booking
    const historyRes = await request(app)
      .get(`/api/bookings?environmentId=${envId}`)
      .set('Authorization', `Bearer ${devOneToken}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.items).toHaveLength(2);
    expect(historyRes.body.items.map((b) => b.status).sort()).toEqual(['active', 'released']);
  });

  it('allows owner or admin to cancel upcoming booking and frees slots', async () => {
    const createRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${devOneToken}`)
      .send({
        environmentId: envId,
        startTime: futureSlot(4),
        endTime: futureSlot(6),
        purpose: 'Upcoming demo',
        branch: 'demo/upcoming'
      });

    const bookingId = createRes.body.booking.id;

    const forbiddenCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${devTwoToken}`);
    expect(forbiddenCancel.status).toBe(403);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${devOneToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.booking.status).toBe('cancelled');
    expect(cancelRes.body.booking.slots).toEqual([]);

    const rebookRes = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${devTwoToken}`)
      .send({
        environmentId: envId,
        startTime: futureSlot(4),
        endTime: futureSlot(6),
        purpose: 'Rebook cancelled slot',
        branch: 'feat/rebook'
      });
    expect(rebookRes.status).toBe(201);
  });
});
