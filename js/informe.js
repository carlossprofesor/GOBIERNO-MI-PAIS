/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Informe en PDF de «Gobierno mi país». Recibe los datos ya preparados y dibuja un A4.
   Usa jsPDF (js/vendor/jspdf.umd.min.js), que se carga solo al pedir el informe. */
(function () {
  'use strict';
  const C = { noche: [20, 38, 61], petroleo: [32, 61, 89], electrico: [57, 134, 246], turquesa: [20, 149, 124], naranja: [217, 121, 42],
    coral: [212, 82, 76], dorado: [242, 196, 91], gris: [132, 148, 168], linea: [226, 232, 240], fondo: [244, 246, 249], tinta: [20, 38, 61], tinta2: [76, 96, 122] };
  // Helvetica de jsPDF solo tiene los caracteres de Europa occidental: se cambian los demás
  const limpio = s => String(s ?? '').replace(/−/g, '-').replace(/≈/g, 'aprox.').replace(/[★☆]/g, '*').replace(/[«»]/g, '"').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/[^\x20-\x7E -ÿ€\n]/g, '');

  function cargarLib() {
    if (window.jspdf) return Promise.resolve(window.jspdf);
    return new Promise((ok, mal) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/jspdf.umd.min.js';
      s.onload = () => ok(window.jspdf); s.onerror = () => mal(new Error('No se pudo cargar el generador de PDF'));
      document.head.appendChild(s);
    });
  }

  // SVG -> PNG (data URL) para poner el avatar en el PDF
  function svgAPng(svg, w, h) {
    return new Promise(ok => {
      const img = new Image();
      if (!/xmlns=/.test(svg)) svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url); ok(c.toDataURL('image/png'));
      };
      img.onerror = () => { URL.revokeObjectURL(url); ok(null); };
      img.src = url;
    });
  }

  async function generar(x) {
    const { jsPDF } = await cargarLib();
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, M = 16, AN = W - 2 * M;
    let y = 0, pag = 1;
    const color = (c, f) => (f ? doc.setFillColor(...c) : doc.setTextColor(...c));
    const texto = (t, xx, yy, o) => doc.text(limpio(t), xx, yy, o);
    const pie = () => {
      doc.setFontSize(7.5); color(C.gris);
      texto(`Gobierno mi país · Simulación educativa con datos oficiales. El apoyo ciudadano es una estimación, no una encuesta.`, M, 289);
      texto(`Página ${pag}`, W - M, 289, { align: 'right' });
      texto('© 2026 Carlos Sánchez Criado · Uso educativo, prohibido el uso comercial (CC BY-NC-SA 4.0)', M, 292.5);
    };
    const salto = (alto) => { if (y + alto > 280) { pie(); doc.addPage(); pag++; y = 18; } };
    const titulo = (t) => {
      salto(16); y += 4;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(13); color(C.noche); texto(t, M, y);
      doc.setDrawColor(...C.dorado); doc.setLineWidth(0.8); doc.line(M, y + 2, M + 18, y + 2);
      y += 8;
    };
    const parrafo = (t, tam, col) => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(tam || 10); color(col || C.tinta2);
      const lineas = doc.splitTextToSize(limpio(t), AN);
      for (const l of lineas) { salto(5.5); doc.text(l, M, y); y += (tam || 10) * 0.48; }
      y += 2;
    };
    // tabla: cols = [{t, w, a}] ; filas = arrays de texto ; col = colores por celda opcionales
    const tabla = (cols, filas, opc) => {
      opc = opc || {};
      const alto = 7;
      salto(alto * 2);
      color(C.fondo, true); doc.rect(M, y - 5, AN, alto, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); color(C.tinta2);
      let xx = M + 2;
      cols.forEach(c => { texto(c.t, c.a === 'right' ? xx + c.w - 4 : xx, y, { align: c.a || 'left' }); xx += c.w; });
      y += alto;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9);
      filas.forEach((f, i) => {
        const lineas = f.map((v, j) => doc.splitTextToSize(limpio(v), cols[j].w - 4));
        const h = Math.max(...lineas.map(l => l.length)) * 4 + 3;
        salto(h);
        if (i % 2) { color([250, 251, 253], true); doc.rect(M, y - 4.5, AN, h, 'F'); }
        xx = M + 2;
        lineas.forEach((l, j) => {
          const c = opc.color && opc.color(i, j);
          color(c || C.tinta);
          if (j === 0) doc.setFont('helvetica', 'bold'); else doc.setFont('helvetica', 'normal');
          doc.text(l, cols[j].a === 'right' ? xx + cols[j].w - 4 : xx, y, { align: cols[j].a || 'left' });
          xx += cols[j].w;
        });
        y += h;
      });
      y += 3;
    };

    // ---- Cabecera ----
    color(C.noche, true); doc.rect(0, 0, W, 58, 'F');
    color(C.petroleo, true); doc.rect(0, 50, W, 8, 'F');
    if (x.avatar) { color([232, 239, 248], true); doc.roundedRect(M, 10, 36, 40, 4, 4, 'F'); doc.addImage(x.avatar, 'PNG', M + 1, 11, 34, 38); }
    const tx = x.avatar ? M + 44 : M;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); color(C.dorado); texto('GOBIERNO MI PAÍS · PROPUESTA DE PRESUPUESTO', tx, 17);
    doc.setFontSize(20); color([255, 255, 255]); texto(x.nick, tx, 27);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); color([201, 214, 230]);
    const nombres = doc.splitTextToSize(limpio(x.nombres.length ? x.nombres.join(', ') : 'Sin nombre'), W - tx - M);
    doc.text(nombres.slice(0, 2), tx, 34);
    texto(`${x.fecha} · Datos oficiales · ${x.modo}`, tx, 46);
    doc.setFontSize(8.5); color([255, 255, 255]);
    texto(x.dificultad, M, 55.5);
    y = 70;

    // ---- Resultado ----
    titulo('Resultado');
    tabla([{ t: '', w: 58 }, { t: 'Presupuesto real', w: 42, a: 'right' }, { t: 'Mi propuesta', w: 42, a: 'right' }, { t: 'Diferencia', w: 36, a: 'right' }],
      x.resumen.map(r => [r.nombre, r.antes, r.ahora, r.dif]),
      { color: (i, j) => j === 3 ? (x.resumen[i].bien == null ? C.tinta2 : x.resumen[i].bien ? C.turquesa : C.coral) : null });
    if (x.reto) parrafo(`Reto: ${x.reto.nombre}. Estrellas conseguidas: ${x.reto.estrellas} de 3.`, 10, C.noche);
    if (x.medallas.length) parrafo(`Medallas: ${x.medallas.join(', ')}.`, 10, C.noche);

    // ---- Cambios ----
    titulo('Cambios en los gastos e ingresos');
    if (x.cambios.length) tabla([{ t: 'Partida', w: 74 }, { t: 'Real', w: 30, a: 'right' }, { t: 'Cambio', w: 22, a: 'right' }, { t: 'Propuesta', w: 26, a: 'right' }, { t: 'Diferencia', w: 26, a: 'right' }],
      x.cambios.map(r => [r.nombre, r.antes, r.cambio, r.ahora, r.dif]));
    else parrafo('No se ha cambiado ninguna partida.');
    if (x.impuestos.length) {
      titulo('Cambios en los impuestos');
      tabla([{ t: 'Impuesto o tramo', w: 84 }, { t: 'Tipo real', w: 30, a: 'right' }, { t: 'Tipo nuevo', w: 30, a: 'right' }, { t: 'Recaudación', w: 34, a: 'right' }],
        x.impuestos.map(r => [r.nombre, r.antes, r.ahora, r.dif]));
    }
    if (x.pensiones.length) {
      titulo('Pensiones');
      tabla([{ t: 'Tipo de pensión', w: 60 }, { t: 'Pensiones', w: 28, a: 'right' }, { t: 'Media al mes', w: 30, a: 'right' }, { t: 'Cambio al mes', w: 30, a: 'right' }, { t: 'Gasto al año', w: 30, a: 'right' }],
        x.pensiones.map(r => [r.nombre, r.num, r.media, r.cambio, r.gasto]));
    }

    // ---- Economía (modo avanzado) ----
    if (x.eco) {
      titulo('Efectos en la economía (estimación simplificada)');
      tabla([{ t: 'Primer año', w: 70 }, { t: 'Efecto', w: 108, a: 'right' }],
        [['PIB', x.eco.pib + ' (según los estudios, de ' + x.eco.rango + ')'], ['Empleo', x.eco.empleos + ' empleos'], ['Precios (IPC)', x.eco.ipc]]);
    }
    if (x.evento) {
      titulo('Evento sorpresa');
      parrafo(`${x.evento.titular} (gravedad ${x.evento.gravedad}, ${x.evento.impacto}). Respuesta elegida: ${x.evento.respuesta}.`, 10, C.noche);
      parrafo(x.evento.real + ' Fuente: ' + x.evento.fuente, 9);
    }

    // ---- Grupos ----
    titulo('¿Quién gana y quién pierde?');
    tabla([{ t: 'Grupo', w: 74 }, { t: 'Personas', w: 34, a: 'right' }, { t: '€ por persona al año', w: 40, a: 'right' }, { t: 'Apoyo', w: 30, a: 'right' }],
      x.grupos.map(g => [g.nombre, g.personas, g.eur, g.apoyo]),
      { color: (i, j) => j === 2 ? (x.grupos[i].v > 0.5 ? C.turquesa : x.grupos[i].v < -0.5 ? C.coral : C.tinta2) : null });

    // ---- Justificación ----
    titulo('Justificación');
    parrafo(x.justificacion, 10.5, C.tinta);

    // ---- Fuentes ----
    titulo('Fuentes y fecha de los datos');
    parrafo(`Datos oficiales de ${x.anio}. Gasto por funciones de todas las administraciones públicas (IGAE), recaudación (Agencia Tributaria, IGAE), pensiones (Seguridad Social), población y PIB (INE). Cada partida tiene su fuente en la app.`, 9);
    if (x.fuentes.length) parrafo('Fuentes de las partidas cambiadas: ' + x.fuentes.join(' · '), 8.5);

    // ---- Anexo para el profesor (página aparte, sin nombres) ----
    const a = x.anexo;
    if (a) {
      pie(); doc.addPage(); pag++; y = 18;
      doc.setFont('helvetica', 'bold'); doc.setFontSize(15); color(C.noche); texto('Anexo para el profesor', M, y);
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9); color(C.tinta2);
      texto('Sin nombres. Datos para explicar los resultados de esta partida.', M, y + 6); y += 14;
      parrafo(`Fecha: ${a.fecha} · Modo: ${a.modo} · ${a.reto} · Evento: ${a.evento}`, 9, C.tinta);
      titulo('Código de la partida');
      doc.setFont('courier', 'normal'); doc.setFontSize(8.5); color(C.tinta);
      for (const l of doc.splitTextToSize(limpio(a.codigo), AN)) { salto(4.5); doc.text(l, M, y); y += 4; }
      y += 2;
      parrafo('Con este código se repite el cálculo exacto de la partida (herramientas/reproducir.py del juego).', 8);
      if (a.anios) {
        titulo('Año a año');
        tabla([{ t: 'Año', w: 16 }, { t: 'PIB', w: 22, a: 'right' }, { t: 'Empleos', w: 24, a: 'right' }, { t: 'Déficit', w: 20, a: 'right' }, { t: 'Deuda', w: 20, a: 'right' }, { t: 'Prima (pb)', w: 20, a: 'right' }, { t: 'Cicatriz', w: 28, a: 'right' }, { t: 'Oferta', w: 28, a: 'right' }], a.anios);
        parrafo('Es la proyección a 5 años: ya cuenta el crecimiento previsto del PIB, por eso el déficit de su primer año puede ser algo menor que el del presupuesto (el de la barra del juego). Prima en puntos básicos; cicatriz = PIB perdido para siempre; oferta = PIB extra por inversión, I+D y educación.', 8);
        titulo('Primer año: qué movió el PIB');
        if (a.efectos.length) tabla([{ t: 'Tipo de gasto o impuesto', w: 74 }, { t: 'Cambio', w: 34, a: 'right' }, { t: 'Multiplicador', w: 32, a: 'right' }, { t: 'PIB', w: 38, a: 'right' }], a.efectos);
        a.notas.forEach(n => parrafo(n, 8.5));
        if (a.impuestos.length) {
          titulo('Impuestos: cuánto se escapa');
          tabla([{ t: 'Impuesto', w: 66 }, { t: 'Sin escape', w: 28, a: 'right' }, { t: 'Año 1', w: 28, a: 'right' }, { t: 'Año 5', w: 28, a: 'right' }, { t: 'Se escapa', w: 28, a: 'right' }], a.impuestos);
        }
      }
      titulo('Apoyo por grupo');
      tabla([{ t: 'Grupo', w: 82 }, { t: 'Impuestos (% ingreso)', w: 34, a: 'right' }, { t: 'Gastos (% ingreso)', w: 34, a: 'right' }, { t: 'Satisfacción', w: 28, a: 'right' }], a.grupos);
      parrafo(a.apoyo, 8.5);
    }
    pie();
    return doc.output('arraybuffer');
  }

  window.Informe = { generar, svgAPng, limpio };
})();
