import { Booking } from '../models/Booking.js';
import { Environment } from '../models/Environment.js';
import { AppError } from '../utils/AppError.js';
import { buildSlots, SLOT_MS } from '../utils/slots.js';

function formatBooking(doc) {
  if (!doc) return null;
  const { _id, __v, environmentId, userId, ...rest } = doc;
  return {
    id: _id.toString(),
    environmentId: environmentId?._id ? environmentId._id.toString() : environmentId?.toString(),
    ...(environmentId?.name
      ? {
          environment: {
            id: environmentId._id.toString(),
            name: environmentId.name,
            slug: environmentId.slug,
            type: environmentId.type
          }
        }
      : {}),
    userId: userId?._id ? userId._id.toString() : userId?.toString(),
    ...(userId?.name
      ? {
          user: {
            id: userId._id.toString(),
            name: userId.name,
            email: userId.email
          }
        }
      : {}),
    ...rest
  };
}

export async function createBooking({ environmentId, startTime, endTime, purpose, branch }, userId) {
  const envDoc = await Environment.findById(environmentId).lean();
  if (!envDoc) {
    throw new AppError('Environment not found.', 404, 'ENVIRONMENT_NOT_FOUND');
  }
  if (!envDoc.isActive) {
    throw new AppError('Cannot book an inactive environment.', 400, 'ENVIRONMENT_INACTIVE');
  }

  const slots = buildSlots(startTime, endTime, new Date());

  try {
    const booking = await Booking.create({
      environmentId,
      userId,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      slots,
      purpose,
      branch,
      status: 'active'
    });

    const populated = await Booking.findById(booking._id)
      .populate('environmentId', 'name slug type')
      .populate('userId', 'name email')
      .lean();

    return formatBooking(populated);
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppError(
        'Selected time window conflicts with an existing active booking.',
        409,
        'BOOKING_CONFLICT'
      );
    }
    throw err;
  }
}

export async function listBookings({ page, limit, environmentId, userId, status }) {
  const filter = {};
  if (environmentId) filter.environmentId = environmentId;
  if (userId) filter.userId = userId;
  if (status) filter.status = status;

  const skip = (page - 1) * limit;
  const [rows, total] = await Promise.all([
    Booking.find(filter)
      .select('-slots -__v')
      .sort({ startTime: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('environmentId', 'name slug type')
      .populate('userId', 'name email')
      .lean(),
    Booking.countDocuments(filter)
  ]);

  return {
    items: rows.map(formatBooking),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    }
  };
}

export async function releaseBooking(bookingId, actor) {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }

  if (booking.userId.toString() !== actor.id && actor.role !== 'admin') {
    throw new AppError('You can only release your own bookings.', 403, 'FORBIDDEN');
  }

  if (booking.status !== 'active') {
    throw new AppError(`Booking is already ${booking.status}.`, 400, 'INVALID_BOOKING_STATE');
  }

  const now = new Date();
  if (now.getTime() < booking.startTime.getTime()) {
    throw new AppError(
      'Booking has not started yet; cancel it instead.',
      400,
      'BOOKING_NOT_STARTED'
    );
  }
  if (now.getTime() >= booking.endTime.getTime()) {
    throw new AppError('Booking has already ended.', 400, 'BOOKING_ALREADY_ENDED');
  }

  // Keep only slots that already elapsed; free current/future slots and mark released
  booking.slots = booking.slots.filter((slot) => slot.getTime() + SLOT_MS <= now.getTime());
  booking.status = 'released';
  booking.releasedAt = now;
  await booking.save();

  const populated = await Booking.findById(booking._id)
    .populate('environmentId', 'name slug type')
    .populate('userId', 'name email')
    .lean();

  return formatBooking(populated);
}

export async function cancelBooking(bookingId, actor) {
  const booking = await Booking.findById(bookingId);
  if (!booking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }

  if (booking.userId.toString() !== actor.id && actor.role !== 'admin') {
    throw new AppError('You can only cancel your own bookings.', 403, 'FORBIDDEN');
  }

  if (booking.status !== 'active') {
    throw new AppError(`Booking is already ${booking.status}.`, 400, 'INVALID_BOOKING_STATE');
  }

  const now = new Date();
  if (now.getTime() >= booking.startTime.getTime()) {
    throw new AppError(
      'Booking has already started; release it early instead.',
      400,
      'BOOKING_ALREADY_STARTED'
    );
  }

  booking.status = 'cancelled';
  booking.slots = [];
  await booking.save();

  const populated = await Booking.findById(booking._id)
    .populate('environmentId', 'name slug type')
    .populate('userId', 'name email')
    .lean();

  return formatBooking(populated);
}
