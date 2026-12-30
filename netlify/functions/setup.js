const { getDb, runSchema } = require('./_lib/db');
const { json, preflight, parseBody, getAuthUser, hashPassword, handleError } = require('./_lib/auth');

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Usa POST /api/setup.' });
  }

  try {
    const body = parseBody(event);
    if (body === null) return json(400, { error: 'JSON inválido.' });

    const requiredSecret = process.env.SETUP_SECRET || '';
    const sql = getDb();

    let adminExists = false;
    try {
      const check = await sql("SELECT COUNT(*)::int AS c FROM users WHERE rol = 'administrador'", []);
      adminExists = (check[0]?.c || 0) > 0;
    } catch (e) {
      if (e?.code !== '42P01') throw e;
    }

    if (adminExists) {
      const authUser = getAuthUser(event);
      if (!authUser || authUser.rol !== 'administrador') {
        return json(409, {
          error: 'El sistema ya fue inicializado y ya tiene un administrador activo.'
        });
      }
    } else if (requiredSecret && body.setupSecret !== requiredSecret) {
      return json(403, { error: 'Clave de inicialización (SETUP_SECRET) incorrecta.' });
    }

    await runSchema(sql);

    let createdAdmin = false;
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || '';
    const adminName = (process.env.ADMIN_NAME || 'Administrador EduConnect').trim();

    if (!adminExists) {
      if (!adminEmail || !adminPassword || adminPassword.length < 8) {
        return json(400, {
          error: 'Tablas creadas, pero faltan ADMIN_EMAIL y ADMIN_PASSWORD (mín. 8 caracteres) en Netlify para crear el primer administrador.'
        });
      }
      const exists = await sql('SELECT id FROM users WHERE email = $1', [adminEmail]);
      if (exists.length === 0) {
        const hash = await hashPassword(adminPassword);
        await sql(
          `INSERT INTO users (nombre, apellido, email, password_hash, rol, estado, nivel_asignado)
           VALUES ($1, '', $2, $3, 'administrador', 'activo', 'Dirección Académica')`,
          [adminName, adminEmail, hash]
        );
        createdAdmin = true;
      }
    }

    return json(200, {
      ok: true,
      createdAdmin,
      message: createdAdmin
        ? `Base de datos inicializada correctamente. Admin creado para ${adminEmail}.`
        : 'Esquema de base de datos verificado correctamente.'
    });
  } catch (err) {
    return handleError(err);
  }
};
