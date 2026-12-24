import apiClient, { clearAuthTokens, getRefreshToken, saveAuthTokens } from './client';

export async function registerUser(payload) {
  const { data } = await apiClient.post('/auth/register/', payload);
  saveAuthTokens(data.tokens);
  return data.user;
}

export async function loginUser(credentials) {
  const { data } = await apiClient.post('/auth/login/', credentials);
  saveAuthTokens(data.tokens);
  return data.user;
}

export async function logoutUser() {
  const refresh = getRefreshToken();
  try {
    if (refresh) {
      await apiClient.post('/auth/logout/', { refresh });
    }
  } finally {
    clearAuthTokens();
  }
}

export async function fetchProfile() {
  const { data } = await apiClient.get('/auth/profile/');
  return data;
}

export async function updateProfile(payload, isMultipart = false) {
  const config = isMultipart
    ? { headers: { 'Content-Type': 'multipart/form-data' } }
    : undefined;
  const { data } = await apiClient.patch('/auth/profile/', payload, config);
  return data;
}

export async function changePassword(payload) {
  const { data } = await apiClient.post('/auth/change-password/', payload);
  return data;
}

export async function fetchMyOrganizations() {
  const { data } = await apiClient.get('/organizations/');
  return data.results ?? data;
}

export async function fetchOrganizationDetail(orgId) {
  const { data } = await apiClient.get(`/organizations/${orgId}/`);
  return data;
}

export async function updateOrganization(orgId, payload, isMultipart = false) {
  const config = isMultipart
    ? { headers: { 'Content-Type': 'multipart/form-data' } }
    : undefined;
  const { data } = await apiClient.patch(`/organizations/${orgId}/`, payload, config);
  return data;
}

export async function fetchOrganizationMembers(orgId) {
  const { data } = await apiClient.get(`/organizations/${orgId}/members/`);
  return data;
}

export async function addOrganizationMember(orgId, payload) {
  const { data } = await apiClient.post(`/organizations/${orgId}/members/`, payload);
  return data;
}

export async function removeOrganizationMember(orgId, memberId) {
  await apiClient.delete(`/organizations/${orgId}/members/${memberId}/`);
}
