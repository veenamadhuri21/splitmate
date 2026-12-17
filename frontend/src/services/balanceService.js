import api from './api';

export async function getBalances(groupId) {
  const response = await api.get(`/groups/${groupId}/balances`);
  return response.data.data;
}

export async function getSuggestions(groupId) {
  const response = await api.get(`/groups/${groupId}/suggestions`);
  return response.data.data;
}
