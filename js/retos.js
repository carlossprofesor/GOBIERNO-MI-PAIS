/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* Retos de «Gobierno mi país»: lee la pestaña Niveles y evalúa las estrellas.
   Sin nada de pantalla. Las condiciones se escriben en la hoja con un lenguaje sencillo
   (ver la leyenda de la pestaña Niveles): «deficit <= 1 y apoyo >= 45», «no_sube(INGRESO)»… */
(function () {
  'use strict';
  const PENSIONES = ['F10.2.JUB', 'F10.2.CLPAS', 'F10.2.MIN', 'F10.2.NOCONT', 'F10.3.VIUD', 'F10.3.ORF', 'F10.3.FAM', 'F10.1.IP', 'F10.1.NOCONT'];

  function num(x) { const n = Number(String(x).replace(',', '.')); return isFinite(n) ? n : null; }

  // ---------- Leer los retos ----------
  function preparar(d) {
    return d.niveles.map(r => {
      const reto = {
        id: r.id, orden: num(r.orden), nombre: r.nombre, texto: r.texto_reto, avanzado: r.dificultad === 'solo_avanzado', anios: num(r['años']) || 1,
        cambios: [], pregunta: null,
        reglas: { todoFija: false, libres: new Set(), fijas: new Set(), noSubir: new Set(), noBajar: new Set() },
        estrellas: [r.estrella_1, r.estrella_2, r.estrella_3],
        textoEstrellas: (r.texto_estrellas || '').split(/★+/).map(s => s.trim()).filter(Boolean),
        final: r.ficha_final, cifra: num(r.cifra_clave), cifraQue: r.cifra_clave_que_es
      };
      const cel = r.cambios_iniciales || '';
      const puntos = /\(puntos\)/.test(cel);
      for (let parte of cel.split(';')) {
        parte = parte.trim();
        if (!parte) continue;
        if (parte.startsWith('pregunta_inicial:')) {
          const t = parte.slice('pregunta_inicial:'.length).trim();
          const m = t.match(/^(.*?\?)\s*\(([^)]*)\)\.?\s*(?:Correcta:\s*(.+))?$/);
          if (m) reto.pregunta = { texto: m[1].trim(), opciones: m[2].split('/').map(s => s.trim()), correcta: (m[3] || '').trim() };
          continue;
        }
        const m = parte.match(/^([A-Z][A-Z0-9.]*)\s+([+-])\s*([A-Z_0-9.,]+)\s*(%|\(puntos\))?/);
        if (!m) continue;
        let v = m[3].startsWith('P_') ? d.par[m[3]] : num(m[3]);
        if (v == null) continue;
        if (m[2] === '-') v = -v;
        const ids = m[1] === 'PENSIONES' ? PENSIONES : [m[1]];
        for (const id of ids) {
          const esTramo = d.tramos.some(t => t.id === id);
          if (!d.P[id] && !esTramo) continue;
          reto.cambios.push({ id, v, pts: puntos || esTramo });
        }
      }
      for (let parte of (r.bloqueadas || '').split(';')) {
        const [id, modo] = parte.trim().split(':').map(s => s && s.trim());
        if (!id || !modo) continue;
        if (id === 'TODO' && modo === 'fija') { reto.reglas.todoFija = true; continue; }
        const ids = id === 'PENSIONES' ? PENSIONES : [id];
        const dest = { libre: 'libres', fija: 'fijas', no_subir: 'noSubir', no_bajar: 'noBajar' }[modo];
        if (dest) ids.forEach(x => reto.reglas[dest].add(x));
      }
      return reto;
    }).sort((a, b) => a.orden - b.orden);
  }

  // ---------- Árbol: antepasados y descendientes (los tramos cuelgan de su impuesto) ----------
  function arbol(d) {
    const padreDe = id => { if (d.P[id]) return d.P[id].padre; const t = d.tramos.find(x => x.id === id); return t ? t.pid : null; };
    const anc = id => { const a = []; let x = padreDe(id); while (x) { a.push(x); x = padreDe(x); } return a; };
    const desc = id => { const out = []; const pila = [...(d.hijos[id] || [])]; while (pila.length) { const x = pila.pop(); out.push(x); pila.push(...(d.hijos[x] || [])); } return out; };
    return { anc, desc };
  }

  // ---------- Reglas de bloqueo de un reto ----------
  function reglas(d, reto) {
    const { anc } = arbol(d), R = reto.reglas;
    const toca = (id, set) => set.has(id) || anc(id).some(a => set.has(a)) || [...set].some(x => anc(x).includes(id));
    return {
      // devuelve un texto si la partida está bloqueada; null si se puede tocar
      bloqueo(id) {
        if (R.todoFija) {
          const libre = R.libres.has(id) || anc(id).some(a => R.libres.has(a));
          return libre ? null : 'En este reto solo puedes tocar las partidas del reto.';
        }
        if (toca(id, R.fijas)) return 'Esta partida está fijada por el reto.';
        return null;
      },
      // límites del cambio (en % o en puntos): solo subir, solo bajar o libre
      limites(id) {
        const noSubir = toca(id, R.noSubir), noBajar = toca(id, R.noBajar);
        return { min: noBajar ? 0 : -Infinity, max: noSubir ? 0 : Infinity, noSubir, noBajar };
      },
      // partidas que el alumno puede tocar (para «ha abierto las fichas»)
      libres: () => [...R.libres]
    };
  }

  // ---------- Valores que se usan en las condiciones ----------
  function contexto(J, d, base, extra) {
    const c = J.cuentas(), d5 = J.deuda5(c), ap = J.apoyo();
    const { anc, desc } = arbol(d);
    const impuestos = ['I01', 'I02', 'I03', 'I04'].filter(x => d.P[x]);
    const presion = (d.par.P_PRESION_ES || 0) + impuestos.reduce((a, x) => a + J.efReal(x) - d.P[x].imp, 0) / d.pib * 100;
    const gob = (d.D.find(x => x.id === 'F02.D.GOB') || { imp: 0 }).imp;
    const defensa = (gob + (d.P.F02 ? J.efReal('F02') - d.P.F02.imp : 0)) / d.pib * 100;
    const cambio = (id, signo) => {
      const ids = id === 'PENSIONES' ? PENSIONES : [id];
      return ids.some(i => {
        const nodos = [i, ...desc(i), ...anc(i)];
        const tr = d.tramos.filter(t => nodos.includes(t.pid)).map(t => t.id);
        return nodos.concat(tr).some(n => (signo > 0 ? (J.st.pct[n] || 0) > 0 || (J.st.pts[n] || 0) > 0 : (J.st.pct[n] || 0) < 0 || (J.st.pts[n] || 0) < 0));
      });
    };
    // En modo avanzado, la app pasa en extra.eco las cifras con los efectos en la economía
    const eco = extra && extra.eco;
    return {
      v: {
        deficit: eco ? eco.def : c.def, deficit_inicial: base.c.def, deficit_5: eco ? eco.def5 : c.def, saldo: eco ? eco.saldo : c.saldo,
        deuda_5: eco ? eco.deuda5 : d5[d5.length - 1].pct, apoyo: eco ? eco.apoyo : ap.total, apoyo_min: eco ? eco.apoyoMin : ap.total,
        presion, defensa_otan: defensa, recauda_mas: J.efReal('INGRESO') - d.P.INGRESO.imp
      },
      f: {
        importe: id => J.efReal(id),
        sube_puntos: id => Math.max(0, J.st.pts[id] || 0),
        no_sube: id => !cambio(id, 1),
        no_baja: id => !cambio(id, -1)
      },
      flags: Object.assign({ ha_abierto_fichas: false, acierta_pregunta_inicial: false, receta_elegida: false, años_jugados: 0, recetas_probadas: 0 }, extra || {}),
      par: d.par
    };
  }

  // ---------- Evaluar una condición ----------
  function valor(expr, ctx) {
    return expr.split(/\s+\+\s+/).reduce((a, t) => {
      t = t.trim();
      let m;
      if ((m = t.match(/^(importe|sube_puntos)\(([^)]+)\)$/))) return a + ctx.f[m[1]](m[2].trim());
      if (/^P_[A-Z0-9_]+$/.test(t)) { if (ctx.par[t] == null) throw new Error('Parámetro desconocido: ' + t); return a + ctx.par[t]; }
      if (t in ctx.v) return a + ctx.v[t];
      if (t in ctx.flags && typeof ctx.flags[t] === 'number') return a + ctx.flags[t];
      const n = num(t);
      if (n == null) throw new Error('No entiendo «' + t + '»');
      return a + n;
    }, 0);
  }
  function cumple(cond, ctx, previas) {
    if (!cond) return false;
    // «o» une alternativas; dentro de cada una, «y» une condiciones que se tienen que cumplir todas
    return cond.split(/\s+o\s+/).some(alt => alt.split(/\s+y\s+/).every(at => {
      at = at.trim();
      let m;
      if ((m = at.match(/^estrella_(\d)$/))) return !!previas[+m[1] - 1];
      if ((m = at.match(/^(no_sube|no_baja)\(([^)]+)\)$/))) return ctx.f[m[1]](m[2].trim());
      if (at in ctx.flags && typeof ctx.flags[at] === 'boolean') return ctx.flags[at];
      if ((m = at.match(/^(.+?)\s*(<=|>=|<|>|=)\s*(.+)$/))) {
        const a = valor(m[1], ctx), b = valor(m[3], ctx), e = 1e-6;
        return { '<=': a <= b + e, '>=': a >= b - e, '<': a < b - e, '>': a > b + e, '=': Math.abs(a - b) < 1e-4 }[m[2]];
      }
      throw new Error('Condición desconocida: ' + at);
    }));
  }
  // Estrellas: cada una exige las anteriores
  function evaluar(reto, J, d, base, extra) {
    const ctx = contexto(J, d, base, extra);
    const s = [];
    for (let i = 0; i < 3; i++) s[i] = (i === 0 || s[i - 1]) && cumple(reto.estrellas[i], ctx, s);
    return s;
  }

  window.Retos = { preparar, reglas, evaluar, contexto, cumple, PENSIONES };
})();
