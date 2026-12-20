const API_BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

const getAuthHeader = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const getHeaders = () => ({
  'Content-Type': 'application/json',
  ...getAuthHeader()
});

let slowRequestsActive = 0;

const notifyWaking = (active) => {
  window.dispatchEvent(new CustomEvent('medisync:waking', { detail: { active } }));
};

const REQUEST_TIMEOUT_MS = 25000;

const fetchWithMonitor = async (url, options = {}) => {
  let markedSlow = false;
  const timer = setTimeout(() => {
    markedSlow = true;
    slowRequestsActive += 1;
    notifyWaking(true);
  }, 4000);

  const timeoutController = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    timeoutController.abort();
  }, REQUEST_TIMEOUT_MS);

  const externalSignal = options.signal;
  const onExternalAbort = () => timeoutController.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      timeoutController.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    return await fetch(url, { ...options, signal: timeoutController.signal });
  } catch (err) {
    if (timedOut && !externalSignal?.aborted) {
      const timeoutErr = new Error('El servidor está tardando en responder. Intenta nuevamente en unos segundos.');
      timeoutErr.name = 'TimeoutError';
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
    if (markedSlow) {
      slowRequestsActive = Math.max(0, slowRequestsActive - 1);
      if (slowRequestsActive === 0) notifyWaking(false);
    }
  }
};

const handleResponse = async (response, hadAuth) => {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && hadAuth) {
      window.dispatchEvent(new CustomEvent('medisync:unauthorized'));
    }
    const errorMsg = data.error || `Error ${response.status}: ${response.statusText}`;
    const err = new Error(errorMsg);
    err.status = response.status;
    throw err;
  }
  return data;
};

export const api = {
  warmup: () => {
    fetch(`${API_BASE_URL}/health`, { method: 'GET' }).catch(() => {});
  },

  get: async (endpoint, options = {}) => {
    const headers = getHeaders();
    const response = await fetchWithMonitor(`${API_BASE_URL}${endpoint}`, {
      method: 'GET',
      headers,
      ...(options.signal ? { signal: options.signal } : {})
    });
    return handleResponse(response, Boolean(headers.Authorization));
  },

  post: async (endpoint, body, options = {}) => {
    const headers = getHeaders();
    const response = await fetchWithMonitor(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      ...(options.keepalive ? { keepalive: true } : {})
    });
    return handleResponse(response, Boolean(headers.Authorization));
  },

  put: async (endpoint, body) => {
    const headers = getHeaders();
    const response = await fetchWithMonitor(`${API_BASE_URL}${endpoint}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body)
    });
    return handleResponse(response, Boolean(headers.Authorization));
  },

  patch: async (endpoint, body) => {
    const headers = getHeaders();
    const response = await fetchWithMonitor(`${API_BASE_URL}${endpoint}`, {
      method: 'PATCH',
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    return handleResponse(response, Boolean(headers.Authorization));
  },

  delete: async (endpoint) => {
    const headers = getHeaders();
    const response = await fetchWithMonitor(`${API_BASE_URL}${endpoint}`, {
      method: 'DELETE',
      headers
    });
    return handleResponse(response, Boolean(headers.Authorization));
  },

  upload: async (endpoint, formData) => {
    const headers = getAuthHeader();
    const response = await fetchWithMonitor(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers,
      body: formData
    });
    return handleResponse(response, Boolean(headers.Authorization));
  },

  openProtectedFile: async (docId) => {
    // Abrir pestaña síncronamente dentro del gesto de usuario (evita bloqueo en Safari/iOS PWA)
    const popup = window.open('', '_blank', 'noopener,noreferrer');
    try {
      const res = await api.get(`/documentos/${docId}/file`);
      if (res.mode === 'signed_url' && res.url) {
        if (popup && !popup.closed) {
          popup.location.replace(res.url);
        } else {
          window.location.assign(res.url);
        }
        return;
      }

      if (res.mode === 'stream' && res.downloadPath) {
        const fileResp = await fetchWithMonitor(`${API_BASE_URL}${res.downloadPath}`, {
          method: 'GET',
          headers: getAuthHeader()
        });
        if (!fileResp.ok) {
          throw new Error('No se pudo descargar el archivo.');
        }
        const blob = await fileResp.blob();
        const objectUrl = URL.createObjectURL(blob);
        if (popup && !popup.closed) {
          popup.location.replace(objectUrl);
        } else {
          const link = document.createElement('a');
          link.href = objectUrl;
          link.download = res.file_name || 'documento';
          document.body.appendChild(link);
          link.click();
          link.remove();
        }
        setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
        return;
      }

      if (popup && !popup.closed) popup.close();
    } catch (err) {
      if (popup && !popup.closed) popup.close();
      throw err;
    }
  }
};
