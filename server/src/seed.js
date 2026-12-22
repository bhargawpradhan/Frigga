import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { User } from './models/User.js';
import { Environment } from './models/Environment.js';
import { Booking } from './models/Booking.js';
import { floorToSlot, SLOT_MS } from './utils/slots.js';

const SEED_PASSWORD = 'EnvBookPass123!';

const USERS = [
  { name: 'Elena Rostova', email: 'admin@envbook.dev', role: 'admin' },
  { name: 'Marcus Vance', email: 'marcus@envbook.dev', role: 'developer' },
  { name: 'Priya Nair', email: 'priya@envbook.dev', role: 'developer' },
  { name: 'Devon Brooks', email: 'devon@envbook.dev', role: 'developer' }
];

const ENVIRONMENTS = [
  {
    name: 'staging-api-01',
    slug: 'staging-api-01',
    type: 'staging',
    url: 'http://localhost:5000/preview/staging-api-01',
    description: 'Primary Node/Express staging API cluster connected to staging-db-01.',
    isActive: true
  },
  {
    name: 'staging-web-01',
    slug: 'staging-web-01',
    type: 'staging',
    url: 'http://localhost:5000/preview/staging-web-01',
    description: 'Frontend staging build with feature flags enabled for pre-release checks.',
    isActive: true
  },
  {
    name: 'qa-payments-01',
    slug: 'qa-payments-01',
    type: 'qa',
    url: 'http://localhost:5000/preview/qa-payments-01',
    description: 'Isolated Stripe sandbox environment for billing and webhook regression.',
    isActive: true
  },
  {
    name: 'qa-checkout-02',
    slug: 'qa-checkout-02',
    type: 'qa',
    url: 'http://localhost:5000/preview/qa-checkout-02',
    description: 'End-to-end Playwright and manual QA environment for cart and checkout.',
    isActive: true
  },
  {
    name: 'demo-enterprise-01',
    slug: 'demo-enterprise-01',
    type: 'demo',
    url: 'http://localhost:5000/preview/demo-enterprise-01',
    description: 'Customer-facing solutions engineering demo tenant with seeded analytics.',
    isActive: true
  },
  {
    name: 'demo-mobile-01',
    slug: 'demo-mobile-01',
    type: 'demo',
    url: 'http://localhost:5000/preview/demo-mobile-01',
    description: 'Mobile API gateway for iOS/Android release stakeholder walkthroughs.',
    isActive: true
  }
];

async function seed() {
  await connectDB(env.MONGODB_URI);
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);

  const userMap = {};
  for (const u of USERS) {
    const doc = await User.findOneAndUpdate(
      { email: u.email },
      { $set: { name: u.name, role: u.role, passwordHash } },
      { upsert: true, new: true }
    );
    userMap[u.email] = doc;
  }

  const adminId = userMap['admin@envbook.dev']._id;

  const envMap = {};
  for (const item of ENVIRONMENTS) {
    const doc = await Environment.findOneAndUpdate(
      { slug: item.slug },
      { $set: { ...item, createdBy: adminId } },
      { upsert: true, new: true }
    );
    envMap[item.slug] = doc;
  }

  // Seed realistic sample bookings if none exist
  const existingBookings = await Booking.countDocuments();
  if (existingBookings === 0) {
    const slot0 = floorToSlot(new Date());
    const slotAt = (offset) => new Date(slot0.getTime() + offset * SLOT_MS);

    await Booking.create([
      {
        environmentId: envMap['staging-api-01']._id,
        userId: userMap['marcus@envbook.dev']._id,
        startTime: slotAt(0),
        endTime: slotAt(2),
        slots: [slotAt(0), slotAt(1)],
        purpose: 'Verify OAuth token rotation and rate-limit headers',
        branch: 'feat/oauth-rotation',
        status: 'active'
      },
      {
        environmentId: envMap['qa-payments-01']._id,
        userId: userMap['priya@envbook.dev']._id,
        startTime: slotAt(0),
        endTime: slotAt(3),
        slots: [slotAt(0), slotAt(1), slotAt(2)],
        purpose: 'Stripe webhook retry regression suite',
        branch: 'fix/webhook-idempotency',
        status: 'active'
      },
      {
        environmentId: envMap['demo-enterprise-01']._id,
        userId: userMap['devon@envbook.dev']._id,
        startTime: slotAt(4),
        endTime: slotAt(6),
        slots: [slotAt(4), slotAt(5)],
        purpose: 'Acme Corp solutions engineering live walkthrough',
        branch: 'release/v2.14.0',
        status: 'active'
      },
      {
        environmentId: envMap['staging-web-01']._id,
        userId: userMap['priya@envbook.dev']._id,
        startTime: slotAt(-6),
        endTime: slotAt(-2),
        slots: [slotAt(-6), slotAt(-5)],
        purpose: 'Checkout accessibility audit',
        branch: 'chore/a11y-audit',
        status: 'released',
        releasedAt: slotAt(-4)
      }
    ]);
  }

  console.log(
    JSON.stringify({
      event: 'seed_complete',
      users: USERS.length,
      environments: ENVIRONMENTS.length,
      demoLogin: {
        admin: 'admin@envbook.dev',
        developer: 'marcus@envbook.dev',
        password: SEED_PASSWORD
      }
    })
  );

  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await disconnectDB();
  process.exit(1);
});
