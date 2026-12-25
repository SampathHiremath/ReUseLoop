import apiClient from './client';

export async function fetchCategories() {
  const { data } = await apiClient.get('/categories/');
  return data;
}

export async function fetchResources(params = {}) {
  const { data } = await apiClient.get('/resources/', { params });
  return data;
}

export async function fetchFeaturedResources() {
  const { data } = await apiClient.get('/resources/featured/');
  return data;
}

export async function fetchResourceLocations() {
  const { data } = await apiClient.get('/resources/locations/');
  return data;
}

export async function fetchMyResources(params = {}) {
  const { data } = await apiClient.get('/resources/mine/', { params });
  return data;
}

export async function fetchResourceDetail(id) {
  const { data } = await apiClient.get(`/resources/${id}/`);
  return data;
}

export async function createResource(formData) {
  const { data } = await apiClient.post('/resources/', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function updateResource(id, payload, isMultipart = false) {
  const config = isMultipart
    ? { headers: { 'Content-Type': 'multipart/form-data' } }
    : undefined;
  const { data } = await apiClient.patch(`/resources/${id}/`, payload, config);
  return data;
}

export async function deleteResource(id) {
  await apiClient.delete(`/resources/${id}/`);
}

export async function uploadResourceImages(id, files) {
  const formData = new FormData();
  files.forEach((f) => formData.append('images', f));
  const { data } = await apiClient.post(`/resources/${id}/images/`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function deleteResourceImage(resourceId, imageId) {
  await apiClient.delete(`/resources/${resourceId}/images/${imageId}/`);
}
