import api from './api';

export async function registerUser(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data.data;
}

export async function loginUser(payload) {
  const response = await api.post('/auth/login', payload);
  return response.data.data;
}

export async function logoutUser() {
  await api.post('/auth/logout');
}

export async function getCurrentUser() {
  const response = await api.get('/auth/me');
  return response.data.data;
}
