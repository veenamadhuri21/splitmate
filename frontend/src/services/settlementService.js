import api from './api';

export async function listSettlements(groupId) {
  const response = await api.get(`/groups/${groupId}/settlements`);
  return response.data.data;
}

export async function recordSettlement(groupId, payload) {
  const response = await api.post(`/groups/${groupId}/settlements`, payload);
  return response.data.data;
}
