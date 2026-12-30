const { getDb } = require('./_lib/db');
const { json, preflight, parseBody, getSubPath, requireAuth, sanitizeUser, hashPassword, handleError } = require('./_lib/auth');

const VALID_ROLES = ['administrador', 'profesor', 'estudiante'];
const VALID_ESTADOS = ['activo', 'inactivo'];

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;

  const sub = getSubPath(event, 'users');
  const idMatch = sub.match(/^\/(\d+)$/);

  try {
    if (event.httpMethod === 'GET' && !sub) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const sql = getDb();
      const rolFilter = event.queryStringParameters?.rol || '';
      let rows;
      if (auth.user.rol === 'profesor') {
        rows = await sql(
          "SELECT id, nombre, apellido, email, rol, estado, nivel_asignado, telefono, created_at FROM users WHERE rol = 'estudiante' ORDER BY nombre ASC, id ASC",
          []
        );
      } else if (rolFilter && VALID_ROLES.includes(rolFilter)) {
        rows = await sql(
          'SELECT id, nombre, apellido, email, rol, estado, nivel_asignado, telefono, created_at FROM users WHERE rol = $1 ORDER BY rol ASC, nombre ASC',
          [rolFilter]
        );
      } else {
        rows = await sql(
          'SELECT id, nombre, apellido, email, rol, estado, nivel_asignado, telefono, created_at FROM users ORDER BY rol ASC, nombre ASC',
          []
        );
      }
      return json(200, { users: rows.map(sanitizeUser) });
    }

    if (event.httpMethod === 'POST' && !sub) {
      const auth = requireAuth(event, ['administrador']);
      if (auth.error) return auth.error;
      const sql = getDb();
      const body = parseBody(event);
      if (!body || !body.nombre || !body.email || !body.password || !body.rol) {
        return json(400, { error: 'Completa nombre, correo, contraseña y rol.' });
      }
      const rol = String(body.rol).trim();
      if (!VALID_ROLES.includes(rol)) return json(400, { error: 'Rol inválido.' });
      if (String(body.password).length < 6) {
        return json(400, { error: 'La contraseña debe tener al menos 6 caracteres.' });
      }
      const email = String(body.email).trim().toLowerCase();
      const hash = await hashPassword(body.password);
      const rows = await sql(
        `INSERT INTO users (nombre, apellido, email, password_hash, rol, estado, nivel_asignado, telefono)
         VALUES ($1, $2, $3, $4, $5, 'activo', $6, $7)
         RETURNING id, nombre, apellido, email, rol, estado, nivel_asignado, telefono, created_at`,
        [
          String(body.nombre).trim(),
          String(body.apellido || '').trim(),
          email,
          hash,
          rol,
          String(body.nivel_asignado || 'Semestre 1 — Básico').trim(),
          String(body.telefono || '').trim()
        ]
      );
      return json(201, { user: sanitizeUser(rows[0]) });
    }

    if (event.httpMethod === 'PATCH' && idMatch) {
      const auth = requireAuth(event, ['administrador']);
      if (auth.error) return auth.error;
      const sql = getDb();
      const targetId = Number(idMatch[1]);
      const body = parseBody(event);
      if (!body) return json(400, { error: 'JSON inválido.' });

      const existing = await sql('SELECT * FROM users WHERE id = $1 LIMIT 1', [targetId]);
      if (existing.length === 0) return json(404, { error: 'Usuario no encontrado.' });
      const cur = existing[0];

      const nombre = body.nombre !== undefined ? String(body.nombre).trim() : cur.nombre;
      const apellido = body.apellido !== undefined ? String(body.apellido).trim() : cur.apellido;
      const rol = body.rol !== undefined ? String(body.rol).trim() : cur.rol;
      const estado = body.estado !== undefined ? String(body.estado).trim() : cur.estado;
      const nivel = body.nivel_asignado !== undefined ? String(body.nivel_asignado).trim() : cur.nivel_asignado;
      const telefono = body.telefono !== undefined ? String(body.telefono).trim() : cur.telefono;
      if (!VALID_ROLES.includes(rol) || !VALID_ESTADOS.includes(estado)) {
        return json(400, { error: 'Rol o estado inválido.' });
      }

      let passwordHash = cur.password_hash;
      if (body.password && String(body.password).trim().length > 0) {
        if (String(body.password).length < 6) {
          return json(400, { error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
        }
        passwordHash = await hashPassword(body.password);
      }

      const rows = await sql(
        `UPDATE users
         SET nombre=$1, apellido=$2, rol=$3, estado=$4, nivel_asignado=$5, telefono=$6, password_hash=$7, updated_at=NOW()
         WHERE id=$8
         RETURNING id, nombre, apellido, email, rol, estado, nivel_asignado, telefono, created_at`,
        [nombre, apellido, rol, estado, nivel, telefono, passwordHash, targetId]
      );
      return json(200, { user: sanitizeUser(rows[0]) });
    }

    if (event.httpMethod === 'DELETE' && idMatch) {
      const auth = requireAuth(event, ['administrador']);
      if (auth.error) return auth.error;
      const sql = getDb();
      const targetId = Number(idMatch[1]);
      if (targetId === auth.user.sub) {
        return json(400, { error: 'No puedes eliminar tu propia cuenta de administrador activa.' });
      }
      const deleted = await sql('DELETE FROM users WHERE id = $1 RETURNING id', [targetId]);
      if (deleted.length === 0) return json(404, { error: 'Usuario no encontrado.' });
      return json(200, { ok: true, id: targetId });
    }

    return json(404, { error: 'Ruta de usuarios no encontrada.' });
  } catch (err) {
    return handleError(err);
  }
};
