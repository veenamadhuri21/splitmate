import Settlement from '../models/Settlement.js';
import { recordSettlement } from '../services/settlementService.js';

export async function listSettlements(req, res, next) {
  try {
    const settlements = await Settlement.find({ groupId: req.group._id })
      .populate('fromUser', 'name email')
      .populate('toUser', 'name email')
      .sort({ settlementDate: -1, _id: -1 });
    res.json({ success: true, data: settlements });
  } catch (error) {
    next(error);
  }
}

export async function createSettlement(req, res, next) {
  try {
    const result = await recordSettlement(req.group._id, req.user._id, req.body);
    result.settlement.$session(null);
    await result.settlement.populate('fromUser', 'name email');
    await result.settlement.populate('toUser', 'name email');
    res.status(result.created ? 201 : 200).json({ success: true, data: result.settlement });
  } catch (error) {
    if (error.code === 11000) {
      error = Object.assign(new Error('Idempotency key already exists'), { statusCode: 409 });
    }
    next(error);
  }
}
