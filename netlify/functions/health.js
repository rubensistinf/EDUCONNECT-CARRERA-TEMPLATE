const { getDb } = require('./_lib/db');
const { json, preflight } = require('./_lib/auth');

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;

  const carreraCode = process.env.CARRERA_CODE || 'NO_CONFIG';
  const dbConfigured = Boolean(process.env.DATABASE_URL);
  const jwtConfigured = Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16);
  const setupEnvReady = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD);

  if (!dbConfigured) {
    return json(200, {
      ok: false,
      carreraCode,
      dbConfigured: false,
      jwtConfigured,
      dbConnected: false,
      initialized: false,
      adminExists: false,
      setupEnvReady,
      message: 'Falta configurar DATABASE_URL en las variables de entorno de Netlify.'
    });
  }

  try {
    const sql = getDb();
    await sql('SELECT 1 AS ok', []);
    let initialized = false;
    let adminExists = false;
    try {
      const rows = await sql("SELECT COUNT(*)::int AS c FROM users WHERE rol = 'administrador'", []);
      initialized = true;
      adminExists = (rows[0]?.c || 0) > 0;
    } catch (e) {
      if (e?.code !== '42P01') throw e;
    }

    return json(200, {
      ok: true,
      carreraCode,
      dbConfigured: true,
      jwtConfigured,
      dbConnected: true,
      initialized,
      adminExists,
      setupEnvReady,
      message: initialized && adminExists
        ? 'Base de datos Neon conectada y lista.'
        : 'Base de datos Neon conectada. Falta ejecutar la inicialización inicial.'
    });
  } catch (err) {
    return json(503, {
      ok: false,
      carreraCode,
      dbConfigured: true,
      jwtConfigured,
      dbConnected: false,
      initialized: false,
      adminExists: false,
      setupEnvReady,
      message: 'No se pudo conectar a Neon Postgres. Revisa DATABASE_URL.'
    });
  }
};
