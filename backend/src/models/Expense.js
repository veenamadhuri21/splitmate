import mongoose from 'mongoose';

const allocationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amountPaise: { type: Number, required: true, min: 0, validate: Number.isSafeInteger },
  percentageBasisPoints: { type: Number, min: 0, max: 10000, validate: Number.isSafeInteger }
}, { _id: false });

const expenseSchema = new mongoose.Schema({
  groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
  title: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, default: '', trim: true, maxlength: 500 },
  amountPaise: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  participants: { type: [allocationSchema], required: true },
  splitType: { type: String, enum: ['equal', 'exact', 'percentage'], required: true },
  expenseDate: { type: Date, required: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

expenseSchema.index({ groupId: 1, expenseDate: -1, _id: -1 });
expenseSchema.index({ groupId: 1, paidBy: 1 });
expenseSchema.index({ groupId: 1, 'participants.userId': 1 });
expenseSchema.index({ groupId: 1, createdBy: 1 });

export default mongoose.model('Expense', expenseSchema);
