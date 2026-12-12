/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Motor económico de «Gobierno mi país». Sin nada de pantalla: solo datos y cuentas.
   Todas las cifras salen de los CSV de /datos/AAAA/. */
(function () {
  'use strict';

  // ---------- Lectura de CSV ----------
  function parseCSV(t) {
    t = t.replace(/^﻿/, '');
    const primera = t.slice(0, t.indexOf('\n'));
    const sep = (primera.split(';').length > primera.split(',').length) ? ';' : ',';
    const filas = []; let fila = [], campo = '', q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) {
        if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else q = false; }
        else campo += c;
      } else if (c === '"') q = true;
      else if (c === sep) { fila.push(campo); campo = ''; }
      else if (c === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = ''; }
      else if (c !== '\r') campo += c;
    }
    if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
    const cab = filas.shift().map(h => h.trim());
    return filas.filter(f => f.some(x => x !== '')).map(f => Object.fromEntries(cab.map((h, j) => [h, (f[j] ?? '').trim()])));
  }
  function num(x) {
    if (x == null || x === '') return null;
    let s = String(x).replace(/\s/g, '');
    if (s.includes(',') && s.includes('.')) s = s.replace(/\./g, '').replace(',', '.');
    else if (s.includes(',')) s = s.replace(',', '.');
    const n = Number(s);
    return isFinite(n) ? n : null;
  }

  async function cargar(base, alProgreso) {
    base = base || 'datos/';
    const ind = await (await fetch(base + 'indice.json')).json();
    const anio = ind.por_defecto;
    const nombres = ind.archivos;
    const out = { anio };
    let hechos = 0;
    await Promise.all(nombres.map(async n => {
      const r = await fetch(`${base}${anio}/${n}.csv`);
      if (!r.ok) throw new Error('No se pudo cargar ' + n);
      out[n] = parseCSV(await r.text());
      hechos++;
      if (alProgreso) alProgreso(hechos, nombres.length);
    }));
    return preparar(out);
  }

  // ---------- Preparar los datos ----------
  function preparar(raw) {
    const d = { anio: raw.anio, P: {}, hijos: {}, raizDe: {}, D: [], par: {}, grupos: [], G: {}, mitos: raw.Mitos || [], niveles: raw.Niveles || [], eventos: raw.Eventos || [] };
    for (const r of raw.Partidas) {
      d.P[r.id] = { id: r.id, padre: r.id_padre || null, nombre: r.nombre, imp: num(r.importe) || 0, anio: r['año'], fuente: r.fuente, enlace: r.enlace,
        que: r.que_es, benef: r.beneficiarios, sin: r.sinonimos, grupos: r.grupos_afectados, prov: r.provisional === 'sí', oficial: r.nombre_oficial };
    }
    for (const id in d.P) {
      const p = d.P[id];
      if (p.padre) (d.hijos[p.padre] = d.hijos[p.padre] || []).push(id);
    }
    for (const k in d.hijos) d.hijos[k].sort((a, b) => d.P[b].imp - d.P[a].imp);
    for (const id in d.P) { let x = id; while (d.P[x].padre) x = d.P[x].padre; d.raizDe[id] = x; }
    d.D = raw.Desgloses.map(r => ({ id: r.id, pid: r.id_partida, tipo: r.tipo, nombre: r.nombre, imp: num(r.importe), anio: r['año'], fuente: r.fuente, enlace: r.enlace, que: r.que_es, benef: r.beneficiarios, oficial: r.nombre_oficial, tipoImp: num(r.tipo_impositivo) }));
    for (const r of raw.Parametros) d.par[r.id] = num(r.valor);
    d.grupos = raw.Grupos.map(r => ({ id: r.id, nombre: r.nombre, tipo: r.tipo, personas: num(r.personas), ingreso: num(r.ingreso_tipico), que: r.que_es }));
    // Quienes reciben de verdad algunas ayudas (capas ocultas, no salen en pantalla): así el apoyo no se reparte entre un grupo enorme.
    // Personas: Imserso dic-2024 (no contributivas), SAAD dic-2024 (dependencia), Seguridad Social 2024 (nacimiento); IMV y orfandad de 16 o más, y los ingresos, estimación de Claude
    { const gi = id => (d.grupos.find(g => g.id === id) || {}).ingreso || 16387;
      const nuevas = [
        ['benef_pnc', 'Cobran una pensión no contributiva', 457380, 7251],
        ['benef_dependencia', 'Personas con prestación de dependencia', 1494311, Math.round(gi('pensionistas') * .75)],
        ['benef_imv', 'Cobran el Ingreso Mínimo Vital (16 o más)', 1300000, 6000],
        ['benef_rmi', 'Cobran una renta mínima de su comunidad', 532070, 6000],
        ['benef_bono_joven', 'Cobran el Bono Alquiler Joven', 70000, gi('jovenes')],
        ['benef_orfandad', 'Cobran pensión de orfandad (16 o más)', 200000, 10000],
        ['benef_nacimiento', 'Permiso por nacimiento este año', 471644, gi('trabajadores_privado')]];
      for (const [id, nombre, personas, ingreso] of nuevas) d.grupos.push({ id, nombre, tipo: 'capa', personas, ingreso, que: '', oculta: true });
      const GA = { 'F10.2.NOCONT': 'benef_pnc:alta', 'F10.1.NOCONT': 'benef_pnc:alta', 'F10.1.OTROS': 'benef_dependencia:alta; familias_hijos:baja',
        'F10.7.IMV': 'benef_imv:alta', 'F10.7.RMI': 'benef_rmi:alta', 'F10.6.BAJ': 'benef_bono_joven:alta', 'F10.3.ORF': 'benef_orfandad:alta', 'F10.4.NAC': 'benef_nacimiento:alta' };
      for (const [id, g] of Object.entries(GA)) if (d.P[id]) d.P[id].grupos = g; }
    for (const r of raw.General) d.G[r.id] = num(r[String(d.anio)]);
    d.pib = d.G.G_PIB; d.pob = d.G.G_POB; d.deuda0 = d.G.G_DEUDA;
    d.tramos = d.D.filter(x => x.tipo === 'tramo');
    return d;
  }

  // ---------- Reglas que no son cifras (decididas en el diseño) ----------
  const BLOQUEADAS = {
    INT: 'No se puede dejar de pagar los intereses: sería no devolver lo que se debe (un impago).',
    'I04.IMP': 'No es dinero que entre de verdad: se apunta igual en los ingresos y en los gastos.'
  };
  // A quién afecta subir cada tramo (estimación de Claude, se puede llevar a la hoja más adelante)
  const GRUPOS_TRAMO = {
    'I01.T1': 'trabajadores_privado:alta; empleados_publicos:alta; pensionistas:media; autonomos:media',
    'I01.T2': 'trabajadores_privado:alta; empleados_publicos:alta; pensionistas:media; autonomos:media',
    'I01.T3': 'trabajadores_privado:alta; empleados_publicos:alta; pensionistas:media; autonomos:media',
    'I01.T4': 'trabajadores_privado:media; empleados_publicos:alta; autonomos:media; pensionistas:baja',
    'I01.T5': 'rentas_altas:alta; empleados_publicos:media; trabajadores_privado:baja; autonomos:baja',
    'I01.T6': 'rentas_altas:alta',
    'I01.TAH': 'rentas_altas:alta; pensionistas:media; todos:baja',
    'I02.T21': 'todos:alta', 'I02.T10': 'todos:alta', 'I02.T4': 'todos:alta; pensionistas:media; otros:media'
  };
  const SOLID = new Set(['F10.2.NOCONT', 'F10.1.NOCONT', 'F10.1.OTROS', 'F10.7.IMV', 'F10.7.RMI', 'F10.7.OTROS']);
  // Cómo se reparten las capas entre los grupos principales para el apoyo total
  const CAPAS = {
    jovenes: { estudiantes: .4, trabajadores_privado: .4, parados: .2 },
    adultos: { trabajadores_privado: .6, empleados_publicos: .15, autonomos: .15, parados: .1 },
    mayores: { pensionistas: 1 },
    familias_hijos: { trabajadores_privado: .6, empleados_publicos: .2, autonomos: .1, otros: .1 },
    rentas_altas: { trabajadores_privado: .4, empleados_publicos: .2, autonomos: .3, pensionistas: .1 },
    benef_pnc: { pensionistas: .63, otros: .37 },
    benef_dependencia: { pensionistas: .73, otros: .27 },
    benef_imv: { otros: .4, parados: .4, trabajadores_privado: .2 },
    benef_rmi: { otros: .4, parados: .4, trabajadores_privado: .2 },
    benef_bono_joven: { trabajadores_privado: .7, estudiantes: .2, parados: .1 },
    benef_orfandad: { estudiantes: .6, otros: .4 },
    benef_nacimiento: { trabajadores_privado: .7, empleados_publicos: .15, autonomos: .15 }
  };
  // Cómo responde la base de cada impuesto a su tipo (solo en Economista e Imprevistos). [parámetro, valor si falta, forma]
  //  renta: elasticidad de la renta declarada al tipo neto, la base cambia ε · Δpuntos / (100 − tipo)
  //  semi:  semielasticidad (beneficios de las empresas), la base cambia ε · Δpuntos / 100
  //  consumo: la base cambia ε · Δpuntos / (100 + tipo) (el precio sube 1 + tipo)
  const ELASTICIDAD = {
    'I01.T1': ['P_ETI_BAJAS', .05, 'renta'], 'I01.T2': ['P_ETI_BAJAS', .05, 'renta'], 'I01.T3': ['P_ETI_BAJAS', .05, 'renta'],
    'I01.T4': ['P_ETI_MEDIAS', .1, 'renta'], 'I01.T5': ['P_ETI_ALTAS', .2, 'renta'], 'I01.T6': ['P_ETI_MUY_ALTAS', .25, 'renta'],
    'I01.TAH': ['P_ETI_AHORRO', .25, 'renta'], 'I01.IS': ['P_SEMI_SOCIEDADES', .3, 'semi'],
    'I04.EMP': ['P_ETI_COTIZ', .05, 'renta'], 'I04.TRAB': ['P_ETI_COTIZ', .05, 'renta'], 'I04.AUT': ['P_ETI_AUTONOMOS', .2, 'renta'],
    'I02.T21': ['P_ELAS_IVA', .1, 'consumo'], 'I02.T10': ['P_ELAS_IVA', .1, 'consumo'], 'I02.T4': ['P_ELAS_IVA', .1, 'consumo']
  };
  // Sociedades: las empresas que vienen o se van tardan; el primer año se nota solo P_SOC_A1 (el resto, en js/economia.js)
  // Impuestos que se cambian en % de lo que recaudan: parte de la subida se pierde (patrimonio: se escapa; especiales: se consume menos)
  const FUGA_PCT = { 'I03.PATR': ['P_ELUSION_PATR', .15, .6], 'I02.ESP': ['P_ELAS_ESPECIALES', .08, .5] };
  // Lo visible que es cada impuesto para quien lo paga (apoyo): en la nómina o en la declaración se nota más; dentro del precio, menos
  const VISIBLE = { 'I01.IRPF': 'P_VISIBLE_ALTA', 'I04.TRAB': 'P_VISIBLE_ALTA', 'I04.AUT': 'P_VISIBLE_ALTA',
    'I02.IVA': 'P_VISIBLE_BAJA', 'I01.IS': 'P_VISIBLE_BAJA', 'I04.EMP': 'P_VISIBLE_BAJA' };
  // Cuánto valora cada grupo que paguen más las rentas altas: más cuanto menos renta tiene (estimación de Claude)
  const JUSTICIA_TOPE = 1.5;
  // Tipos que se cambian en puntos: impuesto de sociedades y cotizaciones (el tipo sale de Desgloses cuando existe)
  const TIPOS_PARTIDA = { 'I01.IS': { tipo: 25, dato: null }, 'I04.EMP': { dato: 'I04.D.TIPOEMP' }, 'I04.TRAB': { dato: 'I04.D.TIPOTRAB' }, 'I04.AUT': { dato: 'I04.D.TIPOAUT' } };

  function nuevo(d, guardado) {
    // abs: millones que se suman o restan a una partida (eventos); avanzado: activa la reducción de la base
    const st = { pct: {}, pts: {}, abs: {}, avanzado: false };
    if (guardado) { Object.assign(st.pct, guardado.pct || {}); Object.assign(st.pts, guardado.pts || {}); }
    const hist = [];
    const tiposPartida = {};
    for (const k in TIPOS_PARTIDA) {
      const t = TIPOS_PARTIDA[k];
      const dd = t.dato && d.D.find(x => x.id === t.dato);
      tiposPartida[k] = dd ? dd.imp : t.tipo;
    }
    const esIngreso = id => d.raizDe[id] === 'INGRESO';
    const factor = id => 1 + (st.pct[id] || 0) / 100;
    const tramosDe = pid => d.tramos.filter(t => t.pid === pid);
    // En Economista e Imprevistos la base responde al tipo: si sube, se declara, se gana o se compra menos; si baja, algo más.
    //  Sociedades: si se baja mucho (más de P_SOC_UMBRAL puntos), cada punto de más atrae P_SOC_BAJADA_FUERTE veces más empresas.
    const reduccion = (pts, tipo, id, entero) => {
      const e = ELASTICIDAD[id];
      if (!st.avanzado || !pts || !e) return 0;
      const eps = d.par[e[0]] ?? e[1];
      let r;
      if (e[2] === 'semi') {
        const u = d.par.P_SOC_UMBRAL ?? 5, k = d.par.P_SOC_BAJADA_FUERTE ?? 3;
        const ef = pts > 0 ? pts : Math.max(pts, -u) + Math.min(0, pts + u) * k;
        r = eps * ef / 100 * (entero ? 1 : (d.par.P_SOC_A1 ?? .2));
      } else r = e[2] === 'consumo' ? eps * pts / (100 + tipo) : eps * pts / Math.max(1, 100 - tipo);
      return Math.max(-.5, Math.min(.9, r));
    };
    const deltaBase = (base, tipo, pts, id, entero) => base * pts / 100 - base * reduccion(pts, tipo, id, entero) * (tipo + pts) / 100;
    const deltaTramos = pid => tramosDe(pid).reduce((a, t) => a + deltaBase(t.imp, t.tipoImp, st.pts[t.id] || 0, t.id), 0);
    const deltaTramo = tid => { const t = d.tramos.find(x => x.id === tid); return t ? deltaBase(t.imp, t.tipoImp, st.pts[tid] || 0, tid) : 0; };
    const deltaTipo = (pid, entero) => tiposPartida[pid] ? deltaBase(d.P[pid].imp / tiposPartida[pid] * 100, tiposPartida[pid], st.pts[pid] || 0, pid, entero) : 0;
    // Lo que todavía falta por notarse de las empresas que vienen o se van (año 5 menos año 1); + si se recauda más
    const socPendiente = () => deltaTipo('I01.IS', true) - deltaTipo('I01.IS');
    // Patrimonio y especiales: si se cambia lo que se recauda, en Economista una parte se pierde (o se gana al bajarlo)
    const fuga = id => {
      const p = st.pct[id] || 0, f = FUGA_PCT[id];
      if (!st.avanzado || !p || !f) return 0;
      const eps = d.par[f[0]] ?? f[1];
      return d.P[id].imp * (1 + p / 100) * Math.max(-f[2], Math.min(f[2], eps * p / 100));
    };

    function ef(id) {
      const ch = d.hijos[id];
      if (ch && ch.length) return ch.reduce((a, c) => a + ef(c), 0) * factor(id) + (st.abs[id] || 0);
      let v = d.P[id].imp * factor(id) + (st.abs[id] || 0);
      if (esIngreso(id)) v += deltaTramos(id) + deltaTipo(id) - fuga(id);
      return v;
    }
    // Importe de una partida contando también los cambios hechos en sus partidas madre
    function efReal(id) {
      let v = ef(id), x = d.P[id].padre;
      while (x) { v *= factor(x); x = d.P[x].padre; }
      return v;
    }
    function cuentas() {
      const G = ef('GASTO'), I = ef('INGRESO'), saldo = I - G;
      return { G, I, saldo, def: -saldo / d.pib * 100, int: ef('INT') };
    }
    const vacio = { pct: {}, pts: {}, abs: {} };
    function conEstado(s, fn) { const bk = { pct: st.pct, pts: st.pts, abs: st.abs }; st.pct = s.pct; st.pts = s.pts; st.abs = s.abs || {}; try { return fn(); } finally { st.pct = bk.pct; st.pts = bk.pts; st.abs = bk.abs; } }
    const B = conEstado(vacio, cuentas);

    // Las noticias (eventos) son de un año: desde el segundo año se quitan, salvo los intereses (si el BCE sube los tipos, siguen)
    function cuentasSinEventos() {
      const abs = {}; for (const k in st.abs) if (k === 'INT') abs[k] = st.abs[k];
      return conEstado({ pct: st.pct, pts: st.pts, abs }, cuentas);
    }
    function deuda5(c) {
      c = c || cuentas();
      const unAnio = d.par.P_EVENTOS_UN_ANIO && Object.keys(st.abs).length ? cuentasSinEventos() : c;
      const prim2 = (unAnio.saldo + unAnio.int) / d.pib;
      const g = ['P_CREC_2025', 'P_CREC_2026', 'P_CREC_2027', 'P_CREC_2028', 'P_CREC_2029'].map(k => d.par[k] || 0);
      // Interés medio: el de tus cuentas (sube si un evento encarece la deuda, como cuando el BCE sube los tipos)
      const i = c.int / d.deuda0;
      const prim = (c.saldo + c.int) / d.pib;
      let D = d.deuda0, pib = d.pib;
      const out = [{ anio: +d.anio, pct: D / pib * 100, deuda: D }];
      g.forEach((gr, k) => {
        pib *= 1 + gr / 100;
        // Peso de la noticia cada año: 1 el primero; luego 0, o lo que queda de la crisis si la noticia es una crisis
        const w = k === 0 ? 1 : st.absPersiste ? (d.par['P_EFECTO_A' + (k + 1)] ?? 0) : 0;
        const saldo = (prim2 + (prim - prim2) * w) * pib - i * D;
        D -= saldo;
        out.push({ anio: +d.anio + 1 + k, pct: D / pib * 100, deuda: D, saldo });
      });
      return out;
    }

    const PESO = { alta: d.par.P_PESO_ALTA ?? 1, media: d.par.P_PESO_MEDIA ?? .5, baja: d.par.P_PESO_BAJA ?? .2 };
    const G = Object.fromEntries(d.grupos.map(g => [g.id, g]));
    const principales = d.grupos.filter(g => g.tipo === 'principal');
    // Reparte un cambio de dinero entre los grupos afectados.
    // alta/media/baja dicen qué parte de la carga (o del beneficio) se lleva cada grupo de la lista;
    // «todos» se reparte entre los grupos principales según su número de personas.
    // Lo que se lleva una capa (rentas altas, jóvenes…) se queda en esa capa: cuenta para el apoyo
    // solo a través de las personas de esa capa, no de todo el grupo principal.
    function repartir(delta, txt, acc) {
      if (!delta || !txt) return;
      const ent = [];
      txt.split(';').map(s => s.trim()).filter(Boolean).forEach(s => {
        const [g, n] = s.split(':').map(x => x.trim());
        const w = PESO[n] ?? .2;
        if (g === 'todos') ent.push({ todos: true, w });
        else if (G[g] && G[g].tipo !== 'total') ent.push({ g, w, cap: G[g].tipo === 'capa' });
      });
      const W = ent.reduce((a, e) => a + e.w, 0);
      if (!W) return;
      const pobPrin = principales.reduce((a, p) => a + p.personas, 0);
      ent.forEach(e => {
        const parte = delta * e.w / W;
        if (e.todos) principales.forEach(p => { acc.prin[p.id] = (acc.prin[p.id] || 0) + parte * p.personas / pobPrin; });
        else if (e.cap) acc.capa[e.g] = (acc.capa[e.g] || 0) + parte;
        else acc.prin[e.g] = (acc.prin[e.g] || 0) + parte;
      });
    }
    // defEco: en Economista e Imprevistos, el déficit con los efectos en la economía (el que ve el alumno)
    function apoyo(defEco) {
      // El dinero de los impuestos y el de los gastos se cuentan por separado: perder duele más que ganar
      // accV: lo mismo que accI pero pesado por lo visible que es cada impuesto (solo para la satisfacción, no para los euros)
      const accI = { prin: {}, capa: {} }, accG = { prin: {}, capa: {} }, accV = { prin: {}, capa: {} };
      const vis = id => { let x = id; while (x) { if (VISIBLE[x]) return d.par[VISIBLE[x]] ?? 1; x = d.P[x] && d.P[x].padre; } return 1; };
      const imp = (delta, txt, id) => { repartir(delta, txt, accI); repartir(delta * vis(id), txt, accV); };
      for (const id in d.P) {
        if (d.hijos[id] && d.hijos[id].length) continue;
        const ing = esIngreso(id);
        const base = d.P[id].imp;
        let anc = 1, x = d.P[id].padre;
        while (x) { anc *= factor(x); x = d.P[x].padre; }
        const dPct = (base * factor(id) - base - fuga(id)) * anc + base * (anc - 1);
        if (Math.abs(dPct) > 1e-9) { if (ing) imp(-dPct, d.P[id].grupos, id); else repartir(dPct, d.P[id].grupos, accG); }
        // Servicios que dejan de funcionar (lo recortado por encima de P_FUNC_UMBRAL lo nota todo el mundo, ×P_FUNC_MULT)
        if (!ing && base > 0) { const corte = 1 - factor(id) * anc, uF = d.par.P_FUNC_UMBRAL ?? .25, kF = d.par.P_FUNC_MULT ?? 2; if (kF && corte > uF) repartir(-base * (corte - uF) * kF, 'todos:alta', accG); }
        // Solidaridad — recortar ayudas a los más vulnerables molesta también al resto (P_SOLID × lo recortado)
        if (!ing && dPct < 0 && SOLID.has(id)) { const kS = d.par.P_SOLID ?? 1; if (kS) repartir(dPct * kS, 'todos:media', accG); }
        if (ing && deltaTipo(id)) imp(-deltaTipo(id) * anc, d.P[id].grupos, id);
      }
      for (const t of d.tramos) {
        let anc = 1, x = d.P[t.pid].padre;   // como en las cuentas: el % de la partida no multiplica sus tramos
        while (x) { anc *= factor(x); x = d.P[x].padre; }
        const dt = deltaBase(t.imp, t.tipoImp, st.pts[t.id] || 0, t.id) * anc;
        if (dt) imp(-dt, GRUPOS_TRAMO[t.id] || d.P[t.pid].grupos, t.pid);
      }
      const sens = d.par.P_SENSIB ?? 5, ini = d.par.P_APOYO_INICIO ?? 50;
      // Apoyo no lineal (en los tres modos):
      //  · pagar más impuestos cuenta P_APOYO_IMPUESTOS veces y recibir menos gasto P_APOYO_RECORTES veces (lo que se gana cuenta 1)
      //  · el castigo extra crece con el tamaño de la pérdida (P_APOYO_PERDIDA_GRANDE)
      //  · los cambios muy pequeños casi no se notan: por debajo de P_APOYO_UMBRAL % del ingreso cuentan poco
      //  · cada impuesto pesa según lo visible que es (VISIBLE)
      //  · los muy grandes se saturan: un grupo se aleja como mucho P_APOYO_TOPE puntos de la satisfacción inicial
      const kImp = d.par.P_APOYO_IMPUESTOS ?? 1.5, kRec = d.par.P_APOYO_RECORTES ?? 1.25;
      const u = d.par.P_APOYO_UMBRAL ?? .5, tope = d.par.P_APOYO_TOPE ?? 40, v = d.par.P_APOYO_PERDIDA_GRANDE ?? 1.5;
      const fila = (g, mI, mG, mV) => {
        const pp = m => (m || 0) * 1e6 / g.personas;
        const eurI = pp(mI), eurG = pp(mG), eur = eurI + eurG;
        const relI = eurI / g.ingreso * 100, relG = eurG / g.ingreso * 100, rel = relI + relG;
        const relV = pp(mV) / g.ingreso * 100;   // impuestos tal como se sienten (pesados por lo visibles que son)
        // El castigo extra crece con el tamaño de la pérdida: casi nada si es pequeña, entero si es grande (P_APOYO_PERDIDA_GRANDE)
        const extra = (r, k) => r >= 0 ? 1 : (v > 0 ? 1 + (k - 1) * r * r / (r * r + v * v) : k);
        const x = relV * extra(relV, kImp) + relG * extra(relG, kRec);
        const xs = u > 0 ? x * x * x / (x * x + u * u) : x;
        const z = sens * xs;   // puntos sin saturar
        return { id: g.id, nombre: g.nombre, tipo: g.tipo, personas: g.personas, eur, rel, relI, relG, z, sat: satDe(z) };
      };
      const satDe = z => Math.max(0, Math.min(100, ini + (tope > 0 ? tope * Math.tanh(z / tope) : z)));
      const prin = principales.map(g => fila(g, accI.prin[g.id], accG.prin[g.id], accV.prin[g.id]));
      const capas = d.grupos.filter(g => g.tipo === 'capa').map(g => fila(g, accI.capa[g.id], accG.capa[g.id], accV.capa[g.id]));
      // Cada capa mueve la satisfacción de los grupos principales solo en la parte de personas que tiene en ellos
      // y también suma a su «€ por persona» lo que les llega a través de la capa
      for (const c of capas) {
        for (const [p, f] of Object.entries(CAPAS[c.id] || {})) {
          const g = prin.find(x => x.id === p); if (!g) continue;
          const parte = Math.min(1, f * c.personas / g.personas);
          g.z += (G[c.id] && G[c.id].oculta && tope > 0 ? tope * Math.tanh(c.z / tope) : c.z) * parte; // las capas pequeñas de beneficiarios pasan su cambio ya saturado
          g.eur += c.eur * parte; g.rel += c.rel * parte; g.relI += c.relI * parte; g.relG += c.relG * parte;
        }
      }
      // Sensación de justicia: si las rentas altas pagan más, el resto lo valora un poco (y al revés si pagan menos).
      // Sube como mucho P_JUSTICIA_MAX puntos y cada vez da menos (tanh). No cuenta para las propias rentas altas.
      const pagoRicos = -((accI.capa.rentas_altas || 0) + (accG.capa.rentas_altas || 0));
      const jMax = d.par.P_JUSTICIA_MAX ?? 0, jEsc = d.par.P_JUSTICIA_ESCALA || 2000;
      const justicia = jMax * Math.tanh(pagoRicos / jEsc);
      const ingMedio = (G.todos && G.todos.ingreso) || 16387, ric = G.rentas_altas;
      if (Math.abs(justicia) > 1e-6) for (const g of prin) {
        const f = Math.min(JUSTICIA_TOPE, ingMedio / G[g.id].ingreso);
        const sinRicos = 1 - Math.min(1, ric ? (CAPAS.rentas_altas[g.id] || 0) * ric.personas / g.personas : 0);
        g.justicia = justicia * f * sinRicos;
        g.z += g.justicia;
      }
      // La saturación se aplica al final, a todo lo que siente cada grupo
      for (const g of prin) g.sat = satDe(g.z);
      const tot = prin.reduce((a, g) => a + g.personas, 0);
      let total = prin.reduce((a, g) => a + g.sat * g.personas, 0) / tot;
      // Grupo muy enfadado — si un grupo baja de P_PROTESTA_UMBRAL, protestas y huelgas restan al total (P_PROTESTA × lo que baja de ahí, según su peso)
      const S0 = d.par.P_PROTESTA_UMBRAL ?? 30, kP = d.par.P_PROTESTA ?? 1;
      const pMax = d.par.P_PROTESTA_MAX ?? 60; // se mide sin saturar: cuanto más se hunde un grupo, más protesta (con tope)
      const protesta = kP * prin.reduce((a, g) => a + Math.min(pMax, Math.max(0, S0 - (ini + g.z))) * g.personas, 0) / tot;
      total -= protesta;
      const c = cuentas();
      const umbral = Math.max(d.par.P_LIM_DEF ?? 3, B.def);
      const penal = Math.max(0, (defEco ?? c.def) - umbral) * (d.par.P_PEN_DEFICIT ?? 2);
      total = Math.max(0, Math.min(100, total - penal));
      const jTotal = prin.reduce((a, g) => a + (g.justicia || 0) * g.personas, 0) / tot;
      return { total, prin, capas: capas.filter(c => !G[c.id].oculta), penal, pagoRicos, justicia: jTotal, protesta };
    }

    function foto() { return JSON.stringify({ pct: st.pct, pts: st.pts }); }
    function marcar() { hist.push(foto()); if (hist.length > 200) hist.shift(); }
    function setPct(id, v, sinHist) {
      if (BLOQUEADAS[id]) return;
      v = Math.max(-100, Math.min(100, Math.round(v * 10) / 10));
      if (!sinHist) marcar();
      if (v) st.pct[id] = v; else delete st.pct[id];
    }
    function tipoActual(tid) {
      const t = d.tramos.find(x => x.id === tid);
      return t ? t.tipoImp : tiposPartida[tid];
    }
    function setPts(tid, v, sinHist) {
      const base = tipoActual(tid) || 0;
      v = Math.max(-base, Math.min(15, Math.round(v * 10) / 10));
      if (!sinHist) marcar();
      if (v) st.pts[tid] = v; else delete st.pts[tid];
    }
    function deshacer() { if (!hist.length) return false; const s = JSON.parse(hist.pop()); st.pct = s.pct; st.pts = s.pts; return true; }
    function reiniciar() { marcar(); st.pct = {}; st.pts = {}; }

    // Escala de 1.000 €
    function de1000(m, total) {
      const v = m / (total || B.G) * 1000;
      const a = Math.abs(v);
      if (a >= 1) return { v, txt: fmt(v, a < 10 ? 2 : 0) + ' €' };
      if (a * 100 >= 1) { const c = Math.round(v * 100); return { v, txt: fmt(c, 0) + (Math.abs(c) === 1 ? ' céntimo' : ' céntimos') }; }
      return { v, txt: 'menos de 1 céntimo' };
    }

    return {
      d, st, B, ef, efReal, cuentas, cuentasSinEventos, deuda5, apoyo, setPct, setPts, deshacer, reiniciar, de1000, esIngreso, tipoActual, tiposPartida,
      bloqueada: id => BLOQUEADAS[id] || null, hayHist: () => hist.length > 0, limpiarHist: () => { hist.length = 0; },
      // «Aplicar cambio»: el historial guarda el cambio entero como un solo paso; «Descartar» vuelve a como estaba
      histLen: () => hist.length,
      recortarHist: (n, f) => { hist.length = Math.min(hist.length, n); hist.push(f); if (hist.length > 200) hist.shift(); },
      volverA: (f, n) => { const s = JSON.parse(f); st.pct = s.pct; st.pts = s.pts; hist.length = Math.min(hist.length, n); }, foto, tramosDe, deltaTramos, deltaTramo, deltaTipo, socPendiente
    };
  }

  // ---------- Formato de números (estilo español: 1.234,5) ----------
  function fmt(x, dec) {
    dec = dec || 0;
    const neg = x < 0 && Math.abs(x) >= 0.5 * Math.pow(10, -dec);
    let [e, f] = Math.abs(x).toFixed(dec).split('.');
    e = e.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (neg ? '−' : '') + e + (f ? ',' + f : '');
  }
  function millones(m, conSigno) {
    const a = Math.abs(m), s = conSigno ? (m > 0 ? '+' : m < 0 ? '−' : '') : (m < 0 ? '−' : '');
    if (a >= 100) return s + fmt(a, 0) + ' M€';
    if (a >= 1) return s + fmt(a, 1) + ' M€';
    if (a >= 0.001) return s + fmt(a * 1000, 0) + ' mil €';
    return s + '0 €';
  }

  window.Motor = { cargar, nuevo, fmt, millones, parseCSV };
})();
