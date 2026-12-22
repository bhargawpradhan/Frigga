import mongoose from 'mongoose';
import { beforeAll, afterAll, afterEach } from 'vitest';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';

export function setupTestDB() {
  beforeAll(async () => {
    await connectDB(env.MONGODB_TEST_URI);
    await mongoose.connection.syncIndexes();
  });

  afterEach(async () => {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
      await collections[key].deleteMany({});
    }
  });

  afterAll(async () => {
    await disconnectDB();
  });
}
