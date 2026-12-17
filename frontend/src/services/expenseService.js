import api from './api';

export async function listExpenses(groupId) {
  const response = await api.get(`/groups/${groupId}/expenses`);
  return response.data.data;
}

export async function getExpense(expenseId) {
  const response = await api.get(`/expenses/${expenseId}`);
  return response.data.data;
}

export async function previewExpense(groupId, payload) {
  const response = await api.post(`/groups/${groupId}/expenses/preview`, payload);
  return response.data.data;
}

export async function createExpense(groupId, payload) {
  const response = await api.post(`/groups/${groupId}/expenses`, payload);
  return response.data.data;
}

export async function updateExpense(expenseId, payload) {
  const response = await api.patch(`/expenses/${expenseId}`, payload);
  return response.data.data;
}

export async function deleteExpense(expenseId) {
  await api.delete(`/expenses/${expenseId}`);
}
