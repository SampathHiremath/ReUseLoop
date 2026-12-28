import apiClient from './client';

export async function fetchResourceRequests(params = {}) {
  const { data } = await apiClient.get('/requests/', { params });
  return data;
}

export async function fetchMyResourceRequests() {
  const { data } = await apiClient.get('/requests/mine/');
  return data;
}

export async function createResourceRequest(payload) {
  const { data } = await apiClient.post('/requests/', payload);
  return data;
}

export async function deleteResourceRequest(id) {
  await apiClient.delete(`/requests/${id}/`);
}

export async function respondToResourceRequest(requestId, payload) {
  const { data } = await apiClient.post(`/requests/${requestId}/respond/`, payload);
  return data;
}

export async function fetchRecommendedResources(params = {}) {
  const { data } = await apiClient.get('/matching/recommendations/', { params });
  return data;
}

export async function fetchMatchingRequests(params = {}) {
  const { data } = await apiClient.get('/matching/requests/', { params });
  return data;
}

export async function fetchResourceMatches(resourceId) {
  const { data } = await apiClient.get(`/matching/resources/${resourceId}/`);
  return data;
}
