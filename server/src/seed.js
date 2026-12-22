import bcrypt from 'bcrypt';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { User } from './models/User.js';
import { Environment } from './models/Environment.js';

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
    url: 'https://staging-api-01.internal.envbook.dev',
    description: 'Primary Node/Express staging API cluster connected to staging-db-01.',
    isActive: true
  },
  {
    name: 'staging-web-01',
    slug: 'staging-web-01',
    type: 'staging',
    url: 'https://staging-web-01.internal.envbook.dev',
    description: 'Frontend staging build with feature flags enabled for pre-release checks.',
    isActive: true
  },
  {
    name: 'qa-payments-01',
    slug: 'qa-payments-01',
    type: 'qa',
    url: 'https://qa-payments-01.internal.envbook.dev',
    description: 'Isolated Stripe sandbox environment for billing and webhook regression.',
    isActive: true
  },
  {
    name: 'qa-checkout-02',
    slug: 'qa-checkout-02',
    type: 'qa',
    url: 'https://qa-checkout-02.internal.envbook.dev',
    description: 'End-to-end Playwright and manual QA environment for cart and checkout.',
    isActive: true
  },
  {
    name: 'demo-enterprise-01',
    slug: 'demo-enterprise-01',
    type: 'demo',
    url: 'https://demo-enterprise-01.internal.envbook.dev',
    description: 'Customer-facing solutions engineering demo tenant with seeded analytics.',
    isActive: true
  },
  {
    name: 'demo-mobile-01',
    slug: 'demo-mobile-01',
    type: 'demo',
    url: 'https://demo-mobile-01.internal.envbook.dev',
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

  for (const item of ENVIRONMENTS) {
    await Environment.findOneAndUpdate(
      { slug: item.slug },
      { $set: { ...item, createdBy: adminId } },
      { upsert: true, new: true }
    );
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
