// Zoom und Vollbild für Zählerschrank und Verkabelung. Maße im Schrank bleiben gleich, nur die Anzeige wird größer.
const ZOOM = { min: .3, max: 4 };
const zoomLeiste = () => `<div class="zoomleiste" role="group" aria-label="Ansicht"><button data-act="zoom" data-z="-" aria-label="Kleiner">−</button><button data-act="zoom" data-z="1" id="zoomwert" title="Auf 100 % stellen">100 %</button><button data-act="zoom" data-z="+" aria-label="Größer">+</button><button data-act="zoom" data-z="p">Ganz zeigen</button><button data-act="vollbild">${U.voll ? 'Vollbild schließen' : 'Vollbild'}</button>${U.voll ? `<button class="nurhandy" data-act="vollListe" aria-pressed="${!!U.vollListe}">Liste</button>` : ''}</div>`;
const schrankSkala = () => { const s = el('schrank'); return s ? s.getBoundingClientRect().width / s.viewBox.baseVal.width || 1 : 1; };
function zoomDran() { const s = el('schrank'); if (!s || U.tab !== 'schrank') return; const v = s.viewBox.baseVal, z = U.zoom || 1; s.setAttribute('width', v.width * z); s.setAttribute('height', v.height * z); if (el('zoomwert')) el('zoomwert').textContent = Math.round(z * 100) + ' %'; }
// Punkt (cx, cy) am Bildschirm bleibt beim Zoomen stehen
function zoomAuf(z, cx, cy) {
  const s = el('schrank'), w = s?.closest('.schrankwrap'); if (!w) return; const b = s.getBoundingClientRect(), k = b.width / s.viewBox.baseVal.width, r = w.getBoundingClientRect(); cx ??= r.left + r.width / 2; cy ??= Math.min(innerHeight, r.bottom) / 2 + Math.max(0, r.top) / 2;
  const x = (cx - b.left) / k, y = (cy - b.top) / k; U.zoom = klemme(z, ZOOM.min, ZOOM.max); zoomDran(); const n = s.getBoundingClientRect(); w.scrollLeft += n.left + x * U.zoom - cx; const dy = n.top + y * U.zoom - cy; if (U.voll) w.scrollTop += dy; else window.scrollBy(0, dy);
}
const ZOOMAKT = {
  zoom: d => { const z = U.zoom || 1; if (d.z === '+' || d.z === '-') return zoomAuf(z * (d.z === '+' ? 1.25 : .8)); if (d.z === '1') return zoomAuf(1); const s = el('schrank'), w = s.closest('.schrankwrap'), v = s.viewBox.baseVal; zoomAuf(Math.min((w.clientWidth - 24) / v.width, ((U.voll ? w.clientHeight : innerHeight * .8) - 24) / v.height)); w.scrollLeft = w.scrollTop = 0; },
  vollbild: () => { U.voll = !U.voll; U.vollListe = false; document.documentElement.classList.toggle('vollan', U.voll); try { if (U.voll) document.documentElement.requestFullscreen?.()?.catch(() => { }); else if (document.fullscreenElement) document.exitFullscreen(); } catch { } zeichne(); },
  vollListe: () => { U.vollListe = !U.vollListe; zeichne(); }
};
// anderer Reiter: Vollbild ohne neues Zeichnen beenden
function vollAus() { if (!U.voll) return; U.voll = U.vollListe = false; document.documentElement.classList.remove('vollan'); if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); }
function vollZu() { if (U.voll) ZOOMAKT.vollbild(); }
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && U.voll) vollZu(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && U.voll && !INFOW.id) vollZu(); });
document.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey) || U.tab !== 'schrank' || !e.target.closest?.('.schrankwrap')) return; e.preventDefault(); zoomAuf((U.zoom || 1) * Math.exp(-e.deltaY * .008), e.clientX, e.clientY); }, { passive: false });
// Zwei Finger: zoomen und schieben
{ const fing = new Set(); addEventListener('pointerdown', e => fing.add(e.pointerId), true); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => fing.delete(e.pointerId), true);
  document.addEventListener('touchstart', e => {
    if (e.touches.length !== 2 || U.tab !== 'schrank' || !e.target.closest?.('.schrankwrap')) return; e.preventDefault();
    for (const id of [...fing]) dispatchEvent(new PointerEvent('pointercancel', { pointerId: id }));   // begonnenes Ziehen abbrechen
    const m = t => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2, Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)]; let a = m(e.touches); const ziele = [...e.touches].map(t => t.target);
    const geh = ev => { if (ev.touches.length < 2) return; ev.preventDefault(); const n = m(ev.touches), w = document.querySelector('.schrankwrap'); if (!w) return; w.scrollLeft -= n[0] - a[0]; if (U.voll) w.scrollTop -= n[1] - a[1]; else window.scrollBy(0, a[1] - n[1]); zoomAuf((U.zoom || 1) * n[2] / (a[2] || 1), n[0], n[1]); a = n; };
    const aus = () => { ziele.forEach(z => { z.removeEventListener('touchmove', geh); z.removeEventListener('touchend', aus); z.removeEventListener('touchcancel', aus); }); klickSperre = true; setTimeout(() => klickSperre = false, 80); };
    ziele.forEach(z => { z.addEventListener('touchmove', geh, { passive: false }); z.addEventListener('touchend', aus); z.addEventListener('touchcancel', aus); });
  }, { passive: false }); }
// Mit der Maus am leeren Hintergrund schieben
document.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse' || e.button || U.tab !== 'schrank' || !e.target.closest?.('.schrankwrap') || e.target.closest('[data-teil],[data-kl],[data-draht],[data-hebel]')) return; let x = e.clientX, y = e.clientY;
  ziehe(e, ev => { const w = document.querySelector('.schrankwrap'); if (!w) return; w.scrollLeft -= ev.clientX - x; if (U.voll) w.scrollTop -= ev.clientY - y; else window.scrollBy(0, y - ev.clientY); x = ev.clientX; y = ev.clientY; }, () => { });
});
