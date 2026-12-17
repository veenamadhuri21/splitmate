import mongoose from 'mongoose';
import Group from '../models/Group.js';

export function isValidObjectId(value) {
  return mongoose.Types.ObjectId.isValid(value);
}

export async function requireGroup(req, res, next) {
  try {
    if (!isValidObjectId(req.params.groupId)) {
      throw Object.assign(new Error('Invalid group ID'), { statusCode: 400 });
    }

    const group = await Group.findById(req.params.groupId)
      .populate('createdBy', 'name email')
      .populate('members.userId', 'name email');

    if (!group) {
      throw Object.assign(new Error('Group not found'), { statusCode: 404 });
    }

    const isMember = group.members.some((member) => {
      const memberId = member.userId?._id || member.userId;
      return memberId && String(memberId) === String(req.user._id);
    });
    if (!isMember) {
      throw Object.assign(new Error('Access denied: not a group member'), {
        statusCode: 403
      });
    }

    req.group = group;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireGroupOwner(req, res, next) {
  const owner = req.group.members.find((member) => member.role === 'owner');
  const ownerId = owner?.userId?._id || owner?.userId;

  if (!ownerId || String(ownerId) !== String(req.user._id)) {
    return next(
      Object.assign(new Error('Only the group owner can perform this action'), {
        statusCode: 403
      })
    );
  }

  next();
}
