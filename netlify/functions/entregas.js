const { getDb } = require('./_lib/db');
const { json, preflight, parseBody, getSubPath, requireAuth, isValidUrl, handleError } = require('./_lib/auth');

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;

  const sub = getSubPath(event, 'entregas');
  const idMatch = sub.match(/^\/(\d+)$/);

  const baseAuth = requireAuth(event);
  if (baseAuth.error) return baseAuth.error;

  try {
    const sql = getDb();

    if (event.httpMethod === 'GET' && !sub) {
      const auth = requireAuth(event);
      if (auth.error) return auth.error;
      const tareaId = event.queryStringParameters?.tarea_id;

      if (auth.user.rol === 'estudiante') {
        const rows = await sql(
          `SELECT e.*, t.titulo AS tarea_titulo, t.semestre, t.modulo_num, t.puntaje_max
           FROM entregas e
           JOIN tareas t ON t.id = e.tarea_id
           WHERE e.estudiante_id = $1
           ORDER BY e.submitted_at DESC`,
          [auth.user.sub]
        );
        return json(200, { entregas: rows });
      }

      let rows;
      if (tareaId) {
        rows = await sql(
          `SELECT e.*, t.titulo AS tarea_titulo, t.semestre, t.modulo_num, t.puntaje_max,
                  u.nombre || CASE WHEN u.apellido <> '' THEN ' ' || u.apellido ELSE '' END AS estudiante_nombre,
                  u.email AS estudiante_email
           FROM entregas e
           JOIN tareas t ON t.id = e.tarea_id
           JOIN users u ON u.id = e.estudiante_id
           WHERE e.tarea_id = $1
           ORDER BY e.submitted_at DESC`,
          [Number(tareaId)]
        );
      } else {
        rows = await sql(
          `SELECT e.*, t.titulo AS tarea_titulo, t.semestre, t.modulo_num, t.puntaje_max,
                  u.nombre || CASE WHEN u.apellido <> '' THEN ' ' || u.apellido ELSE '' END AS estudiante_nombre,
                  u.email AS estudiante_email
           FROM entregas e
           JOIN tareas t ON t.id = e.tarea_id
           JOIN users u ON u.id = e.estudiante_id
           ORDER BY e.submitted_at DESC
           LIMIT 200`,
          []
        );
      }
      return json(200, { entregas: rows });
    }

    if (event.httpMethod === 'POST' && !sub) {
      const auth = requireAuth(event, ['estudiante', 'administrador']);
      if (auth.error) return auth.error;
      const body = parseBody(event);
      if (!body || !body.tarea_id) return json(400, { error: 'Falta el ID de la tarea.' });
      const enlace = String(body.enlace_url || '').trim();
      const comentario = String(body.comentario || '').trim();
      if (!enlace && !comentario) {
        return json(400, { error: 'Agrega un enlace (Drive/GitHub) o un comentario de entrega.' });
      }
      if (!isValidUrl(enlace)) return json(400, { error: 'El enlace debe empezar con https:// o http://' });

      const rows = await sql(
        `INSERT INTO entregas (tarea_id, estudiante_id, enlace_url, comentario, estado, submitted_at)
         VALUES ($1, $2, $3, $4, 'enviada', NOW())
         ON CONFLICT (tarea_id, estudiante_id)
         DO UPDATE SET enlace_url = EXCLUDED.enlace_url,
                       comentario = EXCLUDED.comentario,
                       estado = 'enviada',
                       submitted_at = NOW()
         RETURNING *`,
        [Number(body.tarea_id), auth.user.sub, enlace, comentario]
      );
      return json(201, { entrega: rows[0] });
    }

    if (event.httpMethod === 'PATCH' && idMatch) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const body = parseBody(event);
      if (!body) return json(400, { error: 'JSON inválido.' });

      const nota = body.nota !== undefined && body.nota !== '' && body.nota !== null ? Number(body.nota) : null;
      if (nota !== null && (Number.isNaN(nota) || nota < 0 || nota > 100)) {
        return json(400, { error: 'La nota debe estar entre 0 y 100.' });
      }
      const estado = ['enviada', 'revisada', 'corregir'].includes(body.estado)
        ? body.estado
        : (nota !== null ? 'revisada' : 'enviada');

      const rows = await sql(
        `UPDATE entregas
         SET nota = $1, retroalimentacion = $2, estado = $3, graded_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [nota, String(body.retroalimentacion || '').trim(), estado, Number(idMatch[1])]
      );
      if (rows.length === 0) return json(404, { error: 'Entrega no encontrada.' });
      return json(200, { entrega: rows[0] });
    }

    return json(404, { error: 'Ruta de entregas no encontrada.' });
  } catch (err) {
    return handleError(err);
  }
};
