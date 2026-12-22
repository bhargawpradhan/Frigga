import mongoose from 'mongoose';

const environmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 2,
      maxlength: 80
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 100
    },
    type: {
      type: String,
      enum: ['staging', 'qa', 'demo'],
      required: true
    },
    url: {
      type: String,
      trim: true,
      maxlength: 250,
      default: ''
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: ''
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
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

environmentSchema.index({ isActive: 1, name: 1 });
environmentSchema.index({ type: 1, isActive: 1 });

export const Environment = mongoose.model('Environment', environmentSchema);
