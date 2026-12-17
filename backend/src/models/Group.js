import mongoose from 'mongoose';

const groupMemberSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['owner', 'member'],
      required: true
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: ''
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    members: {
      type: [groupMemberSchema],
      validate: {
        validator: (members) => members.length > 0,
        message: 'A group must contain at least one member'
      }
    },
    currency: {
      type: String,
      enum: ['INR'],
      default: 'INR',
      immutable: true
    },
    financialRevision: {
      type: Number,
      default: 0,
      select: false
    }
  },
  { timestamps: true }
);

groupSchema.index({ 'members.userId': 1 });
groupSchema.index({ createdBy: 1 });
groupSchema.index({ 'members.userId': 1, 'members.role': 1 });

export default mongoose.model('Group', groupSchema);
