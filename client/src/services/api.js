const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const getAuthHeader = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const getHeaders = () => ({
  'Content-Type': 'application/json',
  ...getAuthHeader()
});

const handleResponse = async (response) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const errorMsg = data.error || `Error ${response.status}: ${response.statusText}`;
    throw new Error(errorMsg);
  }
  return data;
};

export const api = {
  get: async (endpoint) => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'GET',
      headers: getHeaders()
    });
    return handleResponse(response);
  },

  post: async (endpoint, body) => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    return handleResponse(response);
  },

  put: async (endpoint, body) => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(body)
    });
    return handleResponse(response);
  },

  patch: async (endpoint, body) => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'PATCH',
      headers: getHeaders(),
      body: body ? JSON.stringify(body) : undefined
    });
    return handleResponse(response);
  },

  delete: async (endpoint) => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'DELETE',
      headers: getHeaders()
    });
    return handleResponse(response);
  },

  upload: async (endpoint, formData) => {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: formData
    });
    return handleResponse(response);
  },

  /**
   * Abre un archivo médico privado (URL firmada de Supabase Storage o stream autenticado en local)
   */
  openProtectedFile: async (docId) => {
    const res = await api.get(`/documentos/${docId}/file`);
    if (res.mode === 'signed_url' && res.url) {
      window.open(res.url, '_blank', 'noopener,noreferrer');
      return;
    }

    if (res.mode === 'stream' && res.downloadPath) {
      const fileResp = await fetch(`${API_BASE_URL}${res.downloadPath}`, {
        method: 'GET',
        headers: getAuthHeader()
      });
      if (!fileResp.ok) {
        throw new Error('No se pudo descargar el archivo.');
      }
      const blob = await fileResp.blob();
      const objectUrl = URL.createObjectURL(blob);
      window.open(objectUrl, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    }
  }
};
