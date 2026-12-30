const { getDb } = require('./_lib/db');
const { json, preflight, parseBody, getSubPath, requireAuth, isValidUrl, handleError } = require('./_lib/auth');

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;

  const sub = getSubPath(event, 'tareas');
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
          `SELECT t.*, g.nombre AS grupo_nombre,
                  e.id AS entrega_id, e.estado AS entrega_estado, e.nota AS entrega_nota,
                  e.enlace_url AS entrega_url, e.comentario AS entrega_comentario,
                  e.retroalimentacion AS entrega_retro, e.submitted_at
           FROM tareas t
           LEFT JOIN grupos g ON g.id = t.grupo_id
           LEFT JOIN entregas e ON e.tarea_id = t.id AND e.estudiante_id = $1
           WHERE t.grupo_id IS NULL OR t.grupo_id IN (SELECT grupo_id FROM matriculas WHERE estudiante_id = $1)
           ORDER BY t.semestre ASC, t.modulo_num ASC, t.created_at DESC`,
          [auth.user.sub]
        );
      } else if (auth.user.rol === 'profesor') {
        rows = await sql(
          `SELECT t.*, g.nombre AS grupo_nombre,
                  (SELECT COUNT(*)::int FROM entregas e WHERE e.tarea_id = t.id) AS total_entregas,
                  (SELECT COUNT(*)::int FROM entregas e WHERE e.tarea_id = t.id AND e.nota IS NULL) AS pendientes_calificar
           FROM tareas t
           LEFT JOIN grupos g ON g.id = t.grupo_id
           WHERE t.profesor_id = $1 OR t.profesor_id IS NULL
           ORDER BY t.semestre ASC, t.modulo_num ASC, t.created_at DESC`,
          [auth.user.sub]
        );
      } else {
        rows = await sql(
          `SELECT t.*, g.nombre AS grupo_nombre,
                  u.nombre AS profesor_nombre,
                  (SELECT COUNT(*)::int FROM entregas e WHERE e.tarea_id = t.id) AS total_entregas
           FROM tareas t
           LEFT JOIN grupos g ON g.id = t.grupo_id
           LEFT JOIN users u ON u.id = t.profesor_id
           ORDER BY t.semestre ASC, t.modulo_num ASC, t.created_at DESC`,
          []
        );
      }
      return json(200, { tareas: rows });
    }

    if (event.httpMethod === 'POST' && !sub) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const body = parseBody(event);
      if (!body || !body.titulo || !body.semestre || !body.modulo_num) {
        return json(400, { error: 'Completa título, semestre (1-4) y módulo (1-20).' });
      }
      const sem = Number(body.semestre);
      const mod = Number(body.modulo_num);
      if (sem < 1 || sem > 4 || mod < 1 || mod > 20) {
        return json(400, { error: 'Semestre (1–4) o módulo (1–20) fuera de rango.' });
      }
      const url = String(body.enlace_recurso || '').trim();
      if (!isValidUrl(url)) return json(400, { error: 'El enlace de recurso debe empezar con https:// o http://' });

      const rows = await sql(
        `INSERT INTO tareas (titulo, descripcion, semestre, modulo_num, grupo_id, profesor_id, fecha_limite, enlace_recurso, puntaje_max)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [
          String(body.titulo).trim(),
          String(body.descripcion || '').trim(),
          sem,
          mod,
          body.grupo_id ? Number(body.grupo_id) : null,
          auth.user.sub,
          body.fecha_limite || null,
          url,
          body.puntaje_max ? Number(body.puntaje_max) : 100
        ]
      );
      return json(201, { tarea: rows[0] });
    }

    if (event.httpMethod === 'DELETE' && idMatch) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const del = await sql('DELETE FROM tareas WHERE id = $1 RETURNING id', [Number(idMatch[1])]);
      if (del.length === 0) return json(404, { error: 'Tarea no encontrada.' });
      return json(200, { ok: true });
    }

    return json(404, { error: 'Ruta de tareas no encontrada.' });
  } catch (err) {
    return handleError(err);
  }
};
