import { Environment } from '../models/Environment.js';
import { Booking } from '../models/Booking.js';
import { AppError } from '../utils/AppError.js';
import { floorToSlot, SLOT_MS } from '../utils/slots.js';

function toSlug(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listEnvironments({ page, limit, active, type, q }) {
  const filter = {};
  if (active === 'true') filter.isActive = true;
  if (active === 'false') filter.isActive = false;
  if (type) filter.type = type;
  if (q) {
    const safe = escapeRegex(q);
    filter.$or = [
      { name: { $regex: safe, $options: 'i' } },
      { description: { $regex: safe, $options: 'i' } }
    ];
  }

  const skip = (page - 1) * limit;
  const [rows, total] = await Promise.all([
    Environment.find(filter).sort({ isActive: -1, name: 1 }).skip(skip).limit(limit).lean(),
    Environment.countDocuments(filter)
  ]);

  const envIds = rows.map((r) => r._id);
  const now = new Date();
  const activeBookings =
    envIds.length > 0
      ? await Booking.find({
          environmentId: { $in: envIds },
          status: 'active',
          startTime: { $lte: now },
          endTime: { $gt: now }
        })
          .populate('userId', 'name email')
          .lean()
      : [];

  const activeByEnv = new Map();
  for (const b of activeBookings) {
    activeByEnv.set(b.environmentId.toString(), {
      id: b._id.toString(),
      startTime: b.startTime,
      endTime: b.endTime,
      purpose: b.purpose,
      branch: b.branch,
      user: b.userId
        ? {
            id: b.userId._id.toString(),
            name: b.userId.name,
            email: b.userId.email
          }
        : null
    });
  }

  const items = rows.map(({ _id, __v, ...rest }) => {
    const id = _id.toString();
    const currentBooking = activeByEnv.get(id) ?? null;
    return {
      id,
      ...rest,
      status: currentBooking ? 'busy' : 'free',
      currentBooking
    };
  });

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function getEnvironmentById(id, { from, to } = {}) {
  const envDoc = await Environment.findById(id);
  if (!envDoc) {
    throw new AppError('Environment not found.', 404, 'ENVIRONMENT_NOT_FOUND');
  }

  const now = new Date();
  const defaultFrom = new Date(floorToSlot(now).getTime() - 2 * SLOT_MS);
  const defaultTo = new Date(floorToSlot(now).getTime() + 48 * SLOT_MS);
  const fromDate = from ? new Date(from) : defaultFrom;
  const toDate = to ? new Date(to) : defaultTo;

  const [currentBookingDoc, timelineDocs] = await Promise.all([
    Booking.findOne({
      environmentId: id,
      status: 'active',
      startTime: { $lte: now },
      endTime: { $gt: now }
    })
      .populate('userId', 'name email')
      .lean(),
    Booking.find({
      environmentId: id,
      status: 'active',
      startTime: { $lt: toDate },
      endTime: { $gt: fromDate }
    })
      .sort({ startTime: 1 })
      .populate('userId', 'name email')
      .lean()
  ]);

  const formatShortBooking = (b) => ({
    id: b._id.toString(),
    startTime: b.startTime,
    endTime: b.endTime,
    slots: b.slots,
    purpose: b.purpose,
    branch: b.branch,
    status: b.status,
    user: b.userId
      ? {
          id: b.userId._id.toString(),
          name: b.userId.name,
          email: b.userId.email
        }
      : null
  });

  const currentBooking = currentBookingDoc ? formatShortBooking(currentBookingDoc) : null;

  return {
    ...envDoc.toJSON(),
    status: currentBooking ? 'busy' : 'free',
    currentBooking,
    bookings: timelineDocs.map(formatShortBooking)
  };
}

export async function createEnvironment(data, adminUserId) {
  const slug = toSlug(data.name);
  if (!slug) {
    throw new AppError('Environment name must contain alphanumeric characters.', 400, 'INVALID_NAME');
  }

  const existing = await Environment.findOne({ $or: [{ slug }, { name: data.name }] }).lean();
  if (existing) {
    throw new AppError('An environment with this name already exists.', 409, 'ENVIRONMENT_EXISTS');
  }

  const envDoc = await Environment.create({
    ...data,
    slug,
    createdBy: adminUserId
  });

  return envDoc.toJSON();
}

export async function updateEnvironment(id, updates) {
  const envDoc = await Environment.findById(id);
  if (!envDoc) {
    throw new AppError('Environment not found.', 404, 'ENVIRONMENT_NOT_FOUND');
  }

  if (updates.name && updates.name !== envDoc.name) {
    const newSlug = toSlug(updates.name);
    if (!newSlug) {
      throw new AppError('Environment name must contain alphanumeric characters.', 400, 'INVALID_NAME');
    }
    const conflict = await Environment.findOne({
      _id: { $ne: id },
      $or: [{ slug: newSlug }, { name: updates.name }]
    }).lean();
    if (conflict) {
      throw new AppError('An environment with this name already exists.', 409, 'ENVIRONMENT_EXISTS');
    }
    envDoc.name = updates.name;
    envDoc.slug = newSlug;
  }

  if (updates.type !== undefined) envDoc.type = updates.type;
  if (updates.url !== undefined) envDoc.url = updates.url;
  if (updates.description !== undefined) envDoc.description = updates.description;
  if (updates.isActive !== undefined) envDoc.isActive = updates.isActive;

  await envDoc.save();
  return envDoc.toJSON();
}
