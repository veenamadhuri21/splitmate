import Group from '../models/Group.js';
import User from '../models/User.js';
import {
  validateEmail,
  validateGroupInput,
  validateGroupUpdate
} from '../utils/groupValidators.js';
import { isValidObjectId } from '../middleware/groupAuthorization.js';
import Expense from '../models/Expense.js';
import Settlement from '../models/Settlement.js';
import { withGroupTransaction } from '../services/groupTransaction.js';

function publicGroup(group) {
  return {
    id: String(group._id),
    name: group.name,
    description: group.description,
    owner: group.createdBy,
    members: group.members.map((member) => ({
      userId: member.userId || null,
      role: member.role,
      joinedAt: member.joinedAt
    })),
    currency: group.currency,
    createdAt: group.createdAt,
    updatedAt: group.updatedAt
  };
}

export async function createGroup(req, res, next) {
  try {
    const input = validateGroupInput(req.body);
    const group = await Group.create({
      ...input,
      createdBy: req.user._id,
      currency: 'INR',
      members: [
        {
          userId: req.user._id,
          role: 'owner',
          joinedAt: new Date()
        }
      ]
    });

    await group.populate('createdBy', 'name email');
    await group.populate('members.userId', 'name email');

    res.status(201).json({
      success: true,
      data: publicGroup(group)
    });
  } catch (error) {
    next(error);
  }
}

export async function listGroups(req, res, next) {
  try {
    const groups = await Group.find({
      'members.userId': req.user._id
    })
      .populate('createdBy', 'name email')
      .populate('members.userId', 'name email')
      .sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      data: groups.map(publicGroup)
    });
  } catch (error) {
    next(error);
  }
}

export function getGroupDetails(req, res) {
  res.status(200).json({
    success: true,
    data: publicGroup(req.group)
  });
}

export async function updateGroup(req, res, next) {
  try {
    const updates = validateGroupUpdate(req.body);
    Object.assign(req.group, updates);
    await req.group.save();

    res.status(200).json({
      success: true,
      data: publicGroup(req.group)
    });
  } catch (error) {
    next(error);
  }
}

export async function addGroupMember(req, res, next) {
  try {
    const email = validateEmail(req.body?.email);
    const user = await User.findOne({ email }).select('_id name email');

    if (!user) {
      throw Object.assign(new Error('No registered user found for this email'), {
        statusCode: 404
      });
    }

    const alreadyMember = req.group.members.some(
      (member) => String(member.userId._id || member.userId) === String(user._id)
    );
    if (alreadyMember) {
      throw Object.assign(new Error('User is already a member of this group'), {
        statusCode: 409
      });
    }

    req.group.members.push({
      userId: user._id,
      role: 'member',
      joinedAt: new Date()
    });
    await req.group.save();
    await req.group.populate('createdBy', 'name email');
    await req.group.populate('members.userId', 'name email');

    res.status(200).json({
      success: true,
      data: publicGroup(req.group)
    });
  } catch (error) {
    next(error);
  }
}

export async function removeGroupMember(req, res, next) {
  if (!isValidObjectId(req.params.userId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid member ID'
    });
  }

  if (String(req.params.userId) === String(req.user._id)) {
    return res.status(400).json({
      success: false,
      message: 'The owner cannot remove themselves'
    });
  }

  try {
    await withGroupTransaction(req.group._id, req.user._id, async (group, session) => {
      const target = req.params.userId.toLowerCase();
      const member = group.members.find((item) => item.userId && String(item.userId._id || item.userId) === target);
      if (!member) throw Object.assign(new Error('Member not found'), { statusCode: 404 });
      if (member.role === 'owner') throw Object.assign(new Error('The owner cannot be removed'), { statusCode: 400 });
      const expenseHistory = await Expense.exists({
        groupId: group._id,
        $or: [{ paidBy: target }, { 'participants.userId': target }, { createdBy: target }]
      }).session(session);
      const settlementHistory = await Settlement.exists({
        groupId: group._id,
        $or: [{ fromUser: target }, { toUser: target }, { createdBy: target }]
      }).session(session);
      if (expenseHistory || settlementHistory) {
        throw Object.assign(new Error('Member has financial history and cannot be removed'), { statusCode: 409 });
      }
      group.members = group.members.filter((item) => item !== member);
      await group.save({ session });
    }, { write: true, owner: true });
    return res.json({ success: true, message: 'Member removed successfully' });
  } catch (error) {
    next(error);
  }
}
