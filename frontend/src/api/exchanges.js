import apiClient from './client';

export async function fetchExchanges(params = {}) {
  const { data } = await apiClient.get('/exchanges/', { params });
  return data;
}

export async function fetchExchangeDetail(id) {
  const { data } = await apiClient.get(`/exchanges/${id}/`);
  return data;
}

export async function createExchange(payload) {
  const { data } = await apiClient.post('/exchanges/', payload);
  return data;
}

export async function updateExchangeStatus(id, status, note = '') {
  const { data } = await apiClient.patch(`/exchanges/${id}/status/`, { status, note });
  return data;
}

export async function cancelExchange(id, reason = '') {
  const { data } = await apiClient.post(`/exchanges/${id}/cancel/`, { reason });
  return data;
}
