// js/carrera-ui.js — Carga data/carrera.json, aplica el tema del Área y helpers compartidos
(function (window) {
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normText(s) {
    return String(s ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function toast(msg, type = 'ok') {
    let wrap = document.querySelector('.toast-container');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-container';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.remove(); }, 3800);
  }

  function applyTheme(area) {
    if (!area) return;
    const r = document.documentElement.style;
    if (area.color) r.setProperty('--area-color', area.color);
    if (area.dark) r.setProperty('--area-dark', area.dark);
    if (area.glow) r.setProperty('--area-glow', area.glow);
    if (area.soft) r.setProperty('--area-soft', area.soft);
    if (area.border) r.setProperty('--area-border', area.border);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && area.color) meta.setAttribute('content', area.color);
  }

  let cached = null;
  async function loadCarrera(fromSubdir = false) {
    if (cached) return cached;
    const path = fromSubdir ? '../data/carrera.json' : './data/carrera.json';
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error('No se pudo cargar data/carrera.json');
    cached = await res.json();
    applyTheme(cached.carrera?.area);
    // Fill common branded slots
    document.querySelectorAll('[data-carrera-nombre]').forEach(el => el.textContent = cached.carrera.nombre);
    document.querySelectorAll('[data-carrera-codigo]').forEach(el => el.textContent = cached.carrera.codigo);
    document.querySelectorAll('[data-carrera-numero]').forEach(el => el.textContent = cached.carrera.numero);
    document.querySelectorAll('[data-carrera-emoji]').forEach(el => el.textContent = cached.carrera.emoji);
    document.querySelectorAll('[data-area-label]').forEach(el => el.textContent = `${cached.carrera.area.emoji} ${cached.carrera.area.titulo} · ${cached.carrera.area.nombre}`);
    document.querySelectorAll('[data-portal-link]').forEach(el => { el.href = cached.academia.portalUrl; });
    document.querySelectorAll('[data-prompts-link]').forEach(el => { el.href = cached.academia.promptsAppUrl; });
    document.querySelectorAll('[data-drive-link]').forEach(el => { el.href = cached.carrera.driveUrl; });
    document.querySelectorAll('[data-malla-link]').forEach(el => { el.href = cached.carrera.mallaPdf || cached.carrera.driveUrl; });
    return cached;
  }

  function statusBadge(estado) {
    const e = String(estado || '').toUpperCase();
    if (e === 'COMPLETADO') return '<span class="badge badge-ok">✓ Publicado v22</span>';
    if (e.includes('MUESTRA')) return '<span class="badge badge-gold">★ Muestra v22</span>';
    return '<span class="badge">En preparación</span>';
  }

  function fmtDate(val) {
    if (!val) return '—';
    try { return new Date(val).toLocaleDateString('es-BO', { day: '2-digit', month: 'short', year: 'numeric' }); }
    catch { return String(val).slice(0, 10); }
  }

  function registerSW() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  window.CarreraUI = { esc, normText, toast, applyTheme, loadCarrera, statusBadge, fmtDate, registerSW };
})(window);
