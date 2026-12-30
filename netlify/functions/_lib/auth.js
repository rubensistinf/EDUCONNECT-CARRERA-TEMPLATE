const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS'
};

function json(statusCode, data) {
  return {
    statusCode,
    headers: CORS_HEADERS,
    body: JSON.stringify(data)
  };
}

function preflight(event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }
  return null;
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    const err = new Error('JWT_SECRET no está configurada correctamente en Netlify (mínimo 16 caracteres).');
    err.statusCode = 503;
    throw err;
  }
  return secret;
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      rol: user.rol,
      nombre: user.nombre
    },
    getJwtSecret(),
    { expiresIn: '7d' }
  );
}

function getAuthUser(event) {
  const header = event.headers?.authorization || event.headers?.Authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  try {
    return jwt.verify(token, getJwtSecret());
  } catch {
    return null;
  }
}

function requireAuth(event, roles = []) {
  const user = getAuthUser(event);
  if (!user) {
    return { error: json(401, { error: 'Sesión requerida o expirada. Inicia sesión nuevamente.' }) };
  }
  if (roles.length && !roles.includes(user.rol)) {
    return { error: json(403, { error: 'No tienes permisos para realizar esta acción.' }) };
  }
  return { user };
}

function parseBody(event) {
  if (!event.body) return {};
  try {
    return JSON.parse(event.body);
  } catch {
    return null;
  }
}

function getSubPath(event, fnName) {
  const raw = (event.path || '').split('?')[0];
  for (const prefix of [`/.netlify/functions/${fnName}`, `/api/${fnName}`]) {
    if (raw.startsWith(prefix)) {
      return raw.slice(prefix.length).replace(/\/+$/, '') || '';
    }
  }
  return '';
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    apellido: row.apellido || '',
    email: row.email,
    rol: row.rol,
    estado: row.estado,
    nivel_asignado: row.nivel_asignado || '',
    telefono: row.telefono || '',
    created_at: row.created_at
  };
}

function isValidUrl(value) {
  if (!value) return true;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function handleError(err) {
  console.error('[API ERROR]', err?.code || '', err?.message || err);
  if (err?.statusCode) {
    return json(err.statusCode, { error: err.message });
  }
  if (err?.code === '23505') {
    return json(409, { error: 'Ya existe un registro con ese valor (por ejemplo, correo duplicado).' });
  }
  if (err?.code === '22P02') {
    return json(400, { error: 'Formato de identificador o dato no válido.' });
  }
  if (err?.code === '42P01') {
    return json(503, { error: 'La base de datos aún no está inicializada. Ejecuta la configuración inicial.' });
  }
  return json(500, { error: 'Error interno del servidor. Intenta nuevamente.' });
}

async function hashPassword(plain) {
  return bcrypt.hash(String(plain), 10);
}

async function comparePassword(plain, hash) {
  return bcrypt.compare(String(plain), String(hash));
}

module.exports = {
  json,
  preflight,
  signToken,
  getAuthUser,
  requireAuth,
  parseBody,
  getSubPath,
  sanitizeUser,
  isValidUrl,
  handleError,
  hashPassword,
  comparePassword
};
