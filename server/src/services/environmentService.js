import { Environment } from '../models/Environment.js';
import { AppError } from '../utils/AppError.js';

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

  const items = rows.map(({ _id, __v, ...rest }) => ({
    id: _id.toString(),
    ...rest
  }));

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

export async function getEnvironmentById(id) {
  const envDoc = await Environment.findById(id);
  if (!envDoc) {
    throw new AppError('Environment not found.', 404, 'ENVIRONMENT_NOT_FOUND');
  }
  return envDoc.toJSON();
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
