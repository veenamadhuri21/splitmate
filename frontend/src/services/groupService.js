import api from './api';

export async function createGroup(payload) {
  const response = await api.post('/groups', payload);
  return response.data.data;
}

export async function getGroups() {
  const response = await api.get('/groups');
  return response.data.data;
}

export async function getGroup(groupId) {
  const response = await api.get(`/groups/${groupId}`);
  return response.data.data;
}

export async function updateGroup(groupId, payload) {
  const response = await api.patch(`/groups/${groupId}`, payload);
  return response.data.data;
}

export async function addGroupMember(groupId, email) {
  const response = await api.post(`/groups/${groupId}/members`, { email });
  return response.data.data;
}

export async function removeGroupMember(groupId, memberId) {
  await api.delete(`/groups/${groupId}/members/${memberId}`);
}
