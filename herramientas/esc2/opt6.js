async ([modo, cfg]) => {
  const d = await Motor.cargar('datos/'); if (cfg.k != null) { d.par.P_FUNC_MULT = cfg.k; d.par.P_FUNC_UMBRAL = cfg.u ?? .25; }
  const eco = modo !== 'basico';
  const J0 = Motor.nuevo(d); J0.st.avanzado = eco;
  const c0 = J0.cuentas(); const base = { c: c0, d5: J0.deuda5(c0) };
  const hijos = id => d.hijos[id] || [];
  const desc = id => { const o = []; const p = [...hijos(id)]; while (p.length) { const x = p.pop(); o.push(x); p.push(...hijos(x)); } return o; };
  const PENS = ['F10.2.JUB','F10.2.CLPAS','F10.2.MIN','F10.2.NOCONT','F10.3.VIUD','F10.3.ORF','F10.3.FAM','F10.1.IP','F10.1.NOCONT'];
  const expand = ids => ids.flatMap(i => i === 'PENSIONES' ? PENS : [i]).flatMap(i => [i, ...desc(i)]);
  const impuestos = ['I01','I02','I03','I04'].filter(x => d.P[x]);
  const gob = (d.D.find(x => x.id === 'F02.D.GOB') || { imp: 0 }).imp;
  function evalua(J) {
    const c = J.cuentas(); let ap = J.apoyo();
    const presion = (d.par.P_PRESION_ES || 0) + impuestos.reduce((a, x) => a + J.efReal(x) - d.P[x].imp, 0) / d.pib * 100;
    const r = { def: c.def, saldo: c.saldo, deuda5: J.deuda5(c).slice(-1)[0].pct, presion, apoyo: ap.total, apoyoMin: ap.total };
    if (eco) {
      const e = Economia.calcular(J, d, base, cfg.opc || {});
      ap = J.apoyo(e.def1); r.def = e.def1; r.saldo = e.saldo1; r.deuda5 = e.d5[e.d5.length - 1].pct; r.def5 = e.def5;
      const pen = e.pen.length ? e.pen[e.pen.length - 1] : 0;
      r.apoyo = Math.max(0, ap.total - pen); r.apoyoMin = Math.max(0, ap.total - Math.max(0, ...e.pen, 0));
    }
    return r;
  }
  const nuevo = () => { const J = Motor.nuevo(d, { pct: { ...(cfg.pct || {}) }, pts: { ...(cfg.pts || {}) } }); J.st.avanzado = eco; return J; };
  if (cfg.solo) { const J = nuevo(); return { base: base.c.def, r: evalua(J) }; }
  // palancas
  const fijas = new Set(expand(cfg.fijas || []));
  const noBajar = new Set(expand(cfg.noBajar || []));
  const lev = [];
  if (!cfg.soloImpuestos) for (const id in d.P) {
    if (d.raizDe[id] !== 'GASTO' || hijos(id).length || fijas.has(id) || noBajar.has(id)) continue;
    if (J0.bloqueada && J0.bloqueada(id)) continue;
    if (/^F01\.7|INT/.test(id)) continue;
    const imp = d.P[id].imp; if (imp < 50) continue;
    lev.push({ id, k: 'pct', step: -Math.min(100, 1000 / imp * 100), min: -100 });
  }
  if (!cfg.sinImpuestos) {
    for (const t of d.tramos) if (!fijas.has(t.id)) lev.push({ id: t.id, k: 'pts', step: Math.max(.25, Math.min(2, 1000 / (t.imp / 100))), max: 15 });
    for (const id of ['I01.IS', 'I04.EMP', 'I04.TRAB', 'I04.AUT']) lev.push({ id, k: 'pts', step: .5, max: 10 });
    for (const id in d.P) {
      if (d.raizDe[id] !== 'INGRESO' || hijos(id).length || !/^I0[23]/.test(id)) continue;
      if (d.tramos.some(t => t.pid === id)) continue;
      lev.push({ id, k: 'pct', step: Math.min(50, 1000 / d.P[id].imp * 100), max: 100 });
    }
  }
  const J = nuevo();
  const met = r => cfg.metrica === 'presion' ? r.presion : cfg.metrica === 'saldo' ? r.saldo / d.pib * 100 : cfg.metrica === 'deuda5' ? -r.deuda5 : -r.def;
  const objetivo = cfg.objetivo === 'inicial' ? -base.c.def : cfg.objetivo; // en la escala de met
  const apo = r => cfg.apoyoMin ? r.apoyoMin : r.apoyo;
  let cur = evalua(J), pasos = 0;
  const usado = {};
  while (met(cur) < objetivo && pasos < 400) {
    let best = null;
    for (const L of lev) {
      const st = L.k === 'pct' ? J.st.pct : J.st.pts; const v0 = st[L.id] || 0;
      let v1 = v0 + L.step; if (L.min != null) v1 = Math.max(L.min, v1); if (L.max != null) v1 = Math.min(L.max, v1);
      if (v1 === v0) continue;
      if (v1) st[L.id] = v1; else delete st[L.id];
      const r = evalua(J);
      if (v0) st[L.id] = v0; else delete st[L.id];
      const g = met(r) - met(cur); if (g <= 1e-9) continue;
      const loss = apo(cur) - apo(r);
      const score = loss <= 0 ? 1e9 + g : g / loss;
      if (!best || score > best.score) best = { L, v1, r, score };
    }
    if (!best) break;
    const st = best.L.k === 'pct' ? J.st.pct : J.st.pts; st[best.L.id] = best.v1; cur = best.r; pasos++;
    usado[best.L.id] = best.v1;
  }

  // FASE 2 (N11 B): gastar más sin que el déficit supere el inicial ni la presión baje del objetivo
  if (cfg.fase2) {
    const defMax = base.c.def + 1e-9;
    const subeG = [];
    for (const id in d.P) {
      if (d.raizDe[id] !== 'GASTO' || hijos(id).length) continue;
      if (/^F01\.7|INT/.test(id)) continue;
      if (fijas.has(id)) continue;
      const imp = d.P[id].imp; if (imp < 1500) continue;
      subeG.push({ id, k: 'pct', step: Math.min(10, 2000 / imp * 100), max: 50 });
    }
    const impL = lev.filter(L => L.k === 'pts' || (L.max != null && L.max > 0) || (d.P[L.id] && d.P[L.id].imp >= 2000));
    const setv = (L, v) => { const st = L.k === 'pct' ? J.st.pct : J.st.pts; if (v) st[L.id] = v; else delete st[L.id]; };
    const getv = L => (L.k === 'pct' ? J.st.pct : J.st.pts)[L.id] || 0;
    let it = 0;
    while (it++ < 300) {
      let best = null;
      for (const G of subeG) {
        const g0 = getv(G); const g1 = Math.min(G.max, g0 + G.step); if (g1 === g0) continue;
        setv(G, g1);
        const changed = [[G, g0]];
        let r = evalua(J), guard = 0;
        // financiar con impuestos hasta volver al déficit inicial
        while ((cfg.metrica === 'presion' ? r.def > defMax : met(r) < objetivo) && guard++ < 40) {
          let bt = null;
          for (const L of impL) {
            if (L.id === G.id) continue;
            const v0 = getv(L); let v1 = v0 + L.step; if (L.max != null) v1 = Math.min(L.max, v1); if (v1 === v0) continue;
            setv(L, v1); const r2 = evalua(J); setv(L, v0);
            const dd = cfg.metrica === 'presion' ? r.def - r2.def : met(r2) - met(r); if (dd <= 1e-9) continue;
            const sc = dd / Math.max(1e-6, apo(r) - apo(r2) + 1e-6);
            if (!bt || sc > bt.sc) bt = { L, v0, v1, sc };
          }
          if (!bt) break;
          setv(bt.L, bt.v1); changed.push([bt.L, bt.v0]); r = evalua(J);
        }
        const fact = cfg.metrica === 'presion' ? (r.def <= defMax && r.presion >= objetivo) : met(r) >= objetivo;
        const ok = fact && apo(r) > apo(cur) + 1e-6;
        if (ok && (!best || apo(r) > apo(best.r))) best = { r, sets: changed.map(([L]) => [L, getv(L)]) };
        if (false)
        if (ok && (!best || r.apoyo > best.r.apoyo)) best = { r, sets: changed.map(([L]) => [L, getv(L)]) };
        for (const [L, v0] of changed.reverse()) setv(L, v0);
      }
      if (!best) break;
      for (const [L, v] of best.sets) { setv(L, v); usado[L.id] = v; }
      cur = best.r; pasos++;
    }
  }
  const top = Object.entries(usado).map(([id, v]) => [id, Math.round(v * 10) / 10, d.P[id] ? d.P[id].nombre.slice(0, 40) : id]);
  return { ok: met(cur) >= objetivo, r: cur, pasos, top: top, base: base.c.def };
}
