// js/public.js — Lógica de public.html (Acceso Libre: 4 semestres, 20 módulos, 80 temas)
(async function () {
  const { loadCarrera, esc, normText, statusBadge, registerSW } = window.CarreraUI;
  registerSW();

  let data;
  try {
    data = await loadCarrera(false);
  } catch (e) {
    document.getElementById('semesters-container').innerHTML = `<div class="alert alert-err">${esc(e.message)}</div>`;
    return;
  }

  document.title = `${data.carrera.nombre} — Acceso Libre | EduConnectRubén`;

  const allMods = data.semestres.flatMap(s => s.modulos);
  const compCount = allMods.filter(m => String(m.estado).toUpperCase() === 'COMPLETADO').length;
  const pct = Math.round((compCount / (allMods.length || 20)) * 100);
  const elComp = document.getElementById('stat-comp');
  const elPct = document.getElementById('stat-pct');
  const elBar = document.getElementById('progress-bar');
  if (elComp) elComp.textContent = `${compCount}/${allMods.length}`;
  if (elPct) elPct.textContent = `${pct}%`;
  if (elBar) elBar.style.width = `${pct}%`;

  let currentSem = 'all';
  let currentQuery = '';

  function render() {
    const q = normText(currentQuery.trim());
    const container = document.getElementById('semesters-container');
    let html = '';
    let shown = 0;

    data.semestres.forEach(sem => {
      if (currentSem !== 'all' && String(sem.numero) !== currentSem) return;
      const mods = sem.modulos.filter(m => {
        if (!q) return true;
        const hay = normText(`${m.numero} ${m.titulo} ${m.colorNombre} ${m.estado} ${(m.temas || []).join(' ')}`);
        return hay.includes(q);
      });
      if (!mods.length) return;
      shown += mods.length;

      const sComp = sem.modulos.filter(m => String(m.estado).toUpperCase() === 'COMPLETADO').length;
      html += `
        <section class="semester-block">
          <div class="semester-head">
            <div>
              <h3>${esc(sem.titulo)}</h3>
              <span class="badge badge-area" style="margin-top:.35rem">${sComp}/${sem.modulos.length} módulos v22 publicados</span>
            </div>
            <a href="${esc(sem.driveUrl)}" target="_blank" rel="noopener" class="btn btn-ghost btn-sm">📂 Abrir Semestre ${sem.numero} en Drive</a>
          </div>
          <div class="modules-grid">
            ${mods.map(m => `
              <article class="module-card" style="--mod-color:${esc(m.colorHex)};--mod-border:${esc(m.colorBorder)}">
                <div class="mod-top">
                  <span class="mod-num">MÓDULO ${m.numero} · ${esc(m.colorNombre.toUpperCase())}</span>
                  ${statusBadge(m.estado)}
                </div>
                <h4 class="mod-title">${esc(m.titulo)}</h4>
                <ul class="topic-list">
                  ${(m.temas || []).map(t => `<li>${esc(t)}</li>`).join('')}
                </ul>
                ${m.notas ? `<p class="mod-notes">${esc(m.notas)}</p>` : ''}
                <div class="mod-actions">
                  <a href="${esc(m.driveUrl)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">📘 Abrir en Drive</a>
                  <a href="tercer_grupo.html?modulo=${m.numero}" class="btn btn-ghost btn-sm">🎬 Multimedia</a>
                </div>
              </article>
            `).join('')}
          </div>
        </section>
      `;
    });

    container.innerHTML = shown
      ? html
      : `<div class="card empty-state">No se encontraron módulos ni temas que coincidan con «${esc(currentQuery)}».</div>`;
  }

  document.getElementById('search-input')?.addEventListener('input', (e) => {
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
