import request from 'supertest';
import bcrypt from 'bcrypt';
import { describe, it, expect, beforeEach } from 'vitest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { setupTestDB } from './setup.js';

setupTestDB();
const app = createApp();

async function createAndLogin(role = 'developer', email = `${role}@example.com`) {
  const password = 'Password123!';
  const passwordHash = await bcrypt.hash(password, 4);
  await User.create({
    name: role === 'admin' ? 'Admin User' : 'Dev User',
    email,
    passwordHash,
    role
  });

  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
}

describe('Environments API', () => {
  let adminToken;
  let devToken;

  beforeEach(async () => {
    adminToken = await createAndLogin('admin', 'admin@example.com');
    devToken = await createAndLogin('developer', 'dev@example.com');
  });

  it('rejects unauthenticated requests to /api/environments', async () => {
    const res = await request(app).get('/api/environments');
    expect(res.status).toBe(401);
  });

  it('prevents developers from creating or updating environments (403)', async () => {
    const createRes = await request(app)
      .post('/api/environments')
      .set('Authorization', `Bearer ${devToken}`)
      .send({ name: 'staging-01', type: 'staging' });

    expect(createRes.status).toBe(403);

    const adminCreate = await request(app)
      .post('/api/environments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'staging-01', type: 'staging' });

    const envId = adminCreate.body.environment.id;

    const patchRes = await request(app)
      .patch(`/api/environments/${envId}`)
      .set('Authorization', `Bearer ${devToken}`)
      .send({ isActive: false });

    expect(patchRes.status).toBe(403);
  });

  it('allows admin to create, edit, and deactivate environments, and prevents duplicates', async () => {
    const createRes = await request(app)
      .post('/api/environments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'qa-payments-01',
        type: 'qa',
        url: 'https://qa-payments-01.example.com',
        description: 'Stripe sandbox'
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.environment.slug).toBe('qa-payments-01');
    expect(createRes.body.environment.isActive).toBe(true);

    const dupRes = await request(app)
      .post('/api/environments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'qa-payments-01', type: 'qa' });
    expect(dupRes.status).toBe(409);

    const envId = createRes.body.environment.id;
    const patchRes = await request(app)
      .patch(`/api/environments/${envId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ description: 'Updated Stripe sandbox', isActive: false });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.environment.description).toBe('Updated Stripe sandbox');
    expect(patchRes.body.environment.isActive).toBe(false);
  });

  it('supports pagination, type filter, active filter, and search query', async () => {
    await request(app)
      .post('/api/environments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'staging-api-01', type: 'staging' });
    await request(app)
      .post('/api/environments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'qa-checkout-01', type: 'qa' });
    const inactiveRes = await request(app)
      .post('/api/environments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'demo-legacy-01', type: 'demo' });

    await request(app)
      .patch(`/api/environments/${inactiveRes.body.environment.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    const activeOnly = await request(app)
      .get('/api/environments?page=1&limit=10&active=true')
      .set('Authorization', `Bearer ${devToken}`);
    expect(activeOnly.status).toBe(200);
    expect(activeOnly.body.items).toHaveLength(2);
    expect(activeOnly.body.pagination.total).toBe(2);

    const qaFiltered = await request(app)
      .get('/api/environments?type=qa')
      .set('Authorization', `Bearer ${devToken}`);
    expect(qaFiltered.status).toBe(200);
    expect(qaFiltered.body.items).toHaveLength(1);
    expect(qaFiltered.body.items[0].name).toBe('qa-checkout-01');

    const allWithInactive = await request(app)
      .get('/api/environments?active=all&q=legacy')
      .set('Authorization', `Bearer ${devToken}`);
    expect(allWithInactive.status).toBe(200);
    expect(allWithInactive.body.items).toHaveLength(1);
    expect(allWithInactive.body.items[0].isActive).toBe(false);
  });

  it('returns single environment or 404 when not found', async () => {
    const createRes = await request(app)
      .post('/api/environments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'demo-01', type: 'demo' });

    const getRes = await request(app)
      .get(`/api/environments/${createRes.body.environment.id}`)
      .set('Authorization', `Bearer ${devToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.environment.name).toBe('demo-01');

    const missingRes = await request(app)
      .get('/api/environments/507f1f77bcf86cd799439011')
      .set('Authorization', `Bearer ${devToken}`);
    expect(missingRes.status).toBe(404);
  });
});
