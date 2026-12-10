/* Personajes ilustrados de «Gobierno mi país» (imágenes de Google Flow ya recortadas).
   pj = { sexo: 'hombre'|'mujer', edad: 18|40|70, piel: 'clara'|'morena'|'negra', estilo: 'clasico'|… }
   Solo se ofrecen los personajes que están en window.PERSONAJES (js/personajes.js). */
(function () {
  'use strict';
  const RUTA = 'assets/personajes/';
  const SEXOS = [['mujer', 'Mujer'], ['hombre', 'Hombre']];
  const EDADES = [[18, '18 años'], [40, '40 años'], [70, '70 años']];
  const PIELES = [['clara', 'Clara'], ['morena', 'Morena'], ['negra', 'Negra']];
  const ESTILOS = [['clasico', 'Clásico'], ['casual', 'Casual'], ['deportista', 'Deportista'], ['creativo', 'Creativo'], ['urbano', 'Urbano'], ['elegante', 'Elegante']];
  const ORDEN = ['sexo', 'edad', 'piel', 'estilo'];
  const VALORES = { sexo: SEXOS.map(x => x[0]), edad: EDADES.map(x => x[0]), piel: PIELES.map(x => x[0]), estilo: ESTILOS.map(x => x[0]) };
  const HAY = new Set(window.PERSONAJES || []);
  const DEF = { sexo: 'mujer', edad: 18, piel: 'morena', estilo: 'casual' };

  const id = p => `${p.estilo}-${p.sexo}-${p.piel}-${p.edad}`;
  const existe = p => HAY.has(id(p));
  const valido = p => !!p && ORDEN.every(k => VALORES[k].includes(p[k]));

  // Si la combinación no existe, cambia lo mínimo empezando por el final (estilo, luego piel, luego edad…)
  function arregla(p) {
    p = { ...DEF, ...(valido(p) ? p : {}) };
    if (existe(p)) return p;
    for (let n = ORDEN.length - 1; n >= 0; n--) {
      const fijos = ORDEN.slice(0, n), libres = ORDEN.slice(n);
      const prueba = (i, q) => {
        if (i === libres.length) return existe(q) ? q : null;
        const k = libres[i], vals = [q[k], ...VALORES[k].filter(v => v !== q[k])];
        for (const v of vals) { const r = prueba(i + 1, { ...q, [k]: v }); if (r) return r; }
        return null;
      };
      const r = prueba(0, { ...p });
      if (r && fijos.every(k => r[k] === p[k])) return r;
    }
    return { ...DEF };
  }
  // ¿Hay algún personaje con estos valores en los pasos anteriores y este valor?
  function hayOpcion(p, k, v) {
    const fijos = ORDEN.slice(0, ORDEN.indexOf(k));
    for (const x of HAY) {
      const [estilo, sexo, piel, edad] = x.split('-');
      const q = { estilo, sexo, piel, edad: +edad };
      if (q[k] === v && fijos.every(f => q[f] === p[f])) return true;
    }
    return false;
  }
  const opciones = (p, k) => ({ sexo: SEXOS, edad: EDADES, piel: PIELES, estilo: ESTILOS }[k]).filter(([v]) => hayOpcion(p, k, v));

  const nombre = p => `${(ESTILOS.find(e => e[0] === p.estilo) || ['', ''])[1]}, ${p.sexo}, piel ${p.piel}, ${p.edad} años`;
  const src = (p, expr) => `${RUTA}${id(p)}-${expr || 'normal'}.webp`;
  const srcCara = (p, expr) => `${RUTA}${id(p)}-cara-${expr || 'normal'}.webp`;
  const srcMini = p => `${RUTA}${id(p)}-mini.webp`;
  const esc = s => String(s).replace(/"/g, '&quot;');
  const img = (p, expr, label) => `<img class="pj-img" src="${src(p, expr)}" alt="${esc(label || 'Tu personaje')}" decoding="async" draggable="false">`;
  const cara = (p, expr) => `<img class="pj-cara" src="${srcCara(p, expr)}" alt="" decoding="async" draggable="false">`;
  const mini = p => `<img class="pj-mini" src="${srcMini(p)}" alt="" loading="lazy" decoding="async" draggable="false">`;

  // Para el PDF: la figura sobre transparente, en PNG (data URL)
  function aPng(p, expr, ancho, alto) {
    return new Promise(res => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
        const k = Math.min(ancho / im.width, alto / im.height), w = im.width * k, h = im.height * k;
        c.getContext('2d').drawImage(im, (ancho - w) / 2, alto - h, w, h);
        res(c.toDataURL('image/png'));
      };
      im.onerror = () => res(null);
      im.src = src(p, expr);
    });
  }
  // Precarga las tres caras del personaje para que el cambio de expresión sea instantáneo
  function precarga(p) { ['contento', 'normal', 'preocupado'].forEach(e => { new Image().src = src(p, e); new Image().src = srcCara(p, e); }); }

  window.Personaje = { SEXOS, EDADES, PIELES, ESTILOS, ORDEN, DEF, id, existe, valido, arregla, opciones, nombre, src, img, cara, mini, aPng, precarga, total: HAY.size };
})();
