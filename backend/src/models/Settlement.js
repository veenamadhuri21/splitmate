import mongoose from 'mongoose';

const settlementSchema = new mongoose.Schema({
  groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true, immutable: true },
  fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  amountPaise: { type: Number, required: true, min: 1, validate: Number.isSafeInteger, immutable: true },
  settlementDate: { type: Date, required: true, immutable: true },
  note: { type: String, default: '', maxlength: 500, immutable: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  idempotencyKey: { type: String, required: true, maxlength: 128, immutable: true }
}, { timestamps: true });

settlementSchema.index({ groupId: 1, idempotencyKey: 1 }, { unique: true });
settlementSchema.index({ groupId: 1, settlementDate: -1, _id: -1 });
settlementSchema.index({ groupId: 1, fromUser: 1 });
settlementSchema.index({ groupId: 1, toUser: 1 });
settlementSchema.index({ groupId: 1, createdBy: 1 });

settlementSchema.pre('save', function preventResave(next) {
  if (!this.isNew) return next(new Error('Settlement records are immutable'));
  next();
});
settlementSchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace',
    'deleteOne', 'deleteMany', 'findOneAndDelete'],
  function preventMutation(next) {
    next(new Error('Settlement records are immutable'));
  }
);

export default mongoose.model('Settlement', settlementSchema);
