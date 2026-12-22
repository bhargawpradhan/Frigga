import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://127.0.0.1:5000';
const SLOT_MS = 30 * 60 * 1000;

export const options = {
  stages: [
    { duration: '10s', target: 150 },
    { duration: '15s', target: 500 },
    { duration: '25s', target: 500 },
    { duration: '10s', target: 0 }
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01']
  }
};

export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({
      email: 'marcus@envbook.dev',
      password: 'EnvBookPass123!'
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(loginRes, {
    'setup login succeeded': (r) => r.status === 200
  });

  const token = loginRes.json('token');
  const envRes = http.get(`${BASE_URL}/api/environments?limit=10`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const envs = envRes.json('items') || [];

  return {
    token,
    envIds: envs.map((e) => e.id),
    baseSlotMs: Math.ceil(Date.now() / SLOT_MS) * SLOT_MS + 20 * SLOT_MS
  };
}

export default function (data) {
  const headers = {
    Authorization: `Bearer ${data.token}`,
    'Content-Type': 'application/json'
  };

  // 1. Dashboard poll
  const listRes = http.get(`${BASE_URL}/api/environments?page=1&limit=20&active=true`, {
    headers
  });
  check(listRes, {
    'GET /environments 200': (r) => r.status === 200
  });

  // 2. Environment detail & timeline
  const envId = data.envIds[__VU % data.envIds.length];
  if (envId) {
    const detailRes = http.get(`${BASE_URL}/api/environments/${envId}`, { headers });
    check(detailRes, {
      'GET /environments/:id 200': (r) => r.status === 200
    });
  }

  // 3. Paginated booking history
  const histRes = http.get(`${BASE_URL}/api/bookings?page=1&limit=15`, { headers });
  check(histRes, {
    'GET /bookings 200': (r) => r.status === 200
  });

  // 4. 10% of iterations create and cancel a unique future booking
  if (__ITER % 10 === 0 && envId) {
    const slotOffset = __VU * 200 + __ITER;
    const startMs = data.baseSlotMs + slotOffset * SLOT_MS;
    const endMs = startMs + SLOT_MS;

    const bookRes = http.post(
      `${BASE_URL}/api/bookings`,
      JSON.stringify({
        environmentId: envId,
        startTime: new Date(startMs).toISOString(),
        endTime: new Date(endMs).toISOString(),
        purpose: 'k6 load verification',
        branch: 'perf/k6-check'
      }),
      { headers }
    );

    const created = check(bookRes, {
      'POST /bookings 201': (r) => r.status === 201
    });

    if (created) {
      const bookingId = bookRes.json('booking.id');
      const cancelRes = http.post(`${BASE_URL}/api/bookings/${bookingId}/cancel`, '{}', {
        headers
      });
      check(cancelRes, {
        'POST /bookings/:id/cancel 200': (r) => r.status === 200
      });
    }
  }

  sleep(1);
}
