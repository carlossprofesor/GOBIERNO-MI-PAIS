/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Medallas y estrellas originales, dibujadas en SVG */
(function () {
  'use strict';
  let n = 0;
  function rosetonPts(cx, cy, r1, r2, puntas) {
    const p = [];
    for (let i = 0; i < puntas * 2; i++) {
      const a = Math.PI * i / puntas - Math.PI / 2, r = i % 2 ? r2 : r1;
      p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return p.join(' ');
  }
  // m = {icono, a, b}  (colores del disco)
  function medalla(m, ok) {
    const id = 'md' + (++n);
    const ico = Iconos.icono(m.icono, 30, '#fff').replace('<svg ', '<svg x="33" y="31" ');
    return `<svg viewBox="0 0 96 112" aria-hidden="true">
<defs>
 <linearGradient id="${id}o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A8"/><stop offset=".5" stop-color="#F2C45B"/><stop offset="1" stop-color="#C38A26"/></linearGradient>
 <linearGradient id="${id}d" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m.a}"/><stop offset="1" stop-color="${m.b}"/></linearGradient>
</defs>
<path d="M30 62 L18 106 L32 99 L40 110 L50 70Z" fill="${m.b}"/><path d="M30 62 L18 106 L32 99 L33 93Z" fill="#000" opacity=".15"/>
<path d="M66 62 L78 106 L64 99 L56 110 L46 70Z" fill="${m.a}"/>
<polygon points="${rosetonPts(48, 46, 42, 37, 18)}" fill="url(#${id}o)"/>
<circle cx="48" cy="46" r="33" fill="#B07A1E" opacity=".55"/>
<circle cx="48" cy="46" r="30" fill="url(#${id}d)"/>
<circle cx="48" cy="46" r="30" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>
<path d="M24 36 A26 26 0 0 1 62 22" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none" stroke-linecap="round"/>
${ico}
${ok ? '' : `<g transform="translate(60 58)"><circle r="12" fill="#14263D"/><g transform="translate(-7 -7)">${Iconos.icono('candado', 14, '#fff')}</g></g>`}
</svg>`;
  }
  function estrella(llena) {
    const id = 'st' + (++n);
    return `<svg class="estrella ${llena ? '' : 'apagada'}" viewBox="0 0 64 64" aria-hidden="true">
<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9A8"/><stop offset=".55" stop-color="#F2C45B"/><stop offset="1" stop-color="#D9952B"/></linearGradient></defs>
<path d="M32 4l8.3 17.6 19.2 2.3-14.2 13.2 3.8 19-17.1-9.6-17.1 9.6 3.8-19L4.5 23.9l19.2-2.3z" fill="url(#${id})" stroke="#B87A1C" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M20 22l8-1.5 4-8" stroke="#fff" stroke-opacity=".55" stroke-width="3" fill="none" stroke-linecap="round"/>
</svg>`;
  }
  window.Medallas = { medalla, estrella };
})();
