const { getDb } = require('./_lib/db');
const { json, preflight, requireAuth, handleError } = require('./_lib/auth');

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'GET') return json(405, { error: 'Método no permitido.' });

  const auth = requireAuth(event);
  if (auth.error) return auth.error;

  try {
    const sql = getDb();
    const rol = auth.user.rol;
    const uid = auth.user.sub;

    if (rol === 'administrador') {
      const [uCounts, gCount, tCount, eCount, rCount, aCount] = await Promise.all([
        sql("SELECT rol, COUNT(*)::int AS c FROM users WHERE estado = 'activo' GROUP BY rol", []),
        sql('SELECT COUNT(*)::int AS c FROM grupos', []),
        sql('SELECT COUNT(*)::int AS c FROM tareas', []),
        sql('SELECT COUNT(*)::int AS c, AVG(nota)::numeric(5,2) AS avg_nota FROM entregas', []),
        sql('SELECT COUNT(*)::int AS c FROM recursos_multimedia', []),
        sql('SELECT COUNT(*)::int AS c FROM avisos', [])
      ]);
      const byRole = { administrador: 0, profesor: 0, estudiante: 0 };
      uCounts.forEach(r => { byRole[r.rol] = r.c; });
      return json(200, {
        rol,
        administradores: byRole.administrador,
        profesores: byRole.profesor,
        estudiantes: byRole.estudiante,
        grupos: gCount[0]?.c || 0,
        tareas: tCount[0]?.c || 0,
        entregas: eCount[0]?.c || 0,
        promedio: eCount[0]?.avg_nota !== null && eCount[0]?.avg_nota !== undefined ? Number(eCount[0].avg_nota) : null,
        recursos: rCount[0]?.c || 0,
        avisos: aCount[0]?.c || 0
      });
    }

    if (rol === 'profesor') {
      const [gCount, tCount, pendCount, rCount] = await Promise.all([
        sql('SELECT COUNT(*)::int AS c FROM grupos WHERE profesor_id = $1', [uid]),
        sql('SELECT COUNT(*)::int AS c FROM tareas WHERE profesor_id = $1', [uid]),
        sql(
          `SELECT COUNT(*)::int AS c FROM entregas e
           JOIN tareas t ON t.id = e.tarea_id
           WHERE t.profesor_id = $1 AND e.estado = 'enviada'`,
          [uid]
        ),
        sql('SELECT COUNT(*)::int AS c FROM recursos_multimedia WHERE autor_id = $1', [uid])
      ]);
      return json(200, {
        rol,
        grupos: gCount[0]?.c || 0,
        tareas: tCount[0]?.c || 0,
        porCalificar: pendCount[0]?.c || 0,
        recursos: rCount[0]?.c || 0
      });
    }

    const [tTotal, eMine, gMine, aCount] = await Promise.all([
      sql(
        `SELECT COUNT(*)::int AS c FROM tareas t
         WHERE t.grupo_id IS NULL OR t.grupo_id IN (SELECT grupo_id FROM matriculas WHERE estudiante_id = $1)`,
        [uid]
      ),
      sql(
        `SELECT COUNT(*)::int AS enviadas,
                COUNT(nota)::int AS calificadas,
                AVG(nota)::numeric(5,2) AS promedio
         FROM entregas WHERE estudiante_id = $1`,
        [uid]
      ),
      sql('SELECT COUNT(*)::int AS c FROM matriculas WHERE estudiante_id = $1', [uid]),
      sql("SELECT COUNT(*)::int AS c FROM avisos WHERE audiencia IN ('todos', 'estudiantes')", [])
    ]);

    return json(200, {
      rol,
      tareasAsignadas: tTotal[0]?.c || 0,
      enviadas: eMine[0]?.enviadas || 0,
      calificadas: eMine[0]?.calificadas || 0,
      promedio: eMine[0]?.promedio !== null && eMine[0]?.promedio !== undefined ? Number(eMine[0].promedio) : null,
      grupos: gMine[0]?.c || 0,
      avisos: aCount[0]?.c || 0
    });
  } catch (err) {
    return handleError(err);
  }
};
