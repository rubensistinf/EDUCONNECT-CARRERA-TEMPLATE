const { getDb } = require('./_lib/db');
const {
  json, preflight, parseBody, getSubPath, signToken,
  requireAuth, sanitizeUser, comparePassword, hashPassword, handleError
} = require('./_lib/auth');

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;

  const sub = getSubPath(event, 'auth');

  try {
    if (sub === '/login' && event.httpMethod === 'POST') {
      const body = parseBody(event);
      if (!body || !body.email || !body.password) {
        return json(400, { error: 'Ingresa tu correo y contraseña.' });
      }
      const email = String(body.email).trim().toLowerCase();
      const sql = getDb();
      const rows = await sql(
        'SELECT id, nombre, apellido, email, password_hash, rol, estado, nivel_asignado, telefono, created_at FROM users WHERE email = $1 LIMIT 1',
        [email]
      );
      if (rows.length === 0) {
        return json(401, { error: 'Correo o contraseña incorrectos.' });
      }
      const user = rows[0];
      if (user.estado !== 'activo') {
        return json(403, { error: 'Tu cuenta está inactiva. Contacta al administrador.' });
      }
      const ok = await comparePassword(body.password, user.password_hash);
      if (!ok) {
        return json(401, { error: 'Correo o contraseña incorrectos.' });
      }
      const token = signToken(user);
      return json(200, { token, user: sanitizeUser(user) });
    }

    if (sub === '/me' && event.httpMethod === 'GET') {
      const auth = requireAuth(event);
      if (auth.error) return auth.error;
      const sql = getDb();
      const rows = await sql(
        'SELECT id, nombre, apellido, email, rol, estado, nivel_asignado, telefono, created_at FROM users WHERE id = $1 LIMIT 1',
        [auth.user.sub]
      );
      if (rows.length === 0 || rows[0].estado !== 'activo') {
        return json(401, { error: 'Usuario no encontrado o inactivo.' });
      }
      return json(200, { user: sanitizeUser(rows[0]) });
    }

    if (sub === '/change-password' && event.httpMethod === 'POST') {
      const auth = requireAuth(event);
      if (auth.error) return auth.error;
      const body = parseBody(event);
      if (!body || !body.currentPassword || !body.newPassword) {
        return json(400, { error: 'Completa la contraseña actual y la nueva.' });
      }
      if (String(body.newPassword).length < 6) {
        return json(400, { error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
      }
      const sql = getDb();
      const rows = await sql('SELECT id, password_hash FROM users WHERE id = $1 LIMIT 1', [auth.user.sub]);
      if (rows.length === 0) return json(404, { error: 'Usuario no encontrado.' });
      const ok = await comparePassword(body.currentPassword, rows[0].password_hash);
      if (!ok) return json(401, { error: 'La contraseña actual no coincide.' });
      const hash = await hashPassword(body.newPassword);
      await sql('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [hash, auth.user.sub]);
      return json(200, { ok: true, message: 'Contraseña actualizada correctamente.' });
    }

    return json(404, { error: 'Ruta de autenticación no encontrada.' });
  } catch (err) {
    return handleError(err);
  }
};
