import Group from '../models/Group.js';
import User from '../models/User.js';
import {
  validateEmail,
  validateGroupInput,
  validateGroupUpdate
} from '../utils/groupValidators.js';
import { isValidObjectId } from '../middleware/groupAuthorization.js';
import { hasExpenseHistory } from '../services/expenseService.js';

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
    if (await hasExpenseHistory(req.group._id, req.params.userId)) {
      return res.status(409).json({ success: false, message: 'Member has expense history and cannot be removed' });
    }
    return res.status(501).json({
      success: false,
      message: 'Member removal is unavailable until settlement history can be checked safely'
    });
  } catch (error) {
    next(error);
  }
}
