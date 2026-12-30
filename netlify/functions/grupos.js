const { getDb } = require('./_lib/db');
const { json, preflight, parseBody, getSubPath, requireAuth, handleError } = require('./_lib/auth');

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;

  const sub = getSubPath(event, 'grupos');
  const idMatch = sub.match(/^\/(\d+)$/);
  const matMatch = sub.match(/^\/(\d+)\/matricular$/);
  const unmatMatch = sub.match(/^\/(\d+)\/matricular\/(\d+)$/);
  const estMatch = sub.match(/^\/(\d+)\/estudiantes$/);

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
          `SELECT g.*, u.nombre || CASE WHEN u.apellido <> '' THEN ' ' || u.apellido ELSE '' END AS profesor_nombre,
                  (SELECT COUNT(*)::int FROM matriculas m2 WHERE m2.grupo_id = g.id) AS total_estudiantes
           FROM grupos g
           LEFT JOIN users u ON u.id = g.profesor_id
           WHERE g.id IN (SELECT grupo_id FROM matriculas WHERE estudiante_id = $1)
           ORDER BY g.semestre ASC, g.nombre ASC`,
          [auth.user.sub]
        );
      } else if (auth.user.rol === 'profesor') {
        rows = await sql(
          `SELECT g.*, u.nombre || CASE WHEN u.apellido <> '' THEN ' ' || u.apellido ELSE '' END AS profesor_nombre,
                  (SELECT COUNT(*)::int FROM matriculas m WHERE m.grupo_id = g.id) AS total_estudiantes
           FROM grupos g
           LEFT JOIN users u ON u.id = g.profesor_id
           WHERE g.profesor_id = $1 OR g.profesor_id IS NULL
           ORDER BY g.semestre ASC, g.nombre ASC`,
          [auth.user.sub]
        );
      } else {
        rows = await sql(
          `SELECT g.*, u.nombre || CASE WHEN u.apellido <> '' THEN ' ' || u.apellido ELSE '' END AS profesor_nombre,
                  (SELECT COUNT(*)::int FROM matriculas m WHERE m.grupo_id = g.id) AS total_estudiantes
           FROM grupos g
           LEFT JOIN users u ON u.id = g.profesor_id
           ORDER BY g.semestre ASC, g.nombre ASC`,
          []
        );
      }
      return json(200, { grupos: rows });
    }

    if (event.httpMethod === 'GET' && estMatch) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const grupoId = Number(estMatch[1]);
      const rows = await sql(
        `SELECT u.id, u.nombre, u.apellido, u.email, u.estado, u.nivel_asignado, m.created_at AS matriculado_at
         FROM matriculas m
         JOIN users u ON u.id = m.estudiante_id
         WHERE m.grupo_id = $1
         ORDER BY u.nombre ASC`,
        [grupoId]
      );
      return json(200, { estudiantes: rows });
    }

    if (event.httpMethod === 'POST' && !sub) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const body = parseBody(event);
      if (!body || !body.nombre || !body.semestre) {
        return json(400, { error: 'Indica nombre del grupo y semestre (1 a 4).' });
      }
      const sem = Number(body.semestre);
      if (sem < 1 || sem > 4) return json(400, { error: 'El semestre debe estar entre 1 y 4.' });
      const profId = auth.user.rol === 'profesor'
        ? auth.user.sub
        : (body.profesor_id ? Number(body.profesor_id) : null);

      const rows = await sql(
        `INSERT INTO grupos (nombre, semestre, turno, profesor_id, descripcion)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          String(body.nombre).trim(),
          sem,
          String(body.turno || 'Virtual / Flexible').trim(),
          profId,
          String(body.descripcion || '').trim()
        ]
      );
      return json(201, { grupo: rows[0] });
    }

    if (event.httpMethod === 'POST' && matMatch) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const grupoId = Number(matMatch[1]);
      const body = parseBody(event);
      if (!body || !body.estudiante_id) return json(400, { error: 'Indica el ID del estudiante.' });
      await sql(
        'INSERT INTO matriculas (grupo_id, estudiante_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [grupoId, Number(body.estudiante_id)]
      );
      return json(200, { ok: true, message: 'Estudiante matriculado en el grupo.' });
    }

    if (event.httpMethod === 'DELETE' && unmatMatch) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      await sql('DELETE FROM matriculas WHERE grupo_id = $1 AND estudiante_id = $2', [
        Number(unmatMatch[1]),
        Number(unmatMatch[2])
      ]);
      return json(200, { ok: true });
    }

    if (event.httpMethod === 'DELETE' && idMatch) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const del = await sql('DELETE FROM grupos WHERE id = $1 RETURNING id', [Number(idMatch[1])]);
      if (del.length === 0) return json(404, { error: 'Grupo no encontrado.' });
      return json(200, { ok: true });
    }

    return json(404, { error: 'Ruta de grupos no encontrada.' });
  } catch (err) {
    return handleError(err);
  }
};
