import mongoose from 'mongoose';
import Group from '../models/Group.js';

export async function withSnapshot(work) {
  try {
    return await mongoose.connection.transaction(work, {
      readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' }
    });
  } catch (error) {
    if (error.code === 20 && /Transaction numbers are only allowed/i.test(error.message)) {
      throw Object.assign(new Error('A transaction-capable MongoDB replica set or sharded cluster is required'), { statusCode: 503 });
    }
    throw error;
  }
}

export async function withGroupTransaction(groupId, userId, work, options = {}) {
  return withSnapshot(async (session) => {
      const query = options.write
        ? Group.findOneAndUpdate(
            { _id: groupId },
            { $inc: { financialRevision: 1 } },
            { new: true, session }
          )
        : Group.findById(groupId).session(session);
      const group = await query.populate('members.userId', 'name email');
      if (!group) throw Object.assign(new Error('Group not found'), { statusCode: 404 });
      const member = group.members.find((item) =>
        item.userId && String(item.userId._id || item.userId) === String(userId)
      );
      if (!member) throw Object.assign(new Error('Access denied: not a group member'), { statusCode: 403 });
      if (options.owner && member.role !== 'owner') {
        throw Object.assign(new Error('Only the group owner can perform this action'), { statusCode: 403 });
      }
      return work(group, session);
  });
}
