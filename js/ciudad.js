/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Ciudad isométrica dibujada con código (se usa hasta tener las ilustraciones de Google Flow
   y como decorado ligero). Devuelve un SVG. */
(function () {
  'use strict';
  const C = Math.cos(Math.PI / 6), S = Math.sin(Math.PI / 6), U = 22;
  const iso = (x, y, z) => [(x - y) * C * U, (x + y) * S * U - z * U];
  const pt = (a) => a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  function rnd(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }

  function caja(x, y, w, d, h, col, op) {
    op = op || {};
    const top = [iso(x, y, h), iso(x + w, y, h), iso(x + w, y + d, h), iso(x, y + d, h)];
    const fy = [iso(x, y + d, 0), iso(x + w, y + d, 0), iso(x + w, y + d, h), iso(x, y + d, h)];
    const fx = [iso(x + w, y, 0), iso(x + w, y + d, 0), iso(x + w, y + d, h), iso(x + w, y, h)];
    let s = `<polygon points="${pt(fy)}" fill="${col[1]}"/><polygon points="${pt(fx)}" fill="${col[2]}"/><polygon points="${pt(top)}" fill="${col[0]}"/>`;
    if (op.ventanas) {
      const filas = Math.floor(h / 0.9), luz = op.luz || '#F2C45B';
      for (let f = 0; f < filas; f++) {
        const z0 = 0.45 + f * 0.9;
        if (z0 + 0.45 > h - 0.2) break;
        for (let i = 0; i < Math.floor(w / 0.6); i++) {
          const x0 = x + 0.18 + i * 0.6;
          if (x0 + 0.3 > x + w - 0.1) break;
          const q = [iso(x0, y + d, z0), iso(x0 + 0.3, y + d, z0), iso(x0 + 0.3, y + d, z0 + 0.42), iso(x0, y + d, z0 + 0.42)];
          s += `<polygon points="${pt(q)}" fill="${(op.r() < 0.28) ? luz : col[3]}"/>`;
        }
        for (let i = 0; i < Math.floor(d / 0.6); i++) {
          const y0 = y + 0.18 + i * 0.6;
          if (y0 + 0.3 > y + d - 0.1) break;
          const q = [iso(x + w, y0, z0), iso(x + w, y0 + 0.3, z0), iso(x + w, y0 + 0.3, z0 + 0.42), iso(x + w, y0, z0 + 0.42)];
          s += `<polygon points="${pt(q)}" fill="${(op.r() < 0.2) ? luz : col[3]}" opacity=".85"/>`;
        }
      }
    }
    return s;
  }
  function arbol(x, y, r, col) {
    const [bx, by] = iso(x, y, 0), [tx, ty] = iso(x, y, 0.9);
    return `<ellipse cx="${bx}" cy="${by}" rx="${r * 13}" ry="${r * 6.5}" fill="#000" opacity=".12"/>` +
      `<rect x="${bx - 1.6}" y="${ty}" width="3.2" height="${by - ty}" fill="#6b4b33"/>` +
      `<circle cx="${tx}" cy="${ty - r * 6}" r="${r * 10}" fill="${col[0]}"/><circle cx="${tx - r * 3}" cy="${ty - r * 9}" r="${r * 5}" fill="${col[1]}" opacity=".7"/>`;
  }
  const P = {
    torre: ['#7FB2FF', '#3986F6', '#2A62C0', '#BBD6FF'],
    piso1: ['#FFC48C', '#F49B48', '#C9762C', '#FFE2C4'],
    piso2: ['#FF9C96', '#EF716B', '#C4514C', '#FFD3D0'],
    piso3: ['#8EE3CF', '#20B99A', '#16907A', '#D7F7EF'],
    piso4: ['#F7DC97', '#F2C45B', '#C79B33', '#FFF3D2'],
    gris: ['#E9EEF4', '#C6D1DE', '#A4B3C5', '#EEF3F9'],
    blanco: ['#FFFFFF', '#E3E9F0', '#C7D2DE', '#9FD9CB'],
    palacio: ['#FFF6E3', '#EADCC0', '#CDBB98', '#FFFFFF'],
    suelo: ['#E8EEF5', '#D3DCE7', '#BFCAD8']
  };

  function ciudadSVG(op) {
    op = op || {};
    const r = rnd(op.semilla || 7);
    const N = 12;
    const items = [];
    // Bloques: [x, y, w, d, h, paleta, ventanas]
    const ocup = {};
    function pon(x, y, w, d, h, pal, ven) {
      for (let i = x; i < x + w; i++) for (let j = y; j < y + d; j++) ocup[i + ',' + j] = 1;
      items.push({ k: x + y + (w + d) / 2, s: caja(x + 0.08, y + 0.08, w - 0.16, d - 0.16, h, P[pal], ven ? { ventanas: 1, r } : null) });
    }
    // Palacio del Gobierno en el centro con cúpula
    const px = 5, py = 5;
    for (let i = px; i < px + 3; i++) for (let j = py; j < py + 3; j++) ocup[i + ',' + j] = 1;
    // Plaza delante del palacio
    for (let i = px; i < px + 5; i++) for (let j = py + 3; j < py + 5; j++) ocup[i + ',' + j] = 1;
    for (let i = px + 3; i < px + 5; i++) for (let j = py; j < py + 3; j++) ocup[i + ',' + j] = 1;
    [[px + 3.5, py + 3.5], [px + 0.5, py + 4.3], [px + 4.3, py + 0.5]].forEach(([a, b]) => items.push({ k: a + b, s: arbol(a, b, 1, ['#20B99A', '#8EE3CF']) }));
    let pal = caja(px + 0.1, py + 0.1, 2.8, 2.8, 0.35, P.gris) + caja(px + 0.35, py + 0.35, 2.3, 2.3, 1.5, P.palacio);
    for (let i = 0; i < 5; i++) pal += caja(px + 0.5 + i * 0.48, py + 2.55, 0.16, 0.16, 1.45, ['#FFFFFF', '#F2EBDD', '#D8CCB3']);
    pal += caja(px + 0.35, py + 2.45, 2.3, 0.35, 0.2, P.palacio).replace(/points/g, 'points');
    const [dx, dy] = iso(px + 1.5, py + 1.5, 1.5);
    pal += `<ellipse cx="${dx}" cy="${dy}" rx="32" ry="12" fill="#CDBB98"/><path d="M${dx - 30} ${dy} A30 32 0 0 1 ${dx + 30} ${dy} Z" fill="#3986F6"/>` +
      `<path d="M${dx - 14} ${dy - 14} A20 22 0 0 1 ${dx + 4} ${dy - 22}" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none"/>` +
      `<rect x="${dx - 1.5}" y="${dy - 48}" width="3" height="18" fill="#203D59"/><circle cx="${dx}" cy="${dy - 50}" r="4" fill="#F2C45B"/>`;
    items.push({ k: px + py + 3, s: pal });
    // Hospital (blanco con franja turquesa) y colegio (tejado naranja)
    pon(2, 4, 2, 2, 2.6, 'blanco', true);
    const [hx, hy] = iso(3, 6, 2.0);
    items.push({ k: 9.2, s: `<rect x="${hx - 7}" y="${hy - 13}" width="14" height="14" rx="3" fill="#20B99A"/><path d="M${hx} ${hy - 10}v8M${hx - 4} ${hy - 6}h8" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>` });
    pon(8, 2, 2, 1, 1.3, 'piso1', true);
    // Torres de oficinas al fondo
    [[1, 0, 1, 1, 5.5], [2, 0, 1, 1, 4.2], [0, 1, 1, 1, 6.4], [3, 1, 1, 1, 3.6], [9, 0, 1, 1, 4.8], [10, 1, 1, 1, 3.9], [0, 3, 1, 1, 4.4]].forEach(b => pon(...b, 'torre', true));
    // Viviendas de colores
    const pals = ['piso1', 'piso2', 'piso3', 'piso4'];
    for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) {
      if (ocup[x + ',' + y]) continue;
      if (x === 4 || y === 4 && x > 4 || x === 8 && y > 2) continue; // calles
      const v = r();
      if (v < 0.42) pon(x, y, 1, 1, 0.8 + Math.floor(r() * 4) * 0.7, pals[Math.floor(r() * 4)], true);
      else if (v < 0.7) items.push({ k: x + y + 0.5, s: arbol(x + 0.5, y + 0.5, 0.8 + r() * 0.4, ['#20B99A', '#8EE3CF']) });
    }
    items.sort((a, b) => a.k - b.k);
    // Suelo
    const suelo = `<polygon points="${pt([iso(-0.6, -0.6, 0), iso(N + 0.6, -0.6, 0), iso(N + 0.6, N + 0.6, 0), iso(-0.6, N + 0.6, 0)])}" fill="${P.suelo[0]}"/>` +
      `<polygon points="${pt([iso(-0.6, N + 0.6, 0), iso(N + 0.6, N + 0.6, 0), iso(N + 0.6, N + 0.6, -0.6), iso(-0.6, N + 0.6, -0.6)])}" fill="${P.suelo[1]}"/>` +
      `<polygon points="${pt([iso(N + 0.6, -0.6, 0), iso(N + 0.6, N + 0.6, 0), iso(N + 0.6, N + 0.6, -0.6), iso(N + 0.6, -0.6, -0.6)])}" fill="${P.suelo[2]}"/>` +
      `<polygon points="${pt([iso(4, -0.6, 0), iso(4.9, -0.6, 0), iso(4.9, N + 0.6, 0), iso(4, N + 0.6, 0)])}" fill="#C9D4E2"/>` +
      `<polygon points="${pt([iso(4.9, 4, 0), iso(N + 0.6, 4, 0), iso(N + 0.6, 4.9, 0), iso(4.9, 4.9, 0)])}" fill="#C9D4E2"/>` +
      `<polygon points="${pt([iso(4.9, 4.9, 0), iso(10.1, 4.9, 0), iso(10.1, 10.1, 0), iso(4.9, 10.1, 0)])}" fill="#F6E7C8"/>`;
    const minX = iso(-0.6, N + 0.6, 0)[0] - 20, maxX = iso(N + 0.6, -0.6, 0)[0] + 20;
    const minY = iso(0, 0, 8)[1] - 20, maxY = iso(N + 0.6, N + 0.6, -0.6)[1] + 10;
    const vb = `${minX.toFixed(0)} ${minY.toFixed(0)} ${(maxX - minX).toFixed(0)} ${(maxY - minY).toFixed(0)}`;
    return `<svg class="ciudad" viewBox="${vb}" preserveAspectRatio="${op.ajuste || 'xMidYMax slice'}" aria-hidden="true">${suelo}${items.map(i => i.s).join('')}</svg>`;
  }
  window.Ciudad = { svg: ciudadSVG };
})();
