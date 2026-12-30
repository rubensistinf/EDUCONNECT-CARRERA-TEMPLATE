# App de Carrera — Academia Educativa «EduConnectRubén» (Netlify + Neon Postgres)

Plantilla maestra reutilizable para las **16 carreras técnicas gratuitas** de **EduConnectRubén** (Estándar Oficial v22.2).

- **Cero sueño:** al usar **Netlify (estático + Functions Node.js)** + **Neon Postgres**, la app responde al instante sin el reposo de 30–50 s de Render Free.
- **Seguridad real:** contraseñas con **`bcryptjs`**, sesiones **`JWT`**, consultas SQL parametrizadas y **cero claves fijas** en el código.
- **Todo personalizado con 1 solo archivo:** `data/carrera.json` (nombre oficial, código, área, colores, 4 semestres, 20 módulos, 80 temas y enlaces reales de Google Drive / Malla PDF).

## Páginas incluidas
| Página | Uso |
|---|---|
| `index.html` | Portada de la carrera con los **3 accesos oficiales** y botón `← Volver al Portal` |
| `public.html` | **Acceso Libre** (4 semestres, 20 módulos, 80 temas, búsqueda y enlaces a Drive) |
| `tercer_grupo.html` | **Explicación Multimedia** (Drive + NotebookLM + recursos en vivo de Neon) |
| `login.html` | **Solo Estudiantes / Docentes / Admin** (auth real con Neon Postgres) |
| `admin/dashboard.html` | Usuarios, grupos, matrículas, multimedia, avisos y cambio de clave |
| `profesor/dashboard.html` | Tareas, calificación de entregas (0–100), multimedia y avisos |
| `student/dashboard.html` | Tareas asignadas, entregas por enlace, notas, promedio y avisos |

## Despliegue paso a paso en **Neon + Netlify** (5 minutos por carrera)

### Paso 1 — Crear la base de datos en **Neon** (gratis)
1. Ingresa a [neon.tech](https://neon.tech) y crea un proyecto nuevo para esta carrera (ej. `educonnect-sis`).
2. Copia la cadena **`DATABASE_URL`** (empieza con `postgresql://...`).
3. *(Opcional)* Puedes pegar `db/schema.sql` en **SQL Editor** de Neon, **o** dejar que el botón **«Inicializar Base de Datos Neon»** de `login.html` lo haga automáticamente.

### Paso 2 — Subir esta app a **GitHub** (o usar el repo molde)
- **Opción A (si cada carrera tiene su propia cuenta de GitHub/Netlify):** descomprime el ZIP de Drive, crea un repositorio nuevo en esa cuenta y sube todos los archivos.
- **Opción B (desde el repo molde maestro):** conecta `rubensistinf/EDUCONNECT-CARRERA-TEMPLATE` o despliega con **Netlify CLI** (`npm install && npx netlify deploy --prod`).

### Paso 3 — Publicar en **Netlify** (gratis)
1. En Netlify pulsa **Add new site → Import from GitHub** y elige el repositorio.
   - **Build command:** *(dejar vacío o `npm run build`)*
   - **Publish directory:** `.`
   - **Functions directory:** `netlify/functions` (ya viene definido en `netlify.toml`).
2. Ve a **Site configuration → Environment variables** y agrega:
   - `DATABASE_URL` = tu cadena de Neon (`postgresql://...?sslmode=require`)
   - `JWT_SECRET` = una frase aleatoria larga (mín. 32 caracteres)
   - `CARRERA_CODE` = el código de esta carrera (ej. `SIS`, `MUS`, `IA`, `ENF`…)
   - `ADMIN_NAME` = nombre del administrador
   - `ADMIN_EMAIL` = correo del primer administrador
   - `ADMIN_PASSWORD` = contraseña segura (mín. 8 caracteres)
   - `SETUP_SECRET` = *(opcional)* clave extra para proteger la inicialización única
3. Haz **Trigger deploy** en Netlify para que lea las variables de entorno.

### Paso 4 — Activar el sistema (1 sola vez)
1. Abre `https://tu-carrera.netlify.app/login.html`.
2. Pulsa **«⚙️ Inicializar Base de Datos Neon»** (crea las tablas + tu usuario administrador usando `ADMIN_EMAIL` y `ADMIN_PASSWORD`).
3. Inicia sesión y crea profesores, grupos y estudiantes.

### Paso 5 — Conectar con el Portal Central
Copia la URL publicada de Netlify (ej. `https://sis-educonnect.netlify.app`) y pégala en `"appUrl"` dentro de `data/catalogo.json` del repositorio `EDUCONNECTRUBEN-PORTAL`.
