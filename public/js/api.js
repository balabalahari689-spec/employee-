(function (global) {
  function getCookie(name) {
    const match = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : '';
  }

  let cachedCsrfToken = '';

  async function ensureCsrfToken() {
    const fromCookie = getCookie('csrf_token');
    if (fromCookie) {
      cachedCsrfToken = fromCookie;
      return fromCookie;
    }
    if (cachedCsrfToken) return cachedCsrfToken;
    const res = await fetch('/api/auth/csrf-token', { credentials: 'include' });
    const data = await res.json();
    cachedCsrfToken = data.csrfToken || '';
    return cachedCsrfToken;
  }

  async function request(url, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const headers = { ...(options.headers || {}) };

    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const token = getCookie('csrf_token') || (await ensureCsrfToken());
      if (token) headers['X-CSRF-Token'] = token;
    }

    const res = await fetch(url, {
      ...options,
      method,
      headers,
      credentials: 'include',
      body:
        options.body && typeof options.body === 'object' && !(options.body instanceof FormData)
          ? JSON.stringify(options.body)
          : options.body,
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();

    if (!res.ok) {
      if (res.status === 401 && !options.skipAuthRedirect && !window.location.pathname.endsWith('login.html') && window.location.pathname !== '/') {
        window.location.href = '/pages/login.html?reason=session_expired';
      }
      const err = new Error(data?.message || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = data?.code;
      err.details = data?.details;
      throw err;
    }

    return data;
  }

  function buildQuery(params = {}) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, v);
      }
    });
    const str = qs.toString();
    return str ? `?${str}` : '';
  }

  global.API = {
    get: (url, params, opts) => request(url + buildQuery(params), { ...opts, method: 'GET' }),
    post: (url, body, opts) => request(url, { ...opts, method: 'POST', body }),
    put: (url, body, opts) => request(url, { ...opts, method: 'PUT', body }),
    patch: (url, body, opts) => request(url, { ...opts, method: 'PATCH', body }),
    del: (url, opts) => request(url, { ...opts, method: 'DELETE' }),
    ensureCsrfToken,
    getCookie,
    setCsrfToken(token) {
      if (token) cachedCsrfToken = token;
    },
  };
})(window);
