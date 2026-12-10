/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Modo Economista (y Imprevistos) de «Gobierno mi país»: efectos estimados en el PIB, el empleo y los precios.
   Punto de partida: el modelo de los apuntes de 1.º de Bachillerato: C = C0 + c·Yd; Yd = Y − T + Tr; PIB = C + I + G + X − M;
   multiplicador k = 1 / (1 − c·(1 − t) + m). El juego lo afina: cada tipo de gasto y de impuesto tiene su propio
   multiplicador (P_KM_* y P_KT_*), calibrado con estudios del Banco de España, el FMI y otros (ver la pestaña Parámetros).
   Todos los parámetros salen de la pestaña Parámetros. Es una estimación simplificada. */
(function () {
  'use strict';

  // Multiplicador de cada tipo de gasto e impuesto: [parámetro de la hoja, valor si falta]
  const MULT = {
    consumo: ['P_KM_CONSUMO', .8], inversion: ['P_KM_INVERSION', .5], idi: ['P_KM_IDI', .6], educacion: ['P_KM_EDUCACION', .8],
    pensiones: ['P_KM_PENSIONES', .5], paro: ['P_KM_PARO', .8], empresas: ['P_KM_EMPRESAS', .6], defensa: ['P_KM_DEFENSA', .5], exterior: ['P_KM_EXTERIOR', .1], mixto: ['P_KM_MIXTO', .25],
    consumo_imp: ['P_KT_CONSUMO', .5], renta: ['P_KT_RENTA', .4], sociedades: ['P_KT_SOCIEDADES', .3], ricos: ['P_KT_RICOS', .15], otros_imp: ['P_KT_OTROS', .3]
  };
  // Tipo de cada partida de gasto (gana el prefijo más largo); lo que no está aquí es consumo público
  // (sueldos y compras: sanidad, seguridad, administración, cultura, medio ambiente…)
  const TIPO_GASTO = {
    F10: 'pensiones', 'F10.5': 'paro', 'F10.6': 'paro', 'F10.7': 'paro', 'F10.9': 'paro',
    F09: 'educacion', 'F09.7': 'idi',
    F02: 'defensa', 'F02.3': 'exterior',
    F04: 'empresas', 'F04.5': 'consumo', 'F04.5.INV': 'inversion', 'F04.5.SUBV': 'empresas', 'F04.6': 'inversion', 'F04.8': 'idi',
    'F06.1': 'inversion', 'F06.2': 'inversion', 'F05.2': 'inversion',
    'F01.4': 'idi', 'F07.5': 'idi', 'F05.5': 'idi', 'F08.5': 'idi',
    'F01.1.UE': 'exterior', 'F01.OTROS': 'mixto'
  };
  const tipoGasto = id => { let x = id; while (x) { if (TIPO_GASTO[x]) return TIPO_GASTO[x]; const i = x.lastIndexOf('.'); x = i > 0 ? x.slice(0, i) : null; } return 'consumo'; };
  const TRAMOS_RICOS = ['I01.T6', 'I01.TAH'];
  const ES_IMPUESTO = new Set(['consumo_imp', 'renta', 'sociedades', 'ricos', 'otros_imp']);
  const hojasDe = (d, id) => { const h = d.hijos[id]; return h && h.length ? h.flatMap(c => hojasDe(d, c)) : [id]; };

  // opc: { recesion: bool, shock: millones de PIB que cambian por un evento o una crisis }
  function calcular(J, d, base, opc) {
    opc = opc || {};
    const p = d.par, c = J.cuentas();
    const cambio = id => d.P[id] ? J.efReal(id) - d.P[id].imp : 0;
    // ---- 1. Cada cambio, con el multiplicador de su tipo ----
    const kTipo = tipo => p[MULT[tipo][0]] ?? MULT[tipo][1];
    const porTipo = {};
    const sumar = (tipo, v) => { if (Math.abs(v) > 1e-9) porTipo[tipo] = (porTipo[tipo] || 0) + v; };
    // Gastos: cada partida final con su tipo; lo que se cambie más arriba (o los eventos) va al tipo de la función
    for (const f of (d.hijos.GASTO || []).filter(id => id !== 'INT')) {
      let hojas = 0;
      for (const id of hojasDe(d, f)) { const v = cambio(id); hojas += v; sumar(tipoGasto(id), v); }
      sumar(tipoGasto(f), cambio(f) - hojas);
    }
    // Impuestos (en negativo: subir impuestos resta). Lo que pagan las rentas altas, aparte.
    const anc = id => { let a = 1, x = d.P[id].padre; while (x) { a *= 1 + (J.st.pct[x] || 0) / 100; x = d.P[x].padre; } return a; };
    let ricos = ['I03.PATR', 'I03.SUCES'].reduce((a, id) => a + cambio(id), 0);
    for (const tid of TRAMOS_RICOS) if (J.deltaTramo) ricos += J.deltaTramo(tid) * anc('I01.IRPF');
    const imp = {
      ricos,
      renta: cambio('I01.IRPF') - (ricos - ['I03.PATR', 'I03.SUCES'].reduce((a, id) => a + cambio(id), 0)) + cambio('I04'),
      sociedades: cambio('I01.IS'),
      consumo_imp: cambio('I02.IVA') + cambio('I02.ESP'),
      otros_imp: cambio('I02') - cambio('I02.IVA') - cambio('I02.ESP') + cambio('I03') - cambio('I03.PATR') - cambio('I03.SUCES')
    };
    for (const k2 in imp) sumar(k2, -imp[k2]);
    const dT = cambio('I01') + cambio('I02') + cambio('I03') + cambio('I04');
    const dTr = cambio('F10');
    const dG = (d.hijos.GASTO || []).filter(id => id !== 'INT' && id !== 'F10').reduce((a, id) => a + cambio(id), 0);
    const cc = p.P_C, t = p.P_T, m = p.P_M;
    const kBase = 1 / (1 - cc * (1 - t) + m);   // el de los apuntes, para explicarlo
    const shock = opc.shock || 0;
    const crec = ['P_CREC_2025', 'P_CREC_2026', 'P_CREC_2027', 'P_CREC_2028', 'P_CREC_2029'].map(k2 => p[k2] || 0);
    const queda = [1, 2, 3, 4, 5].map(a => p['P_EFECTO_A' + a] ?? 0);
    const i0 = c.int / d.deuda0;                 // interés medio (sube si un evento encarece la deuda)
    const prim = (c.saldo + c.int) / d.pib;      // saldo primario de tu presupuesto, en % del PIB
    const basePct = base.d5 ? base.d5.map(x => x.pct) : null;   // deuda año a año con el presupuesto real
    // ---- 2. Lo que no es lineal ----
    // a) En una recesión solo el gasto mueve más (los impuestos, igual: Gechert y Rannenberg, 2018)
    const kRec = opc.recesion ? (p.P_K_RECESION ?? 1) : 1;
    // b) Estrés fiscal: con la deuda por encima de P_DEUDA_ESTRES el gasto mueve menos, en rampa hasta P_DEUDA_ESTRES_MAX
    const estres = pct => {
      const a = p.P_DEUDA_ESTRES ?? 110, b = p.P_DEUDA_ESTRES_MAX ?? 130, kMin = p.P_K_ESTRES ?? .5;
      return pct <= a ? 1 : pct >= b ? kMin : 1 - (1 - kMin) * (pct - a) / (b - a);
    };
    // c) Rendimientos decrecientes: si se empuja la economía más de P_REND_UMBRAL % del PIB, cada euro más rinde P_REND_EXTRA
    //    (faltan trabajadores, materiales y proyectos). Los recortes grandes no se suavizan: duelen enteros.
    const rendir = x => {
      const u = (p.P_REND_UMBRAL ?? 1) / 100 * d.pib, r = p.P_REND_EXTRA ?? .5;
      return x <= u ? x : u + (x - u) * r;
    };
    // d) Prima de riesgo: cada punto de deuda por encima de la del presupuesto real sube el tipo P_PRIMA_PB puntos básicos;
    //    por encima de P_PRIMA_UMBRAL, el doble. Solo se nota en la deuda que se renueva cada año (P_RENUEVA).
    const prima = (pct, a) => {
      const extra = Math.max(0, pct - (basePct ? basePct[Math.min(a, basePct.length - 1)] : pct));
      const pb = (p.P_PRIMA_PB ?? 3) * extra + (p.P_PRIMA_PB ?? 3) * Math.max(0, pct - (p.P_PRIMA_UMBRAL ?? 120));
      return pb / 10000;
    };
    // ---- 3. Efectos a 5 años: la inversión, la I+D y la educación hacen al país más productivo ----
    //    Por cada euro, el PIB acaba subiendo P_LP_* euros más el año 5, poco a poco (P_LP_A1 … A5). No es demanda: no sube precios.
    const LP = { inversion: ['P_LP_INVERSION', 1], idi: ['P_LP_IDI', 1], educacion: ['P_LP_EDUCACION', .6] };
    // A largo plazo (10-20 años): estimación orientativa, fuera de las cuentas de 5 años
    const LP10 = { inversion: ['P_LP10_INVERSION', 1.5], idi: ['P_LP10_IDI', 2], educacion: ['P_LP10_EDUCACION', 2] };
    const largo = Object.entries(LP10).reduce((a, [tipo, [par, def]]) => a + (porTipo[tipo] || 0) * (p[par] ?? def), 0);
    const rampa = [1, 2, 3, 4, 5].map(a => p['P_LP_A' + a] ?? [0, .25, .5, .75, 1][a - 1]);
    const ofertaBase = Object.entries(LP).reduce((a, [tipo, [par, def]]) => a + (porTipo[tipo] || 0) * (p[par] ?? def), 0);
    function simular(kEst) {
      const efectos = Object.entries(porTipo).map(([tipo, v]) => {
        const k = kTipo(tipo) * (ES_IMPUESTO.has(tipo) ? 1 : kRec * kEst);
        return { tipo, euros: v, k, pib: k * v };
      });
      const bruto = efectos.reduce((a, e) => a + e.pib, 0);
      const politica = rendir(bruto);
      const dPIB1 = politica + shock;
      // Año del presupuesto: segunda vuelta en la recaudación (t · ΔPIB)
      const saldo1 = c.saldo + t * dPIB1, pib1 = d.pib + dPIB1;
      let D = d.deuda0, pib = d.pib, pct = D / pib * 100, primaMarg = 0;
      const d5 = [{ anio: +d.anio, pct, deuda: D }], anios = [];
      crec.forEach((g, a) => {
        pib *= 1 + g / 100;
        const oferta = ofertaBase * rampa[a] * pib / d.pib;
        const dPIB = dPIB1 * queda[a] * pib / d.pib + oferta;
        const pibA = pib + dPIB;
        primaMarg = prima(pct, a);
        const i = i0 + primaMarg * Math.min(1, (p.P_RENUEVA ?? .12) * (a + 1));
        const interes = i * D;
        const saldo = prim * pib + t * dPIB - interes;
        D -= saldo; pct = D / pibA * 100;
        d5.push({ anio: +d.anio + 1 + a, pct, deuda: D, saldo });
        anios.push({ anio: +d.anio + 1 + a, dPIB, oferta, dPIBpct: dPIB / pib * 100, def: -saldo / pibA * 100, interes, prima: primaMarg * 100 });
      });
      return { efectos, bruto, politica, dPIB1, saldo1, def1: -saldo1 / pib1 * 100, d5, anios };
    }
    // Primero sin estrés; si la deuda acaba alta, se repite con el gasto rindiendo menos
    let sim = simular(1);
    const kEst = estres(sim.d5[sim.d5.length - 1].pct);
    if (kEst < 1) sim = simular(kEst);
    const { efectos, politica, dPIB1, saldo1, def1, d5, anios } = sim;
    const k = kTipo('consumo') * kRec * kEst, kTr = kTipo('pensiones') * kRec * kEst;
    // Rango: los estudios dan multiplicadores de la mitad al doble
    const rango = [politica * 0.5 + shock, politica * 2 + shock].sort((a, b) => a - b);
    // Empleo (ley de Okun) y precios
    const ocupados = d.grupos.filter(g => ['trabajadores_privado', 'empleados_publicos', 'autonomos'].includes(g.id)).reduce((a, g) => a + g.personas, 0);
    const dPIBpct = dPIB1 / d.pib * 100;
    const empleoPct = (p.P_OKUN ?? 0) * dPIBpct;
    const empleos = empleoPct / 100 * ocupados;
    const gfs = (d.D.find(x => x.id === 'I02.D.GFS') || { imp: 0 }).imp;
    const consumo = cambio('I02.IVA') + cambio('I02.ESP');
    const ipcImp = gfs ? (p.P_TRASLADO_IMP ?? 1) * consumo / gfs * 100 : 0;
    // e) Precios: con paro todavía alto, la demanda nueva sube poco los precios; cuanto más se calienta la economía, más
    //    (curva de Phillips: P_PRECIOS_DEMANDA·x + P_PRECIOS_CURVA·x²). Si la demanda cae, bajan un poco.
    const ipcDem = dPIBpct > 0 ? (p.P_PRECIOS_DEMANDA ?? .2) * dPIBpct + (p.P_PRECIOS_CURVA ?? .05) * dPIBpct * dPIBpct
      : (p.P_PRECIOS_BAJA ?? .1) * dPIBpct;
    // Apoyo: se pierde si la deuda sube con los años
    let apoyoPen = 0;
    const pen = [];
    for (let a = 1; a < d5.length; a++) {
      const sube = d5[a].pct - d5[0].pct;
      apoyoPen = Math.max(0, sube / 5 * (p.P_PEN_DEUDA ?? 0));
      pen.push(apoyoPen);
    }
    return {
      dG, dTr, dT, k, kTr, kBase, kRec, kEst, ofertaBase, largo, largoPct: largo / d.pib * 100, efectos, bruto: sim.bruto, politica, shock, dPIB1, dPIBpct, rango, rangoPct: rango.map(v => v / d.pib * 100),
      saldo1, def1, d5, anios, def5: anios[anios.length - 1].def,
      ocupados, empleoPct, empleos, ipc: ipcImp + ipcDem, ipcImp, ipcDem, pen, segunda: t * dPIB1
    };
  }

  window.Economia = { calcular, tipoGasto, MULT };
})();
