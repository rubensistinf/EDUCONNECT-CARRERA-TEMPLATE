const { getDb } = require('./_lib/db');
const { json, preflight, parseBody, getSubPath, requireAuth, handleError } = require('./_lib/auth');

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;

  const sub = getSubPath(event, 'avisos');
  const idMatch = sub.match(/^\/(\d+)$/);

  const baseAuth = requireAuth(event);
  if (baseAuth.error) return baseAuth.error;

  try {
    const sql = getDb();

    if (event.httpMethod === 'GET' && !sub) {
      const auth = requireAuth(event);
      if (auth.error) return auth.error;
      let rows;
      if (auth.user.rol === 'estudiante') {
        rows = await sql(
          `SELECT a.*, u.nombre AS autor_nombre
           FROM avisos a LEFT JOIN users u ON u.id = a.autor_id
           WHERE a.audiencia IN ('todos', 'estudiantes')
           ORDER BY a.created_at DESC LIMIT 50`,
          []
        );
      } else if (auth.user.rol === 'profesor') {
        rows = await sql(
          `SELECT a.*, u.nombre AS autor_nombre
           FROM avisos a LEFT JOIN users u ON u.id = a.autor_id
           WHERE a.audiencia IN ('todos', 'profesores')
           ORDER BY a.created_at DESC LIMIT 50`,
          []
        );
      } else {
        rows = await sql(
          `SELECT a.*, u.nombre AS autor_nombre
           FROM avisos a LEFT JOIN users u ON u.id = a.autor_id
           ORDER BY a.created_at DESC LIMIT 50`,
          []
        );
      }
      return json(200, { avisos: rows });
    }

    if (event.httpMethod === 'POST' && !sub) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const body = parseBody(event);
      if (!body || !body.titulo || !body.mensaje) {
        return json(400, { error: 'Completa el título y el mensaje del aviso.' });
      }
      const prioridad = ['normal', 'importante', 'urgente'].includes(body.prioridad) ? body.prioridad : 'normal';
      const audiencia = ['todos', 'estudiantes', 'profesores'].includes(body.audiencia) ? body.audiencia : 'todos';

      const rows = await sql(
        `INSERT INTO avisos (titulo, mensaje, prioridad, audiencia, autor_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [String(body.titulo).trim(), String(body.mensaje).trim(), prioridad, audiencia, auth.user.sub]
      );
      return json(201, { aviso: rows[0] });
    }

    if (event.httpMethod === 'DELETE' && idMatch) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const del = await sql('DELETE FROM avisos WHERE id = $1 RETURNING id', [Number(idMatch[1])]);
      if (del.length === 0) return json(404, { error: 'Aviso no encontrado.' });
      return json(200, { ok: true });
    }

    return json(404, { error: 'Ruta de avisos no encontrada.' });
  } catch (err) {
    return handleError(err);
  }
};
