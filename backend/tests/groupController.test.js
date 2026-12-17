import { beforeEach, describe, expect, it, vi } from 'vitest';

const groupModel = vi.hoisted(() => ({
  create: vi.fn(),
  find: vi.fn()
}));

const userModel = vi.hoisted(() => ({
  findOne: vi.fn()
}));

vi.mock('../src/models/Group.js', () => ({
  default: groupModel
}));

vi.mock('../src/models/User.js', () => ({
  default: userModel
}));

import {
  addGroupMember,
  createGroup,
  getGroupDetails,
  listGroups,
  updateGroup
} from '../src/controllers/groupController.js';

function responseStub() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    }
  };
}

describe('Group controllers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a group owned by the authenticated user', async () => {
    const group = {
      _id: '507f1f77bcf86cd799439011',
      name: 'Friends',
      description: '',
      createdBy: { _id: '507f1f77bcf86cd799439012', name: 'Owner', email: 'owner@example.com' },
      members: [
        {
          userId: { _id: '507f1f77bcf86cd799439012', name: 'Owner', email: 'owner@example.com' },
          role: 'owner',
          joinedAt: new Date()
        }
      ],
      currency: 'INR',
      createdAt: new Date(),
      updatedAt: new Date(),
      populate: vi.fn().mockResolvedValue(undefined)
    };
    groupModel.create.mockResolvedValue(group);
    const req = {
      body: { name: 'Friends' },
      user: { _id: '507f1f77bcf86cd799439012' }
    };
    const res = responseStub();
    const next = vi.fn();

    await createGroup(req, res, next);

    expect(groupModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Friends',
        currency: 'INR',
        createdBy: req.user._id
      })
    );
    expect(res.statusCode).toBe(201);
    expect(next).not.toHaveBeenCalled();
  });

  it('returns only the groups returned by membership-filtered query', async () => {
    const query = {
      populate: vi.fn().mockReturnThis(),
      sort: vi.fn().mockResolvedValue([
        {
          _id: '507f1f77bcf86cd799439011',
          name: 'Friends',
          description: '',
          createdBy: { _id: '507f1f77bcf86cd799439012' },
          members: [{ userId: { _id: '507f1f77bcf86cd799439012' }, role: 'owner' }],
          currency: 'INR'
        }
      ])
    };
    groupModel.find.mockReturnValue(query);
    const res = responseStub();

    await listGroups(
      { user: { _id: '507f1f77bcf86cd799439012' } },
      res,
      vi.fn()
    );

    expect(groupModel.find).toHaveBeenCalledWith({
      'members.userId': '507f1f77bcf86cd799439012'
    });
    expect(res.statusCode).toBe(200);
  });

  it('returns details through the membership-authorized group object', () => {
    const res = responseStub();
    const group = {
      _id: '507f1f77bcf86cd799439011',
      name: 'Friends',
      description: '',
      createdBy: { _id: '507f1f77bcf86cd799439012' },
      members: [{ userId: { _id: '507f1f77bcf86cd799439012' }, role: 'owner' }],
      currency: 'INR'
    };

    getGroupDetails({ group }, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.name).toBe('Friends');
  });

  it('applies owner-approved group updates', async () => {
    const group = {
      name: 'Old name',
      description: 'Old description',
      save: vi.fn().mockResolvedValue(undefined)
    };
    const res = responseStub();

    await updateGroup(
      { group, body: { name: ' New name ' } },
      res,
      vi.fn()
    );

    expect(group.name).toBe('New name');
    expect(res.statusCode).toBe(200);
  });

  it('rejects duplicate membership', async () => {
    const existingUserId = '507f1f77bcf86cd799439012';
    userModel.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue({
        _id: existingUserId,
        name: 'Existing Member',
        email: 'member@example.com'
      })
    });
    const req = {
      body: { email: 'member@example.com' },
      group: {
        members: [{ userId: existingUserId, role: 'member' }]
      }
    };
    const res = responseStub();
    const next = vi.fn();

    await addGroupMember(req, res, next);

    expect(next).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409
      })
    );
  });
});
