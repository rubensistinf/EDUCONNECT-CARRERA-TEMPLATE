// js/multimedia.js — Lógica de tercer_grupo.html (Explicación Multimedia + recursos en vivo de Neon)
(async function () {
  const { loadCarrera, esc, normText, statusBadge, registerSW } = window.CarreraUI;
  registerSW();

  let data;
  try {
    data = await loadCarrera(false);
  } catch (e) {
    document.getElementById('media-container').innerHTML = `<div class="alert alert-err">${esc(e.message)}</div>`;
    return;
  }

  document.title = `${data.carrera.nombre} — Explicación Multimedia | EduConnectRubén`;

  const tipoMeta = {
    video: { emoji: '🎥', label: 'Video' },
    audio: { emoji: '🎧', label: 'Audio' },
    presentacion: { emoji: '📊', label: 'Presentación' },
    pdf: { emoji: '📄', label: 'PDF / Guía' },
    notebooklm: { emoji: '🤖', label: 'NotebookLM' },
    cuestionario: { emoji: '📝', label: 'Cuestionario' },
    otro: { emoji: '🔗', label: 'Recurso' }
  };

  let dbRecursos = [];
  let sourceLabel = document.getElementById('db-source-badge');
  try {
    const res = await fetch('/api/recursos');
    if (res.ok) {
      const payload = await res.json();
      dbRecursos = Array.isArray(payload.recursos) ? payload.recursos : [];
      if (sourceLabel) {
        sourceLabel.textContent = payload.source === 'neon'
          ? `● Neon en vivo (${dbRecursos.length} recursos)`
          : '● Modo catálogo (Drive + NotebookLM)';
      }
    } else if (sourceLabel) {
      sourceLabel.textContent = '● Modo catálogo (Drive + NotebookLM)';
    }
  } catch {
    if (sourceLabel) sourceLabel.textContent = '● Modo catálogo (Drive + NotebookLM)';
  }

  const params = new URLSearchParams(location.search);
  let currentSem = 'all';
  let currentQuery = params.get('modulo') ? `Módulo ${params.get('modulo')}` : '';
  const searchInput = document.getElementById('media-search');
  if (searchInput && currentQuery) searchInput.value = currentQuery;

  function render() {
    const q = normText(currentQuery.trim());
    const container = document.getElementById('media-container');
    let html = '';
    let shown = 0;

    data.semestres.forEach(sem => {
      if (currentSem !== 'all' && String(sem.numero) !== currentSem) return;
      const mods = sem.modulos.filter(m => {
        if (!q) return true;
        const extras = dbRecursos.filter(r => Number(r.modulo_num) === Number(m.numero));
        const hay = normText(`modulo ${m.numero} ${m.titulo} ${m.colorNombre} ${(m.temas || []).join(' ')} ${extras.map(x => x.titulo).join(' ')}`);
        return hay.includes(q);
      });
      if (!mods.length) return;
      shown += mods.length;

      html += `
        <section class="semester-block">
          <div class="semester-head">
            <h3>${esc(sem.titulo)}</h3>
            <span class="badge badge-gold">Guías + Audio/Video + NotebookLM</span>
          </div>
          <div class="modules-grid">
            ${mods.map(m => {
              const extras = dbRecursos.filter(r => Number(r.modulo_num) === Number(m.numero));
              return `
                <article class="module-card" style="--mod-color:${esc(m.colorHex)};--mod-border:${esc(m.colorBorder)}">
                  <div class="mod-top">
                    <span class="mod-num">MÓDULO ${m.numero} · ${esc(m.colorNombre.toUpperCase())}</span>
                    ${statusBadge(m.estado)}
                  </div>
                  <h4 class="mod-title">${esc(m.titulo)}</h4>
                  <p class="mod-notes">4 temas listos para explicar con audio de 20–30 min, diapositivas, video overview y guion de 30 min con color <strong>${esc(m.colorNombre)}</strong> (${esc(m.colorHex)}).</p>
                  <div class="media-extra-list">
                    <a href="${esc(m.driveUrl)}" target="_blank" rel="noopener" class="media-item-link">
                      <span>📂 Carpeta del Módulo (PDF · DOCX · Media)</span><span>↗</span>
                    </a>
                    <a href="${esc(data.academia.promptsAppUrl)}" target="_blank" rel="noopener" class="media-item-link">
                      <span>🤖 Prompts NotebookLM (${esc(m.colorNombre)})</span><span>↗</span>
                    </a>
                    ${extras.map(r => {
                      const tm = tipoMeta[r.tipo] || tipoMeta.otro;
                      return `
                        <a href="${esc(r.url)}" target="_blank" rel="noopener" class="media-item-link">
                          <span>${tm.emoji} ${esc(r.titulo)} ${r.duracion ? `(${esc(r.duracion)})` : ''}</span><span>↗</span>
                        </a>
                      `;
                    }).join('')}
                  </div>
                </article>
              `;
            }).join('')}
          </div>
        </section>
      `;
    });

    container.innerHTML = shown
      ? html
      : `<div class="card empty-state">No hay módulos multimedia que coincidan con «${esc(currentQuery)}».</div>`;
  }

  searchInput?.addEventListener('input', (e) => {
    currentQuery = e.target.value;
    render();
  });

  document.querySelectorAll('[data-sem-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-sem-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentSem = btn.dataset.semFilter;
      render();
    });
  });

  render();
})();
