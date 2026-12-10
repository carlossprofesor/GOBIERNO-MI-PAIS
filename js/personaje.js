/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Personajes ilustrados de «Gobierno mi país» (imágenes de Google Flow ya recortadas).
   pj = { sexo: 'hombre'|'mujer', edad: 18|40|70, piel: 'clara'|'morena'|'negra', estilo: 'clasico'|… }
   Cada personaje es una imagen con sus tres figuras (contento, normal, preocupado) en tres casillas iguales.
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
  const DATOS = window.PERSONAJES || { ancho: 360, alto: 600, caras: {} };
  const HAY = new Set(Object.keys(DATOS.caras));
  const EXPR = ['contento', 'normal', 'preocupado'];
  const W = DATOS.ancho, H = DATOS.alto;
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
  const src = p => `${RUTA}${id(p)}.webp`;
  const casilla = expr => Math.max(0, EXPR.indexOf(expr || 'normal'));
  const esc = s => String(s).replace(/"/g, '&quot;');
  // Figura entera: una ventana del tamaño de una casilla sobre la imagen de las tres figuras
  const figura = (p, expr, label, clase, perezosa) => `<span class="${clase}" role="img" aria-label="${esc(label || 'Tu personaje')}" style="aspect-ratio:${W}/${H}"><img src="${src(p)}" alt="" ${perezosa ? 'loading="lazy" ' : ''}decoding="async" draggable="false" style="width:300%;left:${-100 * casilla(expr)}%"></span>`;
  const img = (p, expr, label) => figura(p, expr, label, 'pj-img');
  const mini = p => figura(p, 'normal', '', 'pj-mini', true).replace(' role="img" aria-label=""', ' aria-hidden="true"');
  // Cara: el cuadrado de la cabeza guardado en personajes.js
  function cara(p, expr) {
    const n = casilla(expr), c = (DATOS.caras[id(p)] || [])[n] || [W * .2, 0, W * .6];
    const [x, y, l] = c, k = 100 / l;
    return `<span class="pj-cara" aria-hidden="true"><img src="${src(p)}" alt="" decoding="async" draggable="false" style="width:${3 * W * k}%;left:${-(n * W + x) * k}%;top:${-y * k}%"></span>`;
  }

  // Cara de un grupo de población (pensionistas, parados…), si ya tiene su imagen; si no, null
  function caraGrupo(gid, expr) {
    const g = (DATOS.grupos || {})[gid]; if (!g) return null;
    const n = casilla(expr), [x, y, l] = g.c[n] || [W * .2, 0, W * .6], k = 100 / l;
    return `<span class="pj-cara" aria-hidden="true"><img src="${RUTA}${g.f}.webp" alt="" decoding="async" draggable="false" style="width:${3 * W * k}%;left:${-(n * W + x) * k}%;top:${-y * k}%"></span>`;
  }

  // Personaje al azar entre los que existen (distinto del actual si se puede)
  function azar(actual) {
    const ids = [...HAY].filter(x => !actual || x !== id(actual));
    const [estilo, sexo, piel, edad] = ids[Math.floor(Math.random() * ids.length)].split('-');
    return { sexo, edad: +edad, piel, estilo };
  }
  // Para el PDF: la figura sobre transparente, en PNG (data URL)
  function aPng(p, expr, ancho, alto) {
    return new Promise(res => {
      const im = new Image();
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
        const n = casilla(expr), k = Math.min(ancho / W, alto / H), w = W * k, h = H * k;
        c.getContext('2d').drawImage(im, n * W, 0, W, H, (ancho - w) / 2, alto - h, w, h);
        res(c.toDataURL('image/png'));
      };
      im.onerror = () => res(null);
      im.src = src(p);
    });
  }
  // Precarga el personaje (las tres caras van en la misma imagen)
  function precarga(p) { new Image().src = src(p); }

  window.Personaje = { SEXOS, EDADES, PIELES, ESTILOS, ORDEN, DEF, id, existe, valido, arregla, azar, opciones, nombre, src, img, cara, caraGrupo, mini, aPng, precarga, total: HAY.size };
})();
