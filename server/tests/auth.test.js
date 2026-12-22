import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { createApp } from '../src/app.js';
import { setupTestDB } from './setup.js';

setupTestDB();
const app = createApp();

describe('Health & Auth API', () => {
  it('GET /api/health returns ok when DB is connected', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('connected');
  });

  it('POST /api/auth/register creates a developer account and ignores supplied role', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Maya Patel',
      email: 'Maya@Example.com',
      password: 'Password123!',
      role: 'admin'
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user.email).toBe('maya@example.com');
    expect(res.body.user.role).toBe('developer');
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('POST /api/auth/register returns 409 on duplicate email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Maya Patel',
      email: 'maya@example.com',
      password: 'Password123!'
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Maya Two',
      email: 'maya@example.com',
      password: 'Password123!'
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_EXISTS');
  });

  it('POST /api/auth/register returns 400 on short password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Maya Patel',
      email: 'maya@example.com',
      password: 'short'
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/auth/login authenticates valid credentials and rejects bad password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Liam Chen',
      email: 'liam@example.com',
      password: 'Password123!'
    });

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'liam@example.com',
      password: 'WrongPassword!'
    });
    expect(badRes.status).toBe(401);

    const okRes = await request(app).post('/api/auth/login').send({
      email: 'liam@example.com',
      password: 'Password123!'
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTypeOf('string');
    expect(okRes.body.user.email).toBe('liam@example.com');
  });

  it('GET /api/auth/me requires valid Bearer token', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const badToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.token.here');
    expect(badToken.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Sara Kim',
      email: 'sara@example.com',
      password: 'Password123!'
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('sara@example.com');
    expect(meRes.body.user.role).toBe('developer');
  });
});
