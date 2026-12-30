// js/api.js — Cliente REST real para Netlify Functions + Neon Postgres (sin localStorage mock)
(function (window) {
  const TOKEN_KEY = 'educonnect_jwt';
  const USER_KEY = 'educonnect_user';

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  }

  function setSession(token, user) {
    try {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {}
  }

  function clearSession() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {}
  }

  function getStoredUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  async function request(path, options = {}) {
    const token = getToken();
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (token && !headers.Authorization) {
      headers.Authorization = 'Bearer ' + token;
    }
    let res;
    try {
      res = await fetch(path, Object.assign({}, options, { headers }));
    } catch {
      throw new Error('No hay conexión con el servidor (/api). Verifica tu despliegue en Netlify.');
    }
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    if (!res.ok) {
      const err = new Error(data.error || `Error ${res.status}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function redirectByRole(rol, fromSubdir = false) {
    const base = fromSubdir ? '..' : '.';
    if (rol === 'administrador') location.href = `${base}/admin/dashboard.html`;
    else if (rol === 'profesor') location.href = `${base}/profesor/dashboard.html`;
    else location.href = `${base}/student/dashboard.html`;
  }

  async function requireRole(allowedRoles = []) {
    const token = getToken();
    if (!token) {
      location.href = '../login.html';
      return null;
    }
    try {
      const { user } = await request('/api/auth/me');
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      if (allowedRoles.length && !allowedRoles.includes(user.rol)) {
        redirectByRole(user.rol, true);
        return null;
      }
      return user;
    } catch (e) {
      if (e.status === 401) {
        clearSession();
        location.href = '../login.html';
      }
      throw e;
    }
  }

  function logout(fromSubdir = false) {
    clearSession();
    location.href = fromSubdir ? '../login.html' : './login.html';
  }

  window.API = {
    getToken,
    setSession,
    clearSession,
    getStoredUser,
    request,
    redirectByRole,
    requireRole,
    logout,
    health: () => request('/api/health'),
    setup: (setupSecret = '') => request('/api/setup', { method: 'POST', body: JSON.stringify({ setupSecret }) }),
    login: (email, password) => request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
    me: () => request('/api/auth/me'),
    changePassword: (currentPassword, newPassword) => request('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
    resumen: () => request('/api/resumen'),
    users: {
      list: (rol = '') => request('/api/users' + (rol ? `?rol=${encodeURIComponent(rol)}` : '')),
      create: (payload) => request('/api/users', { method: 'POST', body: JSON.stringify(payload) }),
      update: (id, payload) => request(`/api/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
      remove: (id) => request(`/api/users/${id}`, { method: 'DELETE' })
    },
    grupos: {
      list: () => request('/api/grupos'),
      create: (payload) => request('/api/grupos', { method: 'POST', body: JSON.stringify(payload) }),
      remove: (id) => request(`/api/grupos/${id}`, { method: 'DELETE' }),
      estudiantes: (id) => request(`/api/grupos/${id}/estudiantes`),
      matricular: (grupoId, estudianteId) => request(`/api/grupos/${grupoId}/matricular`, { method: 'POST', body: JSON.stringify({ estudiante_id: estudianteId }) }),
      desmatricular: (grupoId, estudianteId) => request(`/api/grupos/${grupoId}/matricular/${estudianteId}`, { method: 'DELETE' })
    },
    tareas: {
      list: () => request('/api/tareas'),
      create: (payload) => request('/api/tareas', { method: 'POST', body: JSON.stringify(payload) }),
      remove: (id) => request(`/api/tareas/${id}`, { method: 'DELETE' })
    },
    entregas: {
      list: (tareaId = '') => request('/api/entregas' + (tareaId ? `?tarea_id=${encodeURIComponent(tareaId)}` : '')),
      submit: (payload) => request('/api/entregas', { method: 'POST', body: JSON.stringify(payload) }),
      grade: (id, payload) => request(`/api/entregas/${id}`, { method: 'PATCH', body: JSON.stringify(payload) })
    },
    avisos: {
      list: () => request('/api/avisos'),
      create: (payload) => request('/api/avisos', { method: 'POST', body: JSON.stringify(payload) }),
      remove: (id) => request(`/api/avisos/${id}`, { method: 'DELETE' })
    },
    recursos: {
      list: (params = '') => request('/api/recursos' + (params ? `?${params}` : '')),
      create: (payload) => request('/api/recursos', { method: 'POST', body: JSON.stringify(payload) }),
      remove: (id) => request(`/api/recursos/${id}`, { method: 'DELETE' })
    }
  };
})(window);
