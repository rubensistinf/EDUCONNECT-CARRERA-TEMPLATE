-- =====================================================================
-- Academia Educativa «EduConnectRubén» — Esquema Neon Postgres (v1.0)
-- Se ejecuta automáticamente con POST /api/setup o manualmente en Neon SQL Editor
-- =====================================================================

CREATE TABLE IF NOT EXISTS users (
  id              SERIAL PRIMARY KEY,
  nombre          VARCHAR(100) NOT NULL,
  apellido        VARCHAR(100) NOT NULL DEFAULT '',
  email           VARCHAR(180) UNIQUE NOT NULL,
  password_hash   TEXT NOT NULL,
  rol             VARCHAR(20) NOT NULL CHECK (rol IN ('administrador', 'profesor', 'estudiante')),
  estado          VARCHAR(20) NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'inactivo')),
  nivel_asignado  VARCHAR(120) NOT NULL DEFAULT 'Semestre 1 — Básico',
  telefono        VARCHAR(40) DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS grupos (
  id              SERIAL PRIMARY KEY,
  nombre          VARCHAR(140) NOT NULL,
  semestre        SMALLINT NOT NULL CHECK (semestre BETWEEN 1 AND 4),
  turno           VARCHAR(40) DEFAULT 'Virtual / Flexible',
  profesor_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  descripcion     TEXT DEFAULT '',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS matriculas (
  id              SERIAL PRIMARY KEY,
  grupo_id        INTEGER NOT NULL REFERENCES grupos(id) ON DELETE CASCADE,
  estudiante_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (grupo_id, estudiante_id)
);

CREATE TABLE IF NOT EXISTS tareas (
  id              SERIAL PRIMARY KEY,
  titulo          VARCHAR(200) NOT NULL,
  descripcion     TEXT DEFAULT '',
  semestre        SMALLINT NOT NULL CHECK (semestre BETWEEN 1 AND 4),
  modulo_num      SMALLINT NOT NULL CHECK (modulo_num BETWEEN 1 AND 20),
  grupo_id        INTEGER REFERENCES grupos(id) ON DELETE SET NULL,
  profesor_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  fecha_limite    DATE,
  enlace_recurso  TEXT DEFAULT '',
  puntaje_max     NUMERIC(5,2) NOT NULL DEFAULT 100,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entregas (
  id                SERIAL PRIMARY KEY,
  tarea_id          INTEGER NOT NULL REFERENCES tareas(id) ON DELETE CASCADE,
  estudiante_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  enlace_url        TEXT DEFAULT '',
  comentario        TEXT DEFAULT '',
  estado            VARCHAR(20) NOT NULL DEFAULT 'enviada' CHECK (estado IN ('enviada', 'revisada', 'corregir')),
  nota              NUMERIC(5,2),
  retroalimentacion TEXT DEFAULT '',
  submitted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  graded_at         TIMESTAMPTZ,
  UNIQUE (tarea_id, estudiante_id)
);

CREATE TABLE IF NOT EXISTS avisos (
  id              SERIAL PRIMARY KEY,
  titulo          VARCHAR(180) NOT NULL,
  mensaje         TEXT NOT NULL,
  prioridad       VARCHAR(20) NOT NULL DEFAULT 'normal' CHECK (prioridad IN ('normal', 'importante', 'urgente')),
  audiencia       VARCHAR(20) NOT NULL DEFAULT 'todos' CHECK (audiencia IN ('todos', 'estudiantes', 'profesores')),
  autor_id        INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recursos_multimedia (
  id              SERIAL PRIMARY KEY,
  semestre        SMALLINT NOT NULL CHECK (semestre BETWEEN 1 AND 4),
  modulo_num      SMALLINT NOT NULL CHECK (modulo_num BETWEEN 1 AND 20),
  tipo            VARCHAR(30) NOT NULL CHECK (tipo IN ('video', 'audio', 'presentacion', 'pdf', 'notebooklm', 'cuestionario', 'otro')),
  titulo          VARCHAR(200) NOT NULL,
  descripcion     TEXT DEFAULT '',
  url             TEXT NOT NULL,
  duracion        VARCHAR(40) DEFAULT '',
  autor_id        INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tareas_modulo ON tareas (semestre, modulo_num);
CREATE INDEX IF NOT EXISTS idx_entregas_tarea ON entregas (tarea_id);
CREATE INDEX IF NOT EXISTS idx_entregas_est ON entregas (estudiante_id);
CREATE INDEX IF NOT EXISTS idx_recursos_modulo ON recursos_multimedia (semestre, modulo_num);
