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
    consumo: ['P_KM_CONSUMO', 1], inversion: ['P_KM_INVERSION', .5], idi: ['P_KM_IDI', .6], educacion: ['P_KM_EDUCACION', .9],
    pensiones: ['P_KM_PENSIONES', .6], paro: ['P_KM_PARO', .9], empresas: ['P_KM_EMPRESAS', .6], defensa: ['P_KM_DEFENSA', .5], exterior: ['P_KM_EXTERIOR', .1],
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
    'F01.1.UE': 'exterior', 'F01.OTROS': 'exterior'
  };
  const tipoGasto = id => { let x = id; while (x) { if (TIPO_GASTO[x]) return TIPO_GASTO[x]; const i = x.lastIndexOf('.'); x = i > 0 ? x.slice(0, i) : null; } return 'consumo'; };
  const TRAMOS_RICOS = ['I01.T6', 'I01.TAH'];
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
    // Situación de la economía: en una recesión el gasto mueve más; con la deuda disparada, menos
    const cc = p.P_C, t = p.P_T, m = p.P_M;
    const kBase = 1 / (1 - cc * (1 - t) + m);   // el de los apuntes, para explicarlo
    const deudaPct = base.d5 ? base.d5[0].pct : d.deuda0 / d.pib * 100;
    let ajuste = 1;
    if (opc.recesion) ajuste *= p.P_K_RECESION ?? 1;
    if (deudaPct > (p.P_DEUDA_ESTRES ?? 999)) ajuste *= p.P_K_ESTRES ?? 1;
    const efectos = Object.entries(porTipo).map(([tipo, v]) => ({ tipo, euros: v, k: kTipo(tipo) * ajuste, pib: kTipo(tipo) * ajuste * v }));
    const politica = efectos.reduce((a, e) => a + e.pib, 0);
    const k = kTipo('consumo') * ajuste, kTr = kTipo('pensiones') * ajuste;
    const shock = opc.shock || 0;
    const dPIB1 = politica + shock;
    // Rango: los estudios dan multiplicadores de la mitad al doble
    const rango = [politica * 0.5 + shock, politica * 2 + shock].sort((a, b) => a - b);

    // Años: el efecto se va apagando (P_EFECTO_A1 … A5)
    const crec = ['P_CREC_2025', 'P_CREC_2026', 'P_CREC_2027', 'P_CREC_2028', 'P_CREC_2029'].map(k2 => p[k2] || 0);
    const queda = [1, 2, 3, 4, 5].map(a => p['P_EFECTO_A' + a] ?? 0);
    const i = c.int / d.deuda0;   // sube si un evento encarece la deuda
    const prim = (c.saldo + c.int) / d.pib;               // saldo primario de tu presupuesto, en % del PIB
    // Año del presupuesto: segunda vuelta en la recaudación (t · ΔPIB)
    const saldo1 = c.saldo + t * dPIB1;
    const pib1 = d.pib + dPIB1;
    const def1 = -saldo1 / pib1 * 100;
    let D = d.deuda0, pib = d.pib;
    const d5 = [{ anio: +d.anio, pct: D / pib * 100, deuda: D }];
    const anios = [];
    crec.forEach((g, a) => {
      pib *= 1 + g / 100;
      const dPIB = dPIB1 * queda[a] * pib / d.pib;
      const pibA = pib + dPIB;
      const saldo = prim * pib + t * dPIB - i * D;
      D -= saldo;
      d5.push({ anio: +d.anio + 1 + a, pct: D / pibA * 100, deuda: D, saldo });
      anios.push({ anio: +d.anio + 1 + a, dPIB, dPIBpct: dPIB / pib * 100, def: -saldo / pibA * 100 });
    });
    // Empleo (ley de Okun) y precios
    const ocupados = d.grupos.filter(g => ['trabajadores_privado', 'empleados_publicos', 'autonomos'].includes(g.id)).reduce((a, g) => a + g.personas, 0);
    const dPIBpct = dPIB1 / d.pib * 100;
    const empleoPct = (p.P_OKUN ?? 0) * dPIBpct;
    const empleos = empleoPct / 100 * ocupados;
    const gfs = (d.D.find(x => x.id === 'I02.D.GFS') || { imp: 0 }).imp;
    const consumo = cambio('I02.IVA') + cambio('I02.ESP');
    const ipcImp = gfs ? (p.P_TRASLADO_IMP ?? 1) * consumo / gfs * 100 : 0;
    const ipcDem = dPIBpct > 0 ? (p.P_PRECIOS_DEMANDA ?? 0) * dPIBpct : 0;
    // Apoyo: se pierde si la deuda sube con los años
    let apoyoPen = 0;
    const pen = [];
    for (let a = 1; a < d5.length; a++) {
      const sube = d5[a].pct - d5[0].pct;
      apoyoPen = Math.max(0, sube / 5 * (p.P_PEN_DEUDA ?? 0));
      pen.push(apoyoPen);
    }
    return {
      dG, dTr, dT, k, kTr, kBase, efectos, politica, shock, dPIB1, dPIBpct, rango, rangoPct: rango.map(v => v / d.pib * 100),
      saldo1, def1, d5, anios, def5: anios[anios.length - 1].def,
      ocupados, empleoPct, empleos, ipc: ipcImp + ipcDem, ipcImp, ipcDem, pen, segunda: t * dPIB1
    };
  }

  window.Economia = { calcular, tipoGasto, MULT };
})();
