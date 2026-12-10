/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Avatar por capas de «Gobierno mi país». Todo dibujado en SVG, sin imágenes externas.
   cfg = {estilo: 0-11, piel: 0-5, pelo: 0-5 o -1 (color del estilo), cabeza: 'nada'|'gorra'|'sombrero'|'hiyab', gafas: true|false}
   expr = 'contento' | 'normal' | 'preocupado' */
(function () {
  'use strict';
  const PIEL = [
    ['#F8DCCB', '#E9BFA6'], ['#EFC09E', '#DDA27E'], ['#DCA27B', '#C4855D'],
    ['#BA7B55', '#9E6240'], ['#8E5A3B', '#744529'], ['#5C3A27', '#472b1b']
  ];
  const PELO = ['#1E1714', '#4A2E1F', '#8A5632', '#C99A4E', '#B8452F', '#20B99A', '#B4BAC4'];
  const NAVY = '#14263D';

  // Cada estilo: peinado, ropa, color de pelo por defecto y detalles
  const ESTILOS = [
    { id: 'clasico1', nombre: 'Clásico', pelo: 'raya', ropa: 'americana', c1: '#203D59', c2: '#F4F6F9', acento: '#F2C45B', pc: '#2E2119' },
    { id: 'clasico2', nombre: 'Elegante', pelo: 'melena', ropa: 'americana2', c1: '#EF716B', c2: '#FFFFFF', acento: '#14263D', pc: '#5A3522' },
    { id: 'alter1', nombre: 'Alternativo', pelo: 'tupe', ropa: 'cuero', c1: '#1E2430', c2: '#3A4254', acento: '#C9CED8', pc: '#20B99A', piercing: 'oreja' },
    { id: 'alter2', nombre: 'Rockero', pelo: 'larga', ropa: 'sudadera', c1: '#2A2D3E', c2: '#3B3F55', acento: '#EF716B', pc: '#241A16', mechon: '#EF716B', piercing: 'nariz' },
    { id: 'casual1', nombre: 'Casual', pelo: 'despeinado', ropa: 'camiseta', c1: '#F49B48', c2: '#E07F2A', acento: '#FFFFFF', pc: '#8A5632' },
    { id: 'casual2', nombre: 'Tranquilo', pelo: 'coleta', ropa: 'jersey', c1: '#20B99A', c2: '#17977E', acento: '#FFFFFF', pc: '#2D211C' },
    { id: 'urbano1', nombre: 'Urbano', pelo: 'rizos', ropa: 'bomber', c1: '#3986F6', c2: '#2A6CD0', acento: '#F49B48', pc: '#1E1714' },
    { id: 'urbano2', nombre: 'Moderno', pelo: 'monos', ropa: 'bomber', c1: '#F2C45B', c2: '#D9A93A', acento: '#14263D', pc: '#4A2E1F' },
    { id: 'depor1', nombre: 'Deportista', pelo: 'rapado', ropa: 'chandal', c1: '#3986F6', c2: '#FFFFFF', acento: '#FFFFFF', pc: '#241A15' },
    { id: 'depor2', nombre: 'Atleta', pelo: 'coletaalta', ropa: 'chandal', c1: '#EF716B', c2: '#FFFFFF', acento: '#FFFFFF', pc: '#B07A3A' },
    { id: 'gamer1', nombre: 'Gamer', pelo: 'esponjoso', ropa: 'sudadera', c1: '#203D59', c2: '#2C5175', acento: '#20B99A', pc: '#5A3A28', cascos: true },
    { id: 'gamer2', nombre: 'Estudioso', pelo: 'lisa', ropa: 'rebeca', c1: '#F2C45B', c2: '#FFFFFF', acento: '#203D59', pc: '#1B1716', cascos: true }
  ];

  const PELO_ATRAS = {
    melena: 'M50 98 C46 56 72 34 100 34 C128 34 154 56 150 98 L153 142 C142 150 128 146 123 136 L77 136 C72 146 58 150 47 142 Z',
    larga: 'M48 96 C45 52 72 32 100 32 C128 32 155 52 152 96 L158 178 C142 186 128 180 124 170 L76 170 C72 180 58 186 42 178 Z',
    coleta: 'M126 50 C152 46 170 70 164 110 C161 128 154 142 148 150 C150 124 146 92 128 74 Z',
    coletaalta: 'M92 30 C104 14 132 16 140 34 C148 54 142 92 132 120 C132 86 122 56 104 44 Z',
    monos: 'M66 54 m-17 0 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0 M134 54 m-17 0 a17 17 0 1 0 34 0 a17 17 0 1 0 -34 0',
    lisa: 'M50 92 C49 50 74 33 100 33 C126 33 151 50 150 92 L154 182 L46 182 Z'
  };
  const PELO_DELANTE = {
    raya: 'M55 98 C51 58 74 39 104 40 C131 41 150 60 146 96 C143 84 136 74 126 68 C112 62 92 63 78 70 C68 76 60 86 55 98 Z',
    melena: 'M55 96 C54 56 79 41 100 41 C123 41 147 57 145 96 C138 78 124 66 106 64 C96 72 78 82 55 96 Z',
    tupe: 'M60 84 C58 50 84 30 110 33 C136 36 148 52 143 78 C136 66 122 60 106 61 C88 62 72 70 60 84 Z',
    larga: 'M55 98 C51 56 77 37 104 38 C131 40 151 60 146 98 C140 78 124 62 104 60 C96 76 78 88 55 98 Z',
    despeinado: 'M55 94 C49 64 63 44 84 40 L90 29 L99 39 L110 27 L117 40 C137 42 153 62 146 94 C139 78 127 70 113 70 L105 61 L96 72 C80 70 63 79 55 94 Z',
    coleta: 'M56 94 C54 58 78 40 102 40 C126 40 148 58 145 94 C138 72 121 60 101 59 C81 60 64 72 56 94 Z',
    rizos: '',
    monos: 'M56 94 C54 62 78 45 100 45 C124 45 146 62 144 94 C134 74 118 66 100 66 C82 66 66 74 56 94 Z',
    rapado: 'M57 86 C59 55 79 45 100 45 C122 45 141 55 143 86 C131 73 116 69 100 69 C84 69 69 73 57 86 Z',
    coletaalta: 'M56 92 C55 58 78 42 101 42 C126 42 147 58 145 92 C137 72 121 62 101 62 C81 62 64 72 56 92 Z',
    esponjoso: 'M53 98 C42 72 52 47 74 40 C82 27 104 24 115 33 C134 28 154 45 151 70 C159 83 153 98 147 98 C141 79 125 67 104 69 C83 67 65 77 53 98 Z',
    lisa: 'M54 90 C55 55 77 40 100 40 C123 40 145 55 146 90 L143 88 L57 88 Z'
  };

  function rizos(color) {
    const pts = [[58, 84, 12], [62, 68, 13], [72, 55, 13], [86, 47, 13], [101, 44, 13], [116, 47, 13], [129, 55, 13], [139, 68, 13], [143, 84, 12], [80, 60, 10], [96, 57, 10], [112, 59, 10], [124, 66, 9]];
    return pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`).join('') +
      pts.slice(0, 9).map(([x, y, r]) => `<circle cx="${x - 3}" cy="${y - 4}" r="${r * 0.35}" fill="#ffffff" opacity=".12"/>`).join('');
  }

  function ropa(e) {
    const cuerpo = 'M28 222 C30 186 56 166 100 164 C144 166 170 186 172 222 Z';
    let s = `<path d="${cuerpo}" fill="${e.c1}"/>`;
    s += `<path d="M28 222 C30 196 42 180 60 172 C52 188 50 204 52 222 Z" fill="#000" opacity=".12"/>`;
    switch (e.ropa) {
      case 'americana':
        s += `<path d="M84 165 L100 200 L116 165 Z" fill="${e.c2}"/><path d="M96 170 L100 176 L104 170 L102 206 L100 212 L98 206 Z" fill="${e.acento}"/>` +
          `<path d="M80 166 L100 210 L76 196 L70 174 Z M120 166 L100 210 L124 196 L130 174 Z" fill="#0f1d2e" opacity=".55"/>`;
        break;
      case 'americana2':
        s += `<path d="M86 165 C90 180 110 180 114 165 Z" fill="${e.c2}"/><path d="M82 166 L100 212 L74 196 L70 174 Z M118 166 L100 212 L126 196 L130 174 Z" fill="#000" opacity=".16"/><circle cx="100" cy="182" r="3" fill="${e.acento}"/>`;
        break;
      case 'cuero':
        s += `<path d="M100 166 L100 222" stroke="${e.acento}" stroke-width="3"/><path d="M84 166 L100 190 L74 200 L68 176 Z M116 166 L100 190 L126 200 L132 176 Z" fill="${e.c2}"/>` +
          `<path d="M60 188 L72 186" stroke="${e.acento}" stroke-width="2.5" stroke-linecap="round"/>`;
        break;
      case 'sudadera':
        s += `<path d="M70 170 C78 190 122 190 130 170 C122 178 78 178 70 170 Z" fill="${e.c2}"/><path d="M92 186 L90 206 M108 186 L110 206" stroke="${e.acento}" stroke-width="3" stroke-linecap="round"/>` +
          `<path d="M76 206 L124 206 L120 222 L80 222 Z" fill="#000" opacity=".12"/>`;
        break;
      case 'camiseta':
        s += `<path d="M84 165 C88 176 112 176 116 165 Z" fill="${e.c2}"/>`;
        break;
      case 'jersey':
        s += `<path d="M80 166 C86 182 114 182 120 166 C112 172 88 172 80 166 Z" fill="${e.c2}"/><path d="M44 206 L156 206" stroke="${e.c2}" stroke-width="4" opacity=".6"/>`;
        break;
      case 'bomber':
        s += `<path d="M82 166 C88 176 112 176 118 166" stroke="${e.acento}" stroke-width="6" fill="none"/><path d="M100 174 L100 222" stroke="#000" stroke-opacity=".25" stroke-width="2"/>` +
          `<rect x="64" y="196" width="18" height="6" rx="2" fill="${e.acento}" opacity=".9"/>`;
        break;
      case 'chandal':
        s += `<path d="M86 165 L100 178 L114 165" stroke="${e.c2}" stroke-width="4" fill="none"/><path d="M100 178 L100 222" stroke="${e.c2}" stroke-width="2.5"/>` +
          `<path d="M48 186 C56 176 66 172 74 170" stroke="${e.c2}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M152 186 C144 176 134 172 126 170" stroke="${e.c2}" stroke-width="5" fill="none" stroke-linecap="round"/>`;
        break;
      case 'rebeca':
        s += `<path d="M84 165 L100 222 L116 165 Z" fill="${e.c2}"/><circle cx="96" cy="190" r="2.6" fill="${e.acento}"/><circle cx="98" cy="204" r="2.6" fill="${e.acento}"/>`;
        break;
    }
    return s;
  }

  function avatarSVG(cfg, expr, op) {
    cfg = cfg || {};
    op = op || {};
    const e = ESTILOS[cfg.estilo || 0] || ESTILOS[0];
    const [piel, pielS] = PIEL[cfg.piel == null ? 1 : cfg.piel] || PIEL[1];
    const pc = cfg.pelo >= 0 && cfg.pelo != null ? PELO[cfg.pelo] : e.pc;
    const cabeza = cfg.cabeza || 'nada';
    const hiyab = cabeza === 'hiyab';
    expr = expr || 'normal';
    const id = 'av' + Math.random().toString(36).slice(2, 7);
    let s = `<svg class="avatar ${op.anim === false ? '' : 'vivo'} expr-${expr}" viewBox="0 0 200 222" role="img" aria-label="${op.label || 'Avatar'}">`;
    s += `<defs><radialGradient id="${id}f" cx="45%" cy="35%" r="70%"><stop offset="0" stop-color="${piel}"/><stop offset="1" stop-color="${pielS}"/></radialGradient></defs>`;
    if (op.fondo) s += `<circle cx="100" cy="111" r="104" fill="${op.fondo}"/>`;
    s += `<g class="av-cuerpo">`;
    // Pelo de atrás
    if (!hiyab && PELO_ATRAS[e.pelo]) s += `<path d="${PELO_ATRAS[e.pelo]}" fill="${pc}"/>`;
    if (hiyab) s += `<path d="M40 112 C36 58 68 26 100 26 C132 26 164 58 160 112 C160 150 168 184 180 222 L20 222 C32 184 40 150 40 112 Z" fill="${e.c1 === '#F4F6F9' ? '#203D59' : shade(e.c1, -0.08)}"/>`;
    // Cuello y ropa
    s += `<path d="M84 132 L84 166 C90 174 110 174 116 166 L116 132 Z" fill="${pielS}"/>`;
    s += ropa(e);
    if (e.cascos && cabeza !== 'hiyab') s += `<path d="M62 172 C62 150 138 150 138 172" stroke="#14263D" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="52" y="160" width="18" height="24" rx="8" fill="#14263D"/><rect x="130" y="160" width="18" height="24" rx="8" fill="#14263D"/><rect x="56" y="165" width="10" height="14" rx="4" fill="${e.acento}"/><rect x="134" y="165" width="10" height="14" rx="4" fill="${e.acento}"/>`;
    s += `</g><g class="av-cabeza">`;
    // Orejas y cara
    if (!hiyab) s += `<ellipse cx="56" cy="102" rx="8" ry="11" fill="${pielS}"/><ellipse cx="144" cy="102" rx="8" ry="11" fill="${pielS}"/>`;
    s += `<ellipse cx="100" cy="98" rx="44" ry="50" fill="url(#${id}f)"/>`;
    if (e.piercing === 'oreja' && !hiyab) s += `<circle cx="55" cy="114" r="3.4" fill="none" stroke="#F2C45B" stroke-width="2"/>`;
    // Mejillas
    s += `<circle cx="76" cy="116" r="7" fill="#EF716B" opacity=".22"/><circle cx="124" cy="116" r="7" fill="#EF716B" opacity=".22"/>`;
    // Cejas
    const cejas = {
      contento: 'M72 84 Q82 77 92 82 M108 82 Q118 77 128 84',
      normal: 'M72 85 Q82 81 92 84 M108 84 Q118 81 128 85',
      preocupado: 'M72 83 Q82 85 91 79 M109 79 Q118 85 128 83'
    };
    s += `<path d="${cejas[expr] || cejas.normal}" stroke="${hiyab ? '#2b1d17' : shade(pc, -0.15)}" stroke-width="3.6" fill="none" stroke-linecap="round"/>`;
    // Ojos (parpadean)
    s += `<g class="av-ojos"><ellipse cx="82" cy="100" rx="5.2" ry="6.4" fill="${NAVY}"/><ellipse cx="118" cy="100" rx="5.2" ry="6.4" fill="${NAVY}"/><circle cx="84" cy="97.6" r="1.8" fill="#fff"/><circle cx="120" cy="97.6" r="1.8" fill="#fff"/></g>`;
    if (expr === 'contento') s += `<path d="M75 108 Q82 104 89 108 M111 108 Q118 104 125 108" stroke="${pielS}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    // Nariz
    s += `<path d="M100 104 Q95 113 101 114" stroke="${pielS}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    if (e.piercing === 'nariz') s += `<circle cx="96.5" cy="112.5" r="1.8" fill="#F2C45B"/>`;
    // Boca
    const bocas = {
      contento: `<path d="M85 121 Q100 137 115 121 Q100 128 85 121 Z" fill="#7A2633"/><path d="M89 123 Q100 127 111 123 L110 125 Q100 129 90 125 Z" fill="#fff"/>`,
      normal: `<path d="M90 124 Q100 129 110 124" stroke="#7A2633" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
      preocupado: `<path d="M89 128 Q100 120 111 128" stroke="#7A2633" stroke-width="3.2" fill="none" stroke-linecap="round"/><path d="M138 78 q4 6 0 9 q-4 -3 0 -9 Z" fill="#7cc7ff" opacity=".9"/>`
    };
    s += bocas[expr] || bocas.normal;
    // Pelo de delante
    if (!hiyab) {
      if (e.pelo === 'rizos') s += rizos(pc);
      else if (PELO_DELANTE[e.pelo]) s += `<path d="${PELO_DELANTE[e.pelo]}" fill="${pc}"/>`;
      if (e.pelo === 'rapado') s += `<path d="${PELO_DELANTE.rapado}" fill="#000" opacity=".15"/>`;
      if (e.mechon && cfg.pelo == null) s += `<path d="M98 39 C92 52 80 66 64 80 C80 72 96 62 108 52 Z" fill="${e.mechon}"/>`;
      if (e.pelo !== 'rizos' && PELO_DELANTE[e.pelo]) s += `<path d="M78 52 C88 46 100 44 112 46" stroke="#fff" stroke-opacity=".16" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
    // Cabeza: gorra, sombrero o hiyab
    if (cabeza === 'gorra') {
      s += `<path d="M52 84 C52 48 76 34 100 34 C126 34 150 50 149 84 Z" fill="${e.acento === '#FFFFFF' ? '#14263D' : e.c1}"/>` +
        `<path d="M100 80 C124 78 152 80 172 88 C166 96 134 94 104 90 Z" fill="${shade(e.acento === '#FFFFFF' ? '#14263D' : e.c1, -0.2)}"/>` +
        `<circle cx="100" cy="36" r="4" fill="${shade(e.c1, -0.25)}"/><path d="M70 58 C84 50 116 50 130 58" stroke="#fff" stroke-opacity=".25" stroke-width="3" fill="none"/>`;
    } else if (cabeza === 'sombrero') {
      s += `<ellipse cx="100" cy="66" rx="66" ry="13" fill="#203D59"/><path d="M64 66 C64 36 80 24 100 24 C120 24 136 36 136 66 Z" fill="#203D59"/>` +
        `<path d="M64 58 L136 58 L136 66 L64 66 Z" fill="#F49B48"/><path d="M82 32 C92 28 108 28 118 32" stroke="#fff" stroke-opacity=".2" stroke-width="3" fill="none"/>`;
    } else if (hiyab) {
      const c = e.c1 === '#F4F6F9' ? '#203D59' : e.c1;
      s += `<path fill-rule="evenodd" d="M44 104 C42 56 70 30 100 30 C130 30 158 56 156 104 C156 132 148 156 132 170 L68 170 C52 156 44 132 44 104 Z M100 56 C78 56 62 74 62 100 C62 126 78 144 100 144 C122 144 138 126 138 100 C138 74 122 56 100 56 Z" fill="${c}"/>` +
        `<path d="M64 76 C74 60 88 54 100 54" stroke="#fff" stroke-opacity=".22" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    }
    // Gafas
    if (cfg.gafas) {
      s += `<g fill="#ffffff" fill-opacity=".18" stroke="${NAVY}" stroke-width="3.2"><rect x="68" y="89" width="28" height="22" rx="9"/><rect x="104" y="89" width="28" height="22" rx="9"/></g><path d="M96 98 Q100 95 104 98" stroke="${NAVY}" stroke-width="3" fill="none"/>`;
    }
    s += `</g></svg>`;
    return s;
  }

  function shade(hex, p) {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = p < 0 ? 0 : 255, a = Math.abs(p);
    r = Math.round((t - r) * a + r); g = Math.round((t - g) * a + g); b = Math.round((t - b) * a + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  window.Avatar = { svg: avatarSVG, ESTILOS, PIEL, PELO };
})();
