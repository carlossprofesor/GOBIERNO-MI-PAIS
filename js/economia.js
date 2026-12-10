/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Modo avanzado de «Gobierno mi país»: efectos estimados en el PIB, el empleo y los precios.
   Modelo de los apuntes de 1.º de Bachillerato: C = C0 + c·Yd; Yd = Y − T + Tr; PIB = C + I + G + X − M.
   Multiplicador k = 1 / (1 − c·(1 − t) + m). Gasto: ΔPIB = k·ΔG. Transferencias e impuestos: ΔPIB = c·k·ΔTr y −c·k·ΔT.
   Todos los parámetros salen de la pestaña Parámetros. Es una estimación simplificada. */
(function () {
  'use strict';

  // opc: { recesion: bool, shock: millones de PIB que cambian por un evento o una crisis }
  function calcular(J, d, base, opc) {
    opc = opc || {};
    const p = d.par, c = J.cuentas();
    const cambio = id => d.P[id] ? J.efReal(id) - d.P[id].imp : 0;
    // Clasificar los cambios: gasto en bienes y servicios (G), transferencias (Tr) e impuestos (T)
    const funciones = (d.hijos.GASTO || []).filter(id => id !== 'INT');
    const dTr = cambio('F10');
    const dG = funciones.filter(id => id !== 'F10').reduce((a, id) => a + cambio(id), 0);
    const dT = ['I01', 'I02', 'I03', 'I04'].reduce((a, id) => a + cambio(id), 0);
    // Multiplicadores (mayor en recesión, menor con la deuda disparada)
    const cc = p.P_C, t = p.P_T, m = p.P_M;
    let k = 1 / (1 - cc * (1 - t) + m);
    let kTr = cc * k;
    const deudaPct = base.d5 ? base.d5[0].pct : d.deuda0 / d.pib * 100;
    let ajuste = 1;
    if (opc.recesion) ajuste *= p.P_K_RECESION ?? 1;
    if (deudaPct > (p.P_DEUDA_ESTRES ?? 999)) ajuste *= p.P_K_ESTRES ?? 1;
    k *= ajuste; kTr *= ajuste;
    const politica = k * dG + kTr * dTr - kTr * dT;
    const shock = opc.shock || 0;
    const dPIB1 = politica + shock;
    // Rango con los multiplicadores que dan los estudios (de 0,6 a 2,5)
    const kBase = 1 / (1 - cc * (1 - t) + m);
    const rango = [politica * 0.6 / kBase + shock, politica * 2.5 / kBase + shock].sort((a, b) => a - b);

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
      dG, dTr, dT, k, kTr, kBase, politica, shock, dPIB1, dPIBpct, rango, rangoPct: rango.map(v => v / d.pib * 100),
      saldo1, def1, d5, anios, def5: anios[anios.length - 1].def,
      ocupados, empleoPct, empleos, ipc: ipcImp + ipcDem, ipcImp, ipcDem, pen, segunda: t * dPIB1
    };
  }

  window.Economia = { calcular };
})();
