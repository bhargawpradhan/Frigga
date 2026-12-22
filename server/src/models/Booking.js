import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    environmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Environment',
      required: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    startTime: {
      type: Date,
      required: true
    },
    endTime: {
      type: Date,
      required: true
    },
    slots: {
      type: [Date],
      default: []
    },
    purpose: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 200
    },
    branch: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120
    },
    status: {
      type: String,
      enum: ['active', 'released', 'cancelled'],
      default: 'active',
      required: true
    },
    releasedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      }
    }
  }
);

// Critical: Prevents double booking atomically at the database level for active bookings
bookingSchema.index(
  { environmentId: 1, slots: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' }
  }
);

bookingSchema.index({ environmentId: 1, status: 1, startTime: 1, endTime: 1 });
bookingSchema.index({ userId: 1, startTime: -1 });
bookingSchema.index({ startTime: -1 });

export const Booking = mongoose.model('Booking', bookingSchema);
