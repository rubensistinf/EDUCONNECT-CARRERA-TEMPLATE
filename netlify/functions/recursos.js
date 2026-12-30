const { getDb } = require('./_lib/db');
const { json, preflight, parseBody, getSubPath, requireAuth, isValidUrl, handleError } = require('./_lib/auth');

const VALID_TIPOS = ['video', 'audio', 'presentacion', 'pdf', 'notebooklm', 'cuestionario', 'otro'];

exports.handler = async (event) => {
  const pre = preflight(event);
  if (pre) return pre;

  const sub = getSubPath(event, 'recursos');
  const idMatch = sub.match(/^\/(\d+)$/);

  try {
    // Public GET for tercer_grupo.html (returns [] gracefully if DB not configured yet)
    if (event.httpMethod === 'GET' && !sub) {
      if (!process.env.DATABASE_URL) {
        return json(200, { recursos: [], source: 'static' });
      }
      const sql = getDb();
      const mod = event.queryStringParameters?.modulo ? Number(event.queryStringParameters.modulo) : null;
      const sem = event.queryStringParameters?.semestre ? Number(event.queryStringParameters.semestre) : null;
      try {
        let rows;
        if (mod) {
          rows = await sql('SELECT * FROM recursos_multimedia WHERE modulo_num = $1 ORDER BY created_at DESC', [mod]);
        } else if (sem) {
          rows = await sql('SELECT * FROM recursos_multimedia WHERE semestre = $1 ORDER BY modulo_num ASC, created_at DESC', [sem]);
        } else {
          rows = await sql('SELECT * FROM recursos_multimedia ORDER BY semestre ASC, modulo_num ASC, created_at DESC', []);
        }
        return json(200, { recursos: rows, source: 'neon' });
      } catch (e) {
        if (e?.code === '42P01') return json(200, { recursos: [], source: 'uninitialized' });
        throw e;
      }
    }

    if (event.httpMethod === 'POST' && !sub) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const body = parseBody(event);
      if (!body || !body.titulo || !body.url || !body.semestre || !body.modulo_num) {
        return json(400, { error: 'Completa título, URL, semestre (1-4) y módulo (1-20).' });
      }
      const tipo = VALID_TIPOS.includes(body.tipo) ? body.tipo : 'otro';
      const url = String(body.url).trim();
      if (!isValidUrl(url)) return json(400, { error: 'La URL debe empezar con https:// o http://' });
      const sem = Number(body.semestre);
      const mod = Number(body.modulo_num);
      if (sem < 1 || sem > 4 || mod < 1 || mod > 20) {
        return json(400, { error: 'Semestre (1-4) o módulo (1-20) fuera de rango.' });
      }
      const sql = getDb();
      const rows = await sql(
        `INSERT INTO recursos_multimedia (semestre, modulo_num, tipo, titulo, descripcion, url, duracion, autor_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [sem, mod, tipo, String(body.titulo).trim(), String(body.descripcion || '').trim(), url, String(body.duracion || '').trim(), auth.user.sub]
      );
      return json(201, { recurso: rows[0] });
    }

    if (event.httpMethod === 'DELETE' && idMatch) {
      const auth = requireAuth(event, ['administrador', 'profesor']);
      if (auth.error) return auth.error;
      const sql = getDb();
      const del = await sql('DELETE FROM recursos_multimedia WHERE id = $1 RETURNING id', [Number(idMatch[1])]);
      if (del.length === 0) return json(404, { error: 'Recurso no encontrado.' });
      return json(200, { ok: true });
    }

    return json(404, { error: 'Ruta de recursos no encontrada.' });
  } catch (err) {
    return handleError(err);
  }
};
