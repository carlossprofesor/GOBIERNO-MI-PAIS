/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Iconos propios (trazo de 24 px) y colores de cada gran partida */
(function () {
  'use strict';
  const D = {
    F10: 'M9 4.5a2 2 0 1 0 0 .01M8 22l1.5-7-2.5-3 1-5h3l3 4h3.5M16 11v11',
    F07: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
    F04: 'M3 20h18M5 20V10l5 3V10l5 3V6l4 2v12',
    F09: 'M2 9l10-5 10 5-10 5zM6 11.5V16c3.5 2.5 8.5 2.5 12 0v-4.5M22 9v6',
    F01: 'M3 21h18M5 21v-9M9.5 21v-9M14.5 21v-9M19 21v-9M2 10l10-6 10 6z',
    INT: 'M19 5L5 19M7.5 9a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3M16.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3',
    F03: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4',
    F08: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    F05: 'M5 20c10 0 15-6 15-16C10 4 5 9 5 20zM5 20l8-8',
    F02: 'M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6L12 16.2 6.6 19.3l1.3-6-4.6-4.1 6.1-.6z',
    F06: 'M3 11l9-7 9 7M5.5 9.5V20h13V9.5M10 20v-6h4v6',
    I01: 'M3 7h15a3 3 0 0 1 3 3v8a2 2 0 0 1-2 2H3zM3 7l12-4 2 4M16 13.5h2',
    I02: 'M3 4h2l2.4 11h11L21 7H6.2M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2M18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2',
    I03: 'M15 3a5 5 0 1 1-4.6 7L3 17.4V21h3.6v-2h2v-2h2l1.6-1.6',
    I04: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M16.5 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M2 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14 14.5c.8-.3 1.6-.5 2.5-.5 3 0 5.5 2.5 5.5 6',
    I05: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M15 8.5H11a2 2 0 0 0 0 4h2a2 2 0 0 1 0 4H9M12 6.5v2M12 16.5v2',
    lupa: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4',
    inicio: 'M3 11l9-7 9 7M5.5 9.5V20h13V9.5',
    resumen: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
    menu: 'M4 7h16M4 12h16M4 17h16',
    salir: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
    descargar: 'M12 4v11M7 10l5 5 5-5M5 20h14',
    cargar: 'M12 15V4M7 9l5-5 5 5M5 20h14',
    gastos: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
    ingresos: 'M4 7h16v13H4zM4 7l3-4h10l3 4M10 12h4',
    retos: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3',
    resultados: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    deshacer: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
    reiniciar: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
    luna: 'M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z',
    cerrar: 'M6 6l12 12M18 6L6 18',
    flecha: 'M9 6l6 6-6 6',
    atras: 'M15 6l-6 6 6 6',
    candado: 'M6 11h12v10H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 11v5M12 7.5v.5',
    pdf: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6',
    estrella: 'M12 3l2.6 5.6 6.1.6-4.6 4.1 1.3 6L12 16.2 6.6 19.3l1.3-6-4.6-4.1 6.1-.6z',
    sonido: 'M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6',
    personas: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M17 11a2.5 2.5 0 1 0 0-5M21 20c0-2.6-1.6-4.8-4-5.6',
    pension: 'M9 4.5a2 2 0 1 0 0 .01M8 22l1.5-7-2.5-3 1-5h3l3 4h3.5M16 11v11',
    balanza: 'M12 3v18M7 21h10M4 7h16M4 7l-3 7a3.5 3.5 0 0 0 6 0zM20 7l-3 7a3.5 3.5 0 0 0 6 0z',
    brujula: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M15.5 8.5l-2 5-5 2 2-5z',
    rayo: 'M13 2L4 14h7l-1 8 9-12h-7z',
    subida: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    bajada: 'M3 7l6 6 4-4 8 8M15 17h6v-6',
    corazon: 'M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z',
    check: 'M5 12l5 5 9-10',
    moneda: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v10M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .8-3 2s1.3 1.7 3 2 3 .8 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5',
    cupula: 'M3 21h18M5 21v-7M9 21v-7M15 21v-7M19 21v-7M4 14h16M6 14a6 6 0 0 1 12 0M12 5v3M12 5l3-1.5L12 2',
    dado: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
    ojo: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
    alerta: 'M12 3l10 18H2zM12 10v5M12 18v.5'
  };
  const RELLENO = { F07: 1, F02: 1, estrella: 1, rayo: 1, corazon: 1 };
  const COLOR = {
    F10: ['#F49B48', '#E07A28'], F07: ['#EF716B', '#D9534D'], F04: ['#3986F6', '#2466D0'], F09: ['#8B6CF2', '#6A4BD6'],
    F01: ['#5C7896', '#41607F'], INT: ['#C9963A', '#A6772A'], F03: ['#2C9FB3', '#1D7F91'], F08: ['#E86FA6', '#C9508A'],
    F05: ['#20B99A', '#17977E'], F02: ['#6B7F3A', '#55682B'], F06: ['#1FA7D6', '#1387B0'],
    I01: ['#3986F6', '#2466D0'], I02: ['#20B99A', '#17977E'], I03: ['#8B6CF2', '#6A4BD6'], I04: ['#F49B48', '#E07A28'], I05: ['#C9963A', '#A6772A']
  };
  function icono(nombre, tam, color) {
    const d = D[nombre] || D.info;
    const fill = RELLENO[nombre] ? 'currentColor' : 'none';
    return `<svg class="ico" width="${tam || 24}" height="${tam || 24}" viewBox="0 0 24 24" fill="${fill}" fill-opacity="${RELLENO[nombre] ? .95 : 0}" stroke="${color || 'currentColor'}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  }
  function raiz(id) { return (id || '').split('.')[0]; }
  function colores(id) { return COLOR[raiz(id)] || ['#5C7896', '#41607F']; }
  function ficha(id, tam) {
    const [a, b] = colores(id);
    tam = tam || 52;
    return `<span class="tile" style="--a:${a};--b:${b};width:${tam}px;height:${tam}px">${icono(raiz(id), Math.round(tam * 0.5), '#fff')}</span>`;
  }
  window.Iconos = { icono, ficha, colores, raiz };
})();
