/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* «Gobierno mi país» · Prototipo de la fase 1: cinco pantallas con datos reales.
   Pantallas: #inicio · #avatar · #resumen · #panel (gastos) · #ficha/ID · #resultados
   La lógica económica está en motor.js; aquí solo hay presentación. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { fmt, millones } = Motor;
  const I = (n, t, c) => Iconos.icono(n, t, c);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sinTildes = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  // ---------- Guardado en el dispositivo (solo en este navegador) ----------
  const LS = {
    get(k, def) { try { const v = localStorage.getItem('gmp.' + k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
    set(k, v) { try { localStorage.setItem('gmp.' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };
  const CFG_DEF = { estilo: 6, piel: 2, pelo: null, cabeza: 'nada', gafas: false };
  // perfil = { pj: personaje ilustrado (ver personaje.js), nick }
  let perfil = LS.get('perfil', null);
  if (perfil) perfil = { pj: Personaje.arregla(perfil.pj), nick: String(perfil.nick || 'Ministerio').slice(0, 30) };
  const ajustes = LS.get('ajustes', { anim: true });
  const visitas = new Set(LS.get('visitas', []));
  let D, J, RETOS = [], RETO = null, BASE_RETO, EVENTO = LS.get('evento', null);
  let DIF = LS.get('dificultad', 'basico');
  const NOMBRE_DIF = { basico: 'Básico', avanzado: 'Economista', eventos: 'Imprevistos' };
  // Los tres modos de juego (nombres elegidos por Carlos). La voz de cada tarjeta es «modo-<clave>».
  const MODOS = {
    basico: { lema: 'Solo las cuentas', ic: 'balanza', voz: 'modo-basico', ideas: [
      'Decides cuánto se gasta y cuánto se cobra de impuestos.',
      'Ves al momento el déficit, la deuda dentro de 5 años y el apoyo de la gente.',
      'Las cuentas son directas: si gastas 1.000 millones más, el déficit sube 1.000 millones.'] },
    avanzado: { lema: 'Tus decisiones mueven la economía', ic: 'subida', voz: 'modo-economista', ideas: [
      'Todo lo de Básico y, además, el PIB, el empleo y los precios.',
      'Gastar más o bajar impuestos anima la economía; recortar o subir impuestos la frena.',
      'Las cuentas se corrigen solas y los impuestos no se pueden subir sin límite.'] },
    eventos: { lema: 'Y además, pasan cosas', ic: 'alerta', voz: 'modo-imprevistos', ideas: [
      'Todo lo de Economista y, además, una noticia de última hora en cada partida.',
      'Son hechos reales: guerras, crisis, pandemias, DANA, fondos europeos…',
      'Tú eliges cómo responder, y eso cambia tus cuentas.'] }
  };
  const progreso = LS.get('progreso', {});
  const app = $('#app');
  const reducido = () => !ajustes.anim || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const yo = () => perfil || { pj: Personaje.DEF, nick: 'Ministerio' };

  // ---------- Ilustraciones (Google Flow) ----------
  // Cuando una ilustración esté en assets/ilustraciones/, se añade su nombre a ILUS_LISTAS (desde el 11-12-2026 están todas).
  // Qué ilustración lleva cada partida (las hijas usan la de su madre si no tienen una propia; decidido por Claude)
  const ILUS = { F10: 'cat-proteccion-social', 'F10.2': 'cat-pensiones', 'F10.2.CLPAS': 'cat-pensionistas', 'F10.3': 'cat-pensionistas',
    'F10.1': 'cat-trabajadores', 'F10.5': 'cat-trabajadores', 'F10.4': 'cat-familias', 'F10.6': 'cat-vivienda',
    F07: 'cat-sanidad', F09: 'cat-educacion', 'F09.2': 'cat-estudiantes', 'F09.3': 'cat-estudiantes', 'F09.4': 'cat-estudiantes', 'F09.5': 'cat-estudiantes',
    F04: 'cat-economia', 'F04.1': 'cat-empresas', 'F04.5': 'cat-transporte', 'F04.7': 'cat-empresas', F01: 'cat-gobierno',
    INT: 'cat-deuda', F03: 'cat-seguridad', F08: 'cat-cultura', F05: 'cat-medio-ambiente', F02: 'cat-defensa', F06: 'cat-vivienda',
    I01: 'cat-impuestos', 'I01.IS': 'cat-empresas', I02: 'cat-impuestos', I03: 'cat-impuestos', I04: 'cat-trabajadores', 'I04.EMP': 'cat-empresas', 'I04.AUT': 'cat-empresas', I05: 'cat-impuestos' };
  const ILUS_LISTAS = new Set(['cat-educacion', 'cat-estudiantes', 'cat-familias', 'cat-trabajadores', 'cat-empresas', 'cat-economia', 'cat-medio-ambiente',
    'cat-cultura', 'cat-transporte', 'cat-vivienda', 'cat-seguridad', 'cat-defensa', 'cat-proteccion-social', 'cat-pensionistas', 'cat-pensiones', 'cat-sanidad',
    'cat-impuestos', 'cat-gobierno', 'cat-deuda',
    'evento-ucrania', 'evento-crisis-petroleo', 'evento-aranceles', 'evento-bce', 'evento-crisis-financiera', 'evento-covid', 'evento-dana',
    'evento-volcan', 'evento-cayucos', 'evento-fondos-europeos', 'evento-recaudacion', 'evento-chips', 'evento-cliente']);
  // Sube por el árbol hasta encontrar una ilustración que ya esté hecha
  function ilustracion(id) {
    for (let x = id; x; x = D.P[x] && D.P[x].padre) if (ILUS[x] && ILUS_LISTAS.has(ILUS[x])) return `assets/ilustraciones/${ILUS[x]}.webp`;
    return null;
  }

  // ---------- «Equivale a…» (costes medios de la pestaña Parámetros) ----------
  const EQUIV = {
    F07: { par: 'P_EQ_SANIDAD', txt: 'sueldos de trabajadores de la sanidad pública', ico: 'F07' },
    F09: { par: 'P_EQ_EDUCACION', txt: 'sueldos de trabajadores de la educación pública', ico: 'F09' },
    'F10.2': { par: 'P_EQ_PENSION', txt: 'pensiones medias de jubilación durante un año', ico: 'pension' },
    'F10.2.JUB': { par: 'P_EQ_PENSION', txt: 'pensiones medias de jubilación durante un año', ico: 'pension' }
  };

  // ---------- Caras de los grupos de población ----------
  const CARAS = {
    pensionistas: { estilo: 0, piel: 1, pelo: 6, gafas: true },
    trabajadores_privado: { estilo: 4, piel: 2, cabeza: 'gorra' },
    empleados_publicos: { estilo: 1, piel: 0 },
    autonomos: { estilo: 6, piel: 4 },
    parados: { estilo: 5, piel: 3 },
    estudiantes: { estilo: 10, piel: 2 },
    otros: { estilo: 7, piel: 5, cabeza: 'sombrero' }
  };
  // Caras dibujadas en SVG: solo para los grupos de población (hasta que tengan sus ilustraciones)
  const cara = (cfg, expr) => Avatar.svg(cfg, expr, { anim: false }).replace('viewBox="0 0 200 222"', 'viewBox="40 22 120 124"');
  const exprDe = sat => sat >= 52.5 ? 'contento' : sat <= 47.5 ? 'preocupado' : 'normal';

  // ---------- Utilidades visuales ----------
  function contar(el, a, b, f, ms) {
    if (!el) return;
    if (reducido() || a === b || a == null) { el.textContent = f(b); return; }
    const t0 = performance.now(); ms = ms || 650;
    const paso = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); el.textContent = f(a + (b - a) * e); if (k < 1) requestAnimationFrame(paso); };
    requestAnimationFrame(paso);
  }
  function fijar(el, v, f) { if (!el) return; const a = el._v; el._v = v; contar(el, a, v, f); }
  function barras(root) {
    requestAnimationFrame(() => requestAnimationFrame(() => $$('[data-w]', root).forEach(i => { i.style.width = Math.max(0, Math.min(100, +i.dataset.w)) + '%'; })));
  }
  function aviso(txt, ico, op) {
    if (ico === 'candado') Sonido.efecto('bloqueado');
    $$('.toast').forEach(t => t.remove());
    const t = document.createElement('div');
    t.className = 'toast' + (op && op.boton ? ' con-boton' : ''); t.setAttribute('role', 'status');
    t.innerHTML = I(ico || 'info', 20) + `<span>${esc(txt)}</span>` + (op && op.boton ? `<button class="toast-btn">${esc(op.boton)}</button>` : '');
    if (op && op.boton) t.querySelector('button').addEventListener('click', () => { t.remove(); op.accion(); });
    document.body.appendChild(t);
    setTimeout(() => t.remove(), op && op.boton ? 6000 : 2700);
  }
  const pct1 = v => fmt(v, 1) + ' %';
  const pctTxt = p => (p > 0 ? '+' : p < 0 ? '−' : '') + fmt(Math.abs(p), p % 1 ? 1 : 0) + ' %';
  const signo = (v, f) => (v > 0 ? '+' : v < 0 ? '−' : '±') + f(Math.abs(v));

  // ---------- Estado del juego ----------
  function estado() {
    let c = J.cuentas(), d5 = J.deuda5(c), ap = J.apoyo();
    const ef = efectosEvento();
    if (ef && Object.keys(ef.apoyo).length) ap = ajustarApoyo(ap, ef.apoyo);
    const e = { c, d5, deuda: d5[d5.length - 1].pct, ap };
    if (DIF !== 'basico' && BASE) {
      const crisis = RETO && RETO.r.avanzado;
      // Una noticia que hunde el PIB más de P_CRISIS_UMBRAL % se trata como una crisis (el gasto mueve más y deja más cicatrices)
      const shockEv = ef ? ef.pib : 0, umbralCrisis = (D.par.P_CRISIS_UMBRAL ?? 1) / 100 * D.pib;
      const eco = Economia.calcular(J, D, BASE, { recesion: !!crisis || shockEv <= -umbralCrisis, shock: shockEv + (crisis ? -0.03 * D.pib : 0), rescate: ef ? ef.rescate : 0 });
      e.c = Object.assign({}, c, { def: eco.def1, saldo: eco.saldo1 });
      e.d5 = eco.d5; e.deuda = eco.d5[eco.d5.length - 1].pct; e.eco = eco;
      // El castigo por déficit, con el déficit que ve el alumno (con los efectos en la economía)
      let apE = J.apoyo(eco.def1);
      if (ef && Object.keys(ef.apoyo).length) apE = ajustarApoyo(apE, ef.apoyo);
      e.ap = apE;
      const pen = eco.pen.length ? eco.pen[eco.pen.length - 1] : 0;
      if (pen) e.ap = Object.assign({}, e.ap, { total: Math.max(0, e.ap.total - pen) });
      e.apoyoMin = Math.max(0, apE.total - Math.max(0, ...eco.pen, 0));
      e.efEco = eco.saldo1 - c.saldo;   // lo que cambian las cuentas por la economía: recaudación, progresividad en frío y paro
    }
    return e;
  }
  // Suma a la satisfacción de cada grupo los puntos de un evento («apoyo todos +3»)
  function ajustarApoyo(ap, deltas) {
    const prin = ap.prin.map(g => {
      const dlt = (deltas[g.id] || 0) + (deltas.todos || 0);
      return dlt ? Object.assign({}, g, { sat: Math.max(0, Math.min(100, g.sat + dlt)) }) : g;
    });
    const tot = prin.reduce((a, g) => a + g.personas, 0);
    const total = Math.max(0, Math.min(100, prin.reduce((a, g) => a + g.sat * g.personas, 0) / tot - (ap.penal || 0) - (ap.protesta || 0)));
    return Object.assign({}, ap, { prin, total });
  }
  let BASE;
  function hayCambios() { return Object.keys(J.st.pct).length + Object.keys(J.st.pts).length > 0; }
  function guardar() { LS.set('juego', { pct: J.st.pct, pts: J.st.pts }); }
  function animo(e) {
    if (e.ap.total < 42 || e.c.def > 5) return 'preocupado';
    if (e.ap.total >= 50 && e.c.def <= BASE.c.def + 0.001 && hayCambios()) return 'contento';
    if (e.ap.total >= 53) return 'contento';
    return 'normal';
  }
  function simular(cambios, fn) {
    const bk = { pct: { ...J.st.pct }, pts: { ...J.st.pts } };
    try { for (const k in cambios) { if (cambios[k]) J.st.pct[k] = cambios[k]; else delete J.st.pct[k]; } return fn(); }
    finally { J.st.pct = bk.pct; J.st.pts = bk.pts; }
  }

  // =====================================================================
  //  HUD (indicadores permanentes)
  // =====================================================================
  function hudHTML() {
    const p = yo();
    return `<header class="hud"><div class="contenedor">
  <div class="hud-fila">
    <button class="hud-yo" data-acc="menu" aria-label="Menú de tu partida: guardar, cargar, nueva partida o salir">
      <span class="hud-av-caja"><span class="hud-av" data-hud="av">${Personaje.cara(p.pj, 'normal')}</span><span class="hud-menu" aria-hidden="true">${I('menu', 12)}</span></span>
      <span><small>Ministerio de Hacienda</small><b>${esc(p.nick)}</b></span>
    </button>
    <div class="hud-botones">
      <button class="btn-ico oscuro" data-acc="deshacer" title="Deshacer" aria-label="Deshacer el último cambio">${I('deshacer', 20)}</button>
      <button class="btn-ico oscuro" data-acc="reiniciar" title="Volver al presupuesto real" aria-label="Volver al presupuesto real">${I('reiniciar', 20)}</button>
      <button class="btn-ico oscuro" data-acc="buscar" title="¿Qué quieres cambiar?" aria-label="Buscar una partida">${I('lupa', 20)}</button>
    </div>
  </div>
  <div class="metros">
    <button class="metro" data-metro="def" aria-label="Déficit: ver detalle"><div class="m-et"><span data-hud="def-et">Déficit</span><small data-hud="def-d"></small></div><div class="m-val num"><span data-hud="def">–</span></div><div class="barra"><i data-hud="def-b"></i><b style="left:${3 / 8 * 100}%"></b></div></button>
    <button class="metro" data-metro="deuda" aria-label="Deuda: ver detalle"><div class="m-et"><span>Deuda en 5 años</span><small data-hud="deu-d"></small></div><div class="m-val num"><span data-hud="deu">–</span></div><div class="barra"><i data-hud="deu-b"></i><b style="left:${60 / 150 * 100}%"></b></div></button>
    <button class="metro" data-metro="apoyo" aria-label="Apoyo ciudadano: ver detalle"><div class="m-et"><span>Apoyo</span><small data-hud="apo-d"></small></div><div class="m-val num"><span data-hud="apo">–</span></div><div class="barra"><i data-hud="apo-b"></i><b style="left:50%"></b></div></button>
  </div>
  ${DIF !== 'basico' ? `<button class="eco-fila" data-acc="eco" aria-label="Efectos en la economía"><span>${I('subida', 15)} PIB <b class="num" data-hud="pib">–</b></span><span>${I('personas', 15)} Empleo <b class="num" data-hud="emp">–</b></span><span>${I('moneda', 15)} Precios <b class="num" data-hud="ipc">–</b></span></button>` : ''}
  ${EVENTO && EVENTO.opcion && tareaEvento() ? `<button class="tarea-ev" data-acc="evento-ver">${I('alerta', 16)}<span data-hud="tarea">–</span></button>` : ''}
  ${RETO ? `<div class="reto-barra"><button class="reto-info" data-acc="reto-info">${I('retos', 18)}<span><small>Reto ${RETO.r.orden}</small><b>${esc(RETO.r.nombre)}</b></span><span class="reto-est" data-hud="est">${[0, 1, 2].map(() => I('estrella', 16)).join('')}</span></button><button class="btn btn-oro reto-fin" data-acc="reto-fin">Terminar</button></div>` : ''}
</div></header>`;
  }
  let ultimoAnimo = null;
  function refrescarHUD(root, e) {
    const q = k => $(`[data-hud="${k}"]`, root);
    if (!q('def')) return;
    const dd = e.c.def - BASE.c.def, du = e.deuda - BASE.deuda, da = e.ap.total - BASE.ap.total;
    fijar(q('def'), Math.abs(e.c.def), pct1);
    q('def-et').textContent = e.c.def < 0 ? 'Superávit' : 'Déficit';
    fijar(q('deu'), e.deuda, pct1);
    fijar(q('apo'), e.ap.total, v => fmt(v, 0));
    const d = (el, v, malSiSube, dec) => {
      if (Math.abs(v) < Math.pow(10, -dec) / 2) { el.textContent = ''; el.className = ''; return; }
      el.textContent = (v > 0 ? '▲' : '▼') + fmt(Math.abs(v), dec);
      el.className = (v > 0) === malSiSube ? 'delta-sube' : 'delta-baja';
    };
    d(q('def-d'), dd, true, 1); d(q('deu-d'), du, true, 1); d(q('apo-d'), da, false, 0);
    q('def-b').style.width = Math.min(100, Math.max(0, e.c.def / 8 * 100)) + '%';
    q('def-b').style.setProperty('--c', e.c.def <= 3 ? 'var(--turquesa)' : 'var(--coral)');
    q('deu-b').style.width = Math.min(100, e.deuda / 150 * 100) + '%';
    q('deu-b').style.setProperty('--c', e.deuda <= 60 ? 'var(--turquesa)' : e.deuda <= BASE.deuda + .05 ? 'var(--naranja)' : 'var(--coral)');
    q('apo-b').style.width = e.ap.total + '%';
    q('apo-b').style.setProperty('--c', e.ap.total >= 50 ? 'var(--turquesa)' : e.ap.total >= 40 ? 'var(--dorado)' : 'var(--coral)');
    $$('.metro', root).forEach(m => {
      const k = m.dataset.metro, v = k === 'def' ? -dd : k === 'deuda' ? -du : da;
      m.classList.toggle('bien', v > 0.05); m.classList.toggle('mal', v < -0.05);
    });
    if (q('pib') && e.eco) {
      q('pib').textContent = (e.eco.dPIBpct >= 0 ? '+' : '−') + fmt(Math.abs(e.eco.dPIBpct), 2) + ' %';
      q('emp').textContent = (e.eco.empleos >= 0 ? '+' : '−') + fmt(Math.abs(e.eco.empleos), 0);
      q('ipc').textContent = (e.eco.ipc >= 0 ? '+' : '−') + fmt(Math.abs(e.eco.ipc), 1);
      q('pib').className = 'num ' + (e.eco.dPIBpct > 0.005 ? 'delta-baja' : e.eco.dPIBpct < -0.005 ? 'delta-sube' : '');
      q('emp').className = 'num ' + (e.eco.empleos > 0.5 ? 'delta-baja' : e.eco.empleos < -0.5 ? 'delta-sube' : '');
    }
    if (q('tarea')) q('tarea').textContent = textoTarea(e);
    const est = q('est');
    if (est && RETO) { const sR = estrellasReto(); $$('svg', est).forEach((x, i) => x.classList.toggle('on', !!sR[i])); }
    limitesSonido(e);
    const a = animo(e);
    if (a !== ultimoAnimo || !q('av').dataset.expr) { q('av').innerHTML = Personaje.cara(yo().pj, a); q('av').dataset.expr = a; ultimoAnimo = a; }
  }
  // Suena una alerta al pasar del 3 % de déficit o bajar de 50 de apoyo, y un acierto al volver
  let limPrev = null;
  function limitesSonido(e) {
    const ahora = { def: e.c.def <= 3, apo: e.ap.total >= 50 - 1e-9 };
    if (limPrev) {
      const peor = (limPrev.def && !ahora.def) || (limPrev.apo && !ahora.apo);
      const mejor = (!limPrev.def && ahora.def) || (!limPrev.apo && ahora.apo);
      if (peor) Sonido.efecto('alerta'); else if (mejor) Sonido.efecto('logro');
    }
    limPrev = ahora;
  }
  function metroInfo(k) {
    const e = estado();
    let h = '';
    if (k === 'def') {
      h = `<h2>Déficit</h2><p class="explica">Es lo que falta para pagar todo lo que se gasta en un año: <b>gastos menos ingresos</b>, medido en % del PIB (todo lo que produce el país). Las reglas europeas piden no pasar del <b>3 %</b>. El hueco se cubre pidiendo prestado, y eso hace crecer la deuda.</p>
      <div class="grid2"><div class="dato"><b>${pct1(BASE.c.def)}</b><small>Al empezar (el real)</small></div><div class="dato"><b>${pct1(e.c.def)}</b><small>Con tus decisiones</small></div>
      <div class="dato"><b>${millones(-e.c.saldo)}</b><small>${e.c.saldo < 0 ? 'Lo que falta este año' : 'Lo que sobra este año'}</small></div><div class="dato"><b>3 %</b><small>Límite de la UE</small></div></div>`;
    } else if (k === 'deuda') {
      h = `<h2>Deuda pública</h2><p class="explica">Es todo lo que deben las administraciones por haber pedido prestado año tras año, en % del PIB. Si cada año hay déficit, la deuda sigue alta; con superávit, baja. La UE pide no pasar del <b>60 %</b>.</p>
      <div class="grid2"><div class="dato"><b>${pct1(BASE.d5[0].pct)}</b><small>Deuda real al empezar</small></div><div class="dato"><b>${pct1(e.deuda)}</b><small>Dentro de 5 años con tus decisiones</small></div>
      <div class="dato"><b>${pct1(BASE.deuda)}</b><small>Dentro de 5 años sin cambiar nada</small></div><div class="dato"><b>60 %</b><small>Límite de la UE</small></div></div>
      <p class="nota">${I('info', 16)}<span>Cálculo simplificado: tu déficit se repite 5 años, con el crecimiento del PIB previsto y el interés medio de la deuda.</span></p>`;
    } else {
      h = `<h2>Apoyo ciudadano</h2><p class="explica">Indica, más o menos, qué parte de la población está contenta con tus decisiones.</p>
      <div class="grid2"><div class="dato"><b>${fmt(BASE.ap.total, 0)}</b><small>Al empezar</small></div><div class="dato"><b>${fmt(e.ap.total, 0)}</b><small>Ahora</small></div></div>
      <h3 class="sub-h">¿Cómo se calcula?</h3>
      <p class="explica">El apoyo es la media ponderada de lo contento que está cada grupo de gente (pensionistas, trabajadores, autónomos, parados, estudiantes…): cada grupo pesa según cuántas personas tiene. Todos empiezan en 50 y suben o bajan según lo que ganan o pierden con tus decisiones.</p>
      <div class="formula">Apoyo = media ponderada de los grupos − castigos</div>
      <p class="explica"><b>El juego lo afina por detrás</b>, como hacen los estudios de opinión, para que se parezca más a la realidad.</p>
      <details class="afina"><summary>Ver qué afina</summary><ul>
        <li><b>El bolsillo.</b> Cuenta cuántos euros gana o pierde cada persona del grupo, comparado con lo que cobra.</li>
        <li><b>Lo pequeño casi no se nota.</b> Un cambio de unos 7 € al mes apenas cambia la opinión.</li>
        <li><b>Duele más perder que ganar.</b> Que te suban un impuesto o te recorten algo enfada más de lo que alegra ganar lo mismo.</li>
        <li><b>Los impuestos que se ven molestan más.</b> El IRPF o las cotizaciones de la nómina se notan más que el IVA, que va escondido en el precio.</li>
        <li><b>Quien cobra una ayuda la nota mucho más.</b> Recortar el Ingreso Mínimo Vital enfada sobre todo a quien lo cobra.</li>
        <li><b>Hay un límite.</b> Quien ya está muy enfadado, o muy contento, no lo está mucho más.</li>
        <li><b>La justicia también cuenta.</b> A la gente le importa si el reparto le parece justo: quién paga más y quién recibe.</li>
        <li><b>Si un servicio deja de funcionar, lo nota todo el mundo.</b> Recortar más de una cuarta parte de una partida molesta a todos, aunque no la usen.</li>
        <li><b>Solidaridad.</b> Recortar ayudas a los más pobres molesta también a mucha gente que no las cobra.</li>
        <li><b>Protestas y huelgas.</b> Si un grupo queda muy enfadado, el apoyo total baja algo más.</li>
        <li><b>Déficit y deuda.</b> Si el déficit pasa del 3 % o la deuda no para de subir, la gente se preocupa y el apoyo baja.</li>
      </ul></details>
      ${actual && actual.r === 'resultados' ? '' : `<button class="btn btn-azul btn-ancho" data-ir="#resultados">${I('personas', 20)} ¿Quién gana y quién pierde?</button>`}
      <p class="nota">${I('info', 16)}<span>Es una simulación simplificada, no una encuesta real.</span></p>`;
    }
    abrirHoja(h);
  }

  // ---------- Hoja emergente ----------
  function abrirHoja(html, alAbrir, fija) {
    cerrarHoja();
    $$('.toast').forEach(t => t.remove()); // un aviso de antes no tapa la hoja
    const v = document.createElement('div'); v.className = 'velo';
    const h = document.createElement('section'); h.className = 'hoja'; h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true');
    h.innerHTML = `<div class="asa"></div>${fija ? '' : `<button class="btn-ico claro cerrar-hoja" data-acc="cerrar-hoja" aria-label="Cerrar">${I('cerrar', 20)}</button>`}${html}`;
    if (!fija) { v.addEventListener('click', cerrarHoja); h.querySelector('.cerrar-hoja').addEventListener('click', cerrarHoja); } else h.dataset.fija = '1';
    document.body.append(v, h);
    Sonido.efecto('hoja');
    if (alAbrir) alAbrir(h);
    requestAnimationFrame(() => encajar(h)); setTimeout(() => encajar(h), 750);
  }
  function cerrarHoja() { if ($('.hoja')) Sonido.callar(); $$('.velo,.hoja').forEach(x => x.remove()); }
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('.hoja[data-fija]')) cerrarHoja(); });

  // ---------- Confirmar antes de volver al presupuesto real (pedido por Carlos: evita borrar todo sin querer) ----------
  function confirmarReinicio(enReto, hacer) {
    const n = Object.keys(J.st.pct).length + Object.keys(J.st.pts).length;
    const uno = n === 1, ev = !enReto && EVENTO;
    const titulo = enReto ? '¿Empezar el reto de nuevo?' : '¿Volver al presupuesto real?';
    let texto;
    if (n) texto = (uno ? 'Se quitará el cambio que has hecho' : `Se quitarán los ${fmt(n, 0)} cambios que has hecho`) + (enReto ? ' en este reto' : '') + (ev ? ' y se cerrará la noticia de última hora' : '') + '.'
      + ` Si te equivocas, puedes ${uno ? 'recuperarlo' : 'recuperarlos'} con la flecha de deshacer.`;
    else texto = ev ? 'Se cerrará la noticia de última hora.' : 'Se quitarán tus cambios en este reto.';
    abrirHoja(`<p class="etiqueta">${I('reiniciar', 16)} Cuidado</p><h2>${titulo}</h2><p class="explica">${texto}</p>
      <div class="acciones confirmar"><button class="btn btn-claro" data-c="no">Cancelar</button><button class="btn btn-azul" data-c="si">${I('reiniciar', 20)} ${enReto ? 'Sí, empezar de nuevo' : 'Sí, volver'}</button></div>`, h => {
      $('[data-c="no"]', h).addEventListener('click', cerrarHoja);
      $('[data-c="si"]', h).addEventListener('click', () => { cerrarHoja(); hacer(); });
      setTimeout(() => $('[data-c="no"]', h).focus(), 50);
    });
  }

  // ---------- Menú «Tu partida» (se abre tocando el personaje de la barra de arriba) ----------
  function menuPartida() {
    const p = yo(), op = (c, ic, t, sub) => `<button class="menu-op" data-m="${c}"><span class="menu-ic">${I(ic, 20)}</span><span><b>${t}</b><small>${sub}</small></span>${I('flecha', 16)}</button>`;
    abrirHoja(`<div class="menu-cab"><span class="menu-av">${Personaje.cara(p.pj, 'contento')}</span><div><p class="etiqueta">Tu partida</p><h2>${esc(p.nick)}</h2></div></div>
      <p class="nota" style="margin:0 0 12px">${I('check', 16)}<span>Se guarda sola en este dispositivo.</span></p>
      <div class="menu-lista">
        ${op('exportar', 'descargar', 'Guardar copia de la partida', 'Descarga un archivo para seguir en otro ordenador o entregarla')}
        ${op('importar', 'cargar', 'Cargar una copia', 'Abre un archivo de partida que descargaste antes')}
        ${op('nueva', 'reiniciar', 'Nueva partida', 'Empieza de cero con otro personaje')}
        ${op('creditos', 'info', 'Créditos y licencia', AUTORIA)}
        ${op('salir', 'salir', 'Salir a la portada', 'Tu partida queda guardada')}
      </div>`, h => {
      h.addEventListener('click', ev => {
        const b = ev.target.closest('[data-m]'); if (!b) return;
        const m = b.dataset.m; cerrarHoja();
        setTimeout(() => {
          if (m === 'exportar') exportarPartida();
          else if (m === 'importar') confirmarCarga(importarPartida);
          else if (m === 'nueva') nuevaPartida();
          else if (m === 'creditos') hojaCreditos();
          else if (m === 'salir') salirPortada();
        }, 260);
      });
    });
  }
  function salirPortada() {
    abrirHoja(`<p class="etiqueta">${I('salir', 16)} Salir</p><h2>¿Salir a la portada?</h2>
      <p class="explica">Tu partida queda guardada en este dispositivo: al volver, sigue donde la dejaste.</p>
      <p class="explica" style="margin-top:8px">Si vas a seguir en otro ordenador o tienes que entregarla, descarga antes una copia.</p>
      <div class="acciones confirmar salir"><button class="btn btn-claro" data-c="no">Cancelar</button><button class="btn btn-claro" data-c="copia">${I('descargar', 20)} Guardar copia y salir</button><button class="btn btn-azul" data-c="si">${I('salir', 20)} Salir</button></div>`, h => {
      $('[data-c="no"]', h).addEventListener('click', cerrarHoja);
      $('[data-c="copia"]', h).addEventListener('click', () => { exportarPartida(); cerrarHoja(); location.hash = '#inicio'; });
      $('[data-c="si"]', h).addEventListener('click', () => { cerrarHoja(); location.hash = '#inicio'; });
      setTimeout(() => $('[data-c="no"]', h).focus(), 50);
    });
  }
  // Antes de cargar una copia encima de una partida, se avisa
  function confirmarCarga(hacer) {
    if (!perfil) { hacer(); return; }
    abrirHoja(`<p class="etiqueta">${I('cargar', 16)} Cargar una copia</p><h2>¿Cambiar de partida?</h2>
      <p class="explica">La copia que cargues sustituirá a la partida de <b>${esc(perfil.nick)}</b> en este dispositivo.</p>
      <p class="explica" style="margin-top:8px">Si quieres conservarla, guarda antes una copia.</p>
      <div class="acciones confirmar salir"><button class="btn btn-claro" data-c="no">Cancelar</button><button class="btn btn-claro" data-c="copia">${I('descargar', 20)} Guardar copia antes</button><button class="btn btn-azul" data-c="si">${I('cargar', 20)} Elegir archivo</button></div>`, h => {
      $('[data-c="no"]', h).addEventListener('click', cerrarHoja);
      $('[data-c="copia"]', h).addEventListener('click', () => exportarPartida());
      $('[data-c="si"]', h).addEventListener('click', () => { cerrarHoja(); hacer(); });
      setTimeout(() => $('[data-c="no"]', h).focus(), 50);
    });
  }
  function cargarDesdePortada() { confirmarCarga(() => importarPartida(() => { location.hash = '#resumen'; })); }

  // ---------- Nueva partida (borra la de este dispositivo; pedido por Carlos para los ordenadores compartidos) ----------
  const CLAVES_PARTIDA = ['perfil', 'juego', 'evento', 'justif', 'progreso', 'recetas', 'reto', 'tutorial', 'tutoModo', 'visitas'];
  function nuevaPartida() {
    abrirHoja(`<p class="etiqueta">${I('reiniciar', 16)} Cuidado</p><h2>¿Empezar una partida nueva?</h2>
      <p class="explica">Se borrará en este dispositivo la partida de <b>${esc(yo().nick)}</b>: su personaje, sus cambios, sus retos y sus medallas. No se puede deshacer.</p>
      <p class="explica" style="margin-top:8px">Si quieres conservarla, guarda antes una copia desde Resultados («Guardar copia de la partida»).</p>
      <div class="acciones confirmar"><button class="btn btn-claro" data-c="no">Cancelar</button><button class="btn btn-azul" data-c="si">${I('reiniciar', 20)} Sí, empezar de nuevo</button></div>`, h => {
      $('[data-c="no"]', h).addEventListener('click', cerrarHoja);
      $('[data-c="si"]', h).addEventListener('click', () => {
        CLAVES_PARTIDA.forEach(k => { try { localStorage.removeItem('gmp.' + k); } catch (e) { /* sin almacenamiento */ } });
        location.hash = '#avatar'; location.reload();
      });
      setTimeout(() => $('[data-c="no"]', h).focus(), 50);
    });
  }

  // ---------- Buscador ----------
  function buscador() {
    abrirHoja(`<h2>¿Qué quieres cambiar?</h2><div class="buscar-campo">${I('lupa', 24)}<input type="search" placeholder="Colegios, hospitales, jubilados…" aria-label="Buscar una partida" autocomplete="off"></div><div class="res-b"></div>`, h => {
      const inp = $('input', h), out = $('.res-b', h);
      const pinta = () => {
        const q = sinTildes(inp.value.trim());
        if (q.length < 2) {
          out.innerHTML = `<p class="nota">${I('info', 16)}<span>Escribe con tus palabras: «colegios», «jubilados», «gasolina»…</span></p>
            <button class="resultado-b" data-ir="#mitos"><span class="tile" style="width:40px;height:40px;--a:#FF8F87;--b:#D4524C">${I('lupa', 20, '#fff')}</span><span><b>Cazabulos: mito y realidad</b><small>Lo que se oye y lo que dicen los datos</small></span></button>`;
          return;
        }
        const mitos = D.mitos.filter(m => sinTildes(m.busquedas).split(';').some(x => x.trim() && (x.trim().includes(q) || q.includes(x.trim()))) || sinTildes(m.tema).includes(q)).slice(0, 3);
        const r = Object.values(D.P).filter(p => p.id !== 'GASTO' && p.id !== 'INGRESO').map(p => {
          const n = sinTildes(p.nombre), syn = sinTildes(p.sin);
          // Se busca por el principio de las palabras («iva» no debe encontrar «pasivas»); por dentro solo con 5 letras o más
          const pal = t => t.split(/[^a-z0-9ñ]+/).filter(Boolean), empieza = t => pal(t).some(w => w.startsWith(q));
          const pts = n.startsWith(q) ? 3 : empieza(n) ? 2.5 : empieza(syn) ? 1.5 : q.length >= 5 && (n.includes(q) || syn.includes(q)) ? 0.5 : 0;
          return { p, pts };
        }).filter(x => x.pts).sort((a, b) => b.pts - a.pts || b.p.imp - a.p.imp).slice(0, 8);
        const htmlM = mitos.map(m => `<button class="resultado-b" data-ir="#mito/${m.id}"><span class="tile" style="width:40px;height:40px;--a:#FF8F87;--b:#D4524C">${I('lupa', 20, '#fff')}</span><span><b>Mito y realidad: ${esc(m.tema)}</b><small>${esc(m.lo_que_se_oye)}</small></span></button>`).join('');
        const htmlP = r.map(({ p }) => `<button class="resultado-b" data-ir="#ficha/${p.id}">${Iconos.ficha(p.id, 40)}<span><b>${esc(p.nombre)}</b><small>${millones(p.imp)} · ${J.esIngreso(p.id) ? 'ingreso' : 'gasto'}</small></span></button>`).join('');
        out.innerHTML = htmlM + htmlP || `<p class="nota">${I('alerta', 16)}<span>Esta partida no aparece con ese nombre en los presupuestos. Prueba con una de estas:</span></p>
          ${['F07', 'F09', 'F10', 'I01.IRPF'].map(id => `<button class="resultado-b" data-ir="#ficha/${id}">${Iconos.ficha(id, 40)}<span><b>${esc(D.P[id].nombre)}</b><small>${millones(D.P[id].imp)}</small></span></button>`).join('')}`;
      };
      inp.addEventListener('input', pinta); pinta(); setTimeout(() => inp.focus(), 50);
    });
  }

  // =====================================================================
  //  1. INICIO
  // =====================================================================
  const Inicio = {
    html() {
      const p = yo();
      let est = '';
      for (let i = 0; i < 46; i++) est += `<i style="left:${(i * 37.7) % 100}%;top:${(i * 23.3) % 100}%;--d:${(i % 7) * .45}s;opacity:${.25 + (i % 5) * .12}"></i>`;
      return `<div class="inicio" style="min-height:calc(100dvh - var(--barra-proto))">
  <div class="estrellas" aria-hidden="true">${est}</div>
  <div class="nube" style="top:14%;width:140px;animation-duration:70s"></div><div class="nube" style="top:26%;width:90px;animation-duration:52s;animation-delay:-30s"></div><div class="nube" style="top:8%;width:110px;animation-duration:85s;animation-delay:-60s"></div>
  <div class="inicio-ciudad"><picture><source media="(orientation: portrait)" srcset="assets/ilustraciones/ciudad-vertical-1080.webp"><img src="assets/ilustraciones/ciudad-horizontal-1280.webp" srcset="assets/ilustraciones/ciudad-horizontal-1280.webp 1280w, assets/ilustraciones/ciudad-horizontal-2048.webp 2048w" sizes="(min-width: 860px) 100vw, 180vh" alt="Una ciudad con el palacio del Gobierno en el centro, junto al mar" decoding="async"></picture></div>
  <header class="inicio-cab">
    <div class="sello">${I('cupula', 30, '#F2C45B')}<span>Datos oficiales</span></div>
    <div class="cab-botones">${Sonido.botonHTML()}<button class="btn-ico oscuro" data-acc="anim" aria-pressed="${!ajustes.anim}" title="Animaciones" aria-label="Activar o desactivar las animaciones">${I(ajustes.anim ? 'rayo' : 'ojo', 20)}</button></div>
  </header>
  <div class="inicio-titulo">
    <span class="sup">Simulador de presupuestos públicos</span>
    <h1 class="logo">Gobierno<span>mi país</span></h1>
    <p class="inicio-frase">Tienes <b>${fmt(Math.round(BASE.c.G / 1000) * 1000, 0)} millones de euros</b>. Tú decides en qué se gastan y de dónde salen.</p>
  </div>
  <div class="inicio-escena"><div class="inicio-heroe">${Personaje.img(p.pj, 'contento', 'Tu personaje')}<div class="bocadillo">¿Gobernamos?</div></div></div>
  <div class="inicio-panel">
    <div class="difs-inicio" role="group" aria-label="Modo de juego">${Object.keys(NOMBRE_DIF).map(k => `<button data-dif-ini="${k}" aria-pressed="${DIF === k}">${NOMBRE_DIF[k]}</button>`).join('')}</div>
    ${perfil ? `<button class="btn btn-oro btn-grande btn-ancho" data-ir="#resumen">${I('cupula', 24)} Continuar partida de ${esc(perfil.nick)}</button>
    <button class="btn btn-cristal btn-ancho" data-acc="nueva-partida">${I('reiniciar', 20)} Nueva partida</button>`
      : `<button class="btn btn-oro btn-grande btn-ancho" data-ir="#avatar">${I('cupula', 24)} Comenzar a gobernar</button>`}
    <button class="btn btn-cristal btn-ancho" data-acc="cargar-portada">${I('cargar', 20)} Cargar una copia</button>
    <p class="privacidad">${I('candado', 16)} Esta app no guarda ni envía ningún dato personal.</p>
    <button class="creditos-link" data-acc="creditos">${AUTORIA} · Créditos y licencia</button>
  </div>
</div>`;
    }
  };

  // =====================================================================
  //  2. CREACIÓN DEL AVATAR
  // =====================================================================
  const NICK_A = ['Lince', 'Halcón', 'Búho', 'Delfín', 'Zorro', 'Cometa', 'Faro', 'Rayo', 'Lobo', 'Cóndor', 'Tigre', 'Ancla'];
  const NICK_B = ['Fiscal', 'Contable', 'Prudente', 'Audaz', 'Veloz', 'Brillante', 'del Superávit', 'de las Cuentas', 'del Presupuesto', 'Estratega'];
  const PASOS = ['Sexo', 'Edad', 'Piel', 'Estilo', 'Nick'];
  const NICK_MIN = 3, NICK_MAX = 30;
  const AYUDA = {
    sexo: ['¿Mujer u hombre?', 'Elige cómo es tu personaje.'],
    edad: ['¿Qué edad tiene?', 'Gobernar no tiene edad.'],
    piel: ['Tono de piel', 'Para que tu personaje se parezca a ti… o no.'],
    estilo: ['Elige tu estilo', 'Cómo viste tu personaje.']
  };
  const Crear = {
    b: null, paso: 0, expr: 'contento',
    html() {
      this.b = { pj: { ...Personaje.DEF }, nick: '' };
      this.paso = 0; this.expr = 'contento';
      return `<div class="crear" style="min-height:calc(100dvh - var(--barra-proto))">
  <header class="crear-cab"><button class="btn-ico oscuro" data-ir="#inicio" aria-label="Volver al inicio">${I('atras', 22)}</button><h1>Crea tu personaje</h1><span class="chip oscuro" data-c="contador">1 de 5</span>${Sonido.botonHTML()}</header>
  <nav class="pasos" aria-label="Pasos">${PASOS.map((p, i) => `<button data-paso="${i}"><i></i>${p}</button>`).join('')}</nav>
  <div class="crear-cuerpo">
    <div class="escenario"><div class="rayos"></div><div class="peana"></div><div class="figura" data-c="figura"></div>
    </div>
    <div class="hoja-crear" data-c="hoja"></div>
  </div>
</div>`;
    },
    montar(el) {
      this.el = el;
      el.addEventListener('click', ev => {
        const t = ev.target.closest('button'); if (!t) return;
        if (t.dataset.paso != null) { this.ir(+t.dataset.paso); }
        else if (t.dataset.set) {
          const [k, v] = t.dataset.set.split('=');
          this.b.pj = Personaje.arregla({ ...this.b.pj, [k]: k === 'edad' ? +v : v });
          this.figura(true); this.hoja();
        } else if (t.dataset.c === 'sig') {
          if (this.paso < 4) this.ir(this.paso + 1); else this.terminar();
        } else if (t.dataset.c === 'ant') this.ir(this.paso - 1);
        else if (t.dataset.c === 'azar') { this.b.pj = Personaje.azar(this.b.pj); this.expr = 'contento'; this.figura(true); this.ir(4); }
        else if (t.dataset.c === 'dado') {
          this.b.nick = NICK_A[Math.floor(Math.random() * NICK_A.length)] + ' ' + NICK_B[Math.floor(Math.random() * NICK_B.length)];
          this.hoja();
        }
      });
      this.figura(); this.ir(0);
      // La cara va cambiando sola (contento → normal → preocupado): en el juego cambia según cómo lo haga el alumno
      clearInterval(this.reloj);
      this.reloj = setInterval(() => {
        if (!document.body.contains(this.el)) { clearInterval(this.reloj); return; }
        const orden = ['contento', 'normal', 'preocupado'];
        this.expr = orden[(orden.indexOf(this.expr) + 1) % 3];
        const im = $('[data-c="figura"] img', this.el);
        if (im) im.style.left = -100 * orden.indexOf(this.expr) + '%';
      }, 2500);
      if (!perfil) setTimeout(() => { if (actual && actual.r === 'avatar') Sonido.voz('personaje'); }, 400);
    },
    ir(p) { this.paso = Math.max(0, Math.min(4, p)); this.hoja(); },
    figura(salto) {
      const f = $('[data-c="figura"]', this.el);
      f.innerHTML = Personaje.img(this.b.pj, this.expr, 'Vista previa de tu personaje: ' + Personaje.nombre(this.b.pj));
      Personaje.precarga(this.b.pj);
      if (salto && !reducido()) { f.classList.remove('cambia'); void f.offsetWidth; f.classList.add('cambia'); }
    },
    hoja() {
      const pj = this.b.pj, p = this.paso;
      $$('[data-paso]', this.el).forEach((b, i) => { b.classList.toggle('hecho', i < p); if (i === p) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      $('[data-c="contador"]', this.el).textContent = `${p + 1} de 5`;
      let h = '';
      if (p < 4) {
        const k = Personaje.ORDEN[p], [tit, ayuda] = AYUDA[k];
        const ops = Personaje.opciones(pj, k);
        h = `<button class="azar-pj" data-c="azar">${I('dado', 20)} Hazlo por mí: personaje al azar</button>
        <div><h2>${tit}</h2><p class="ayuda">${ayuda}</p></div>
        <div class="rejilla rejilla-pj">${ops.map(([v, t]) => `<button class="opcion" data-set="${k}=${v}" aria-pressed="${pj[k] === v}"><span class="mini">${Personaje.mini(Personaje.arregla({ ...pj, [k]: v }))}</span>${esc(t)}</button>`).join('')}</div>`;
      } else {
        h = `<button class="azar-pj" data-c="azar">${I('dado', 20)} Otro personaje al azar</button>
        <div><h2>Tu nick</h2><p class="ayuda">Así te llamarán en el juego y saldrá en tu informe. De ${NICK_MIN} a ${NICK_MAX} letras.</p></div>
        <div class="campo"><input maxlength="${NICK_MAX}" value="${esc(this.b.nick)}" placeholder="Por ejemplo: Lince Fiscal" aria-label="Tu nick" data-c="nick"><button class="btn-ico claro" style="width:56px;height:56px" data-c="dado" aria-label="Nick al azar">${I('dado', 24)}</button></div>
        <p class="nick-cuenta" data-c="cuenta" aria-live="polite"></p>
        <p class="aviso">${I('candado', 18)}<span>Usa un apodo, no tu nombre real. Tu nombre solo se escribe al final, si descargas el informe en PDF.</span></p>`;
      }
      const ultimo = p === 4;
      h += `<div class="pie-crear">${p ? `<button class="btn btn-claro" data-c="ant">${I('atras', 20)} Atrás</button>` : ''}<button class="btn ${ultimo ? 'btn-oro' : 'btn-azul'}" data-c="sig">${ultimo ? I('cupula', 22) + ' ¡A gobernar!' : 'Siguiente ' + I('flecha', 20)}</button></div>`;
      const hj = $('[data-c="hoja"]', this.el);
      hj.innerHTML = h;
      const inp = $('[data-c="nick"]', hj);
      if (inp) {
        const val = () => {
          this.b.nick = inp.value.replace(/\s+/g, ' ').slice(0, NICK_MAX);
          const n = this.b.nick.trim().length, ok = n >= NICK_MIN;
          $('[data-c="sig"]', hj).disabled = !ok;
          const c = $('[data-c="cuenta"]', hj);
          c.textContent = ok ? `${n} de ${NICK_MAX} letras` : (NICK_MIN - n === 1 ? 'Falta 1 letra' : `Faltan ${NICK_MIN - n} letras`) + ` (mínimo ${NICK_MIN})`;
          c.classList.toggle('falta', !ok);
        };
        inp.addEventListener('input', val); val();
        inp.addEventListener('keydown', ev => { if (ev.key === 'Enter' && this.b.nick.trim().length >= NICK_MIN) this.terminar(); });
      }
    },
    terminar() {
      if (this.b.nick.trim().length < NICK_MIN) { this.ir(4); return; }
      perfil = { pj: Personaje.arregla(this.b.pj), nick: this.b.nick.trim() };
      LS.set('perfil', perfil);
      location.hash = '#resumen';
    }
  };

  // =====================================================================
  //  3. PANEL PRINCIPAL
  // =====================================================================
  // =====================================================================
  //  3. RESUMEN (primera pantalla de la partida: la balanza y el Cazabulos)
  // =====================================================================
  const Resumen = {
    html() {
      const p = yo();
      return `${hudHTML()}
<div class="contenedor con-nav">
  <div class="saludo aparece"><div><p class="etiqueta">Presupuesto real de España</p><h1${p.nick.length > 16 ? ' class="nick-largo"' : ''}>Hola, ${esc(p.nick)}</h1><p>Cada decisión cambia las cuentas al momento.</p></div><button class="btn btn-claro btn-tuto" data-acc="tutorial">${I('info', 18)} Tutorial</button></div>
  <section class="tarjeta balanza aparece" style="--i:1">
    <div class="cab"><div><h3>La balanza del dinero</h3><p class="etiqueta" style="margin-top:4px">Todas las administraciones públicas</p></div><span class="chip" data-k="cambios">Sin cambios</span></div>
    <button class="fila fila-ir" data-ir="#ingresos" data-bal="ingresos"><span><b>Lo que entra</b><small>Impuestos, cotizaciones y otros ingresos</small></span><span class="cifra num" data-k="vi">–</span><span class="barra"><i data-k="bi" style="--c:linear-gradient(90deg,#5BD4BA,var(--turquesa))"></i></span><span class="ir-txt">Ver y cambiar los impuestos ${I('flecha', 14)}</span></button>
    <button class="fila fila-ir" data-ir="#panel" data-bal="gastos"><span><b>Lo que sale</b><small>Todo el gasto público</small></span><span class="cifra num" data-k="vg">–</span><span class="barra"><i data-k="bg" style="--c:linear-gradient(90deg,#FFC27D,var(--naranja))"></i></span><span class="ir-txt">Ver y cambiar los gastos ${I('flecha', 14)}</span></button>
    <p class="nota oculto" data-k="efeco" style="margin:10px 0 0">${I('subida', 16)}<span data-k="efeco-t"></span></p>
    <div class="hueco" data-k="hueco">${I('alerta', 22)}<span data-k="hueco-t">–</span><span class="grande num" data-k="vs">–</span></div>
  </section>
  <button class="tarjeta cazabulos aparece" style="--i:1;margin-top:12px" data-ir="#mitos"><span class="tile" style="width:48px;height:48px;--a:#FF8F87;--b:#D4524C">${I('lupa', 24, '#fff')}</span><span><b>Cazabulos</b><small>¿Los políticos, la Casa Real o los inmigrantes se llevan el presupuesto? Mira los datos.</small></span>${I('flecha', 20)}</button>
</div>`;
    },
    montar(el) { barras(el); if (!RETO && pasosPendientes().length) setTimeout(() => { if (actual && actual.r === 'resumen' && !$('.tuto') && !$('.hoja')) empezarTutorial(pasosPendientes()); }, 900); },
    refrescar(el, e) {
      const m = Math.max(e.c.G, e.c.I, BASE.c.G);
      const q = k => $(`[data-k="${k}"]`, el);
      q('bi').style.width = e.c.I / m * 100 + '%'; q('bg').style.width = e.c.G / m * 100 + '%';
      fijar(q('vi'), e.c.I, v => millones(v)); fijar(q('vg'), e.c.G, v => millones(v));
      const mal = e.c.saldo < 0;
      q('hueco').className = 'hueco ' + (mal ? 'mal' : 'bien');
      q('hueco-t').textContent = mal ? 'Falta dinero: hay que pedirlo prestado' : 'Sobra dinero: se puede devolver deuda';
      fijar(q('vs'), e.c.saldo, v => millones(v, true));
      const ee = e.eco && Math.abs(e.efEco || 0) >= 0.5;
      q('efeco').classList.toggle('oculto', !ee);
      if (ee) q('efeco-t').textContent = `${e.efEco > 0 ? 'Más' : 'Menos'} ${millones(Math.abs(e.efEco))} por cómo cambia la economía (lo que se recauda de más o de menos y el gasto en paro). Ya va en la cifra de abajo.`;
      const n = Object.keys(J.st.pct).length + Object.keys(J.st.pts).length;
      q('cambios').textContent = n ? `${n} ${n === 1 ? 'cambio' : 'cambios'}` : 'Sin cambios';
      q('cambios').className = 'chip ' + (n ? 'oro' : '');
    }
  };

  const Panel = {
    html() {
      const p = yo(), F = D.hijos.GASTO, max = D.P[F[0]].imp;
      const fun = (id, i) => `<button class="tarjeta fun aparece" style="--i:${i + 3}" data-ir="#ficha/${id}" data-fun="${id}">
        ${Iconos.ficha(id, 52)}
        <span><h3>${esc(D.P[id].nombre)}</h3><span class="linea2"><b class="num" data-k="imp">${millones(D.P[id].imp)}</b><span data-k="mil">${J.de1000(D.P[id].imp).txt} de cada 1.000 €</span></span>
        <span class="barra"><i data-k="bar" data-w="${D.P[id].imp / max * 100}" style="--c:linear-gradient(90deg,${Iconos.colores(id).join(',')})"></i></span></span>
        <span class="flecha">${I('flecha', 20)}</span></button>`;
      const nPens = D.D.filter(x => x.tipo === 'num_pensiones').reduce((a, x) => a + x.imp, 0);
      const f10 = D.P.F10, sh = J.de1000(f10.imp).v / 1000;
      return `${hudHTML()}
<div class="contenedor con-nav">
  ${guiaReto(null)}
  <div class="titulo-sec aparece" style="--i:1"><div><h2>¿En qué se gasta?</h2><p>Toca una partida para verla y cambiarla</p></div><span class="chip oro">${I('moneda', 14)} de cada 1.000 €</span></div>
  <p class="total-sec aparece" style="--i:1">Gasto público total: <b class="num" data-k="vg">–</b></p>
  <section class="tarjeta destacada aparece" style="--i:2" data-ir="#pensiones" data-fun="F10" role="button" tabindex="0">
    <div><span class="insignia">${I('estrella', 12)} La partida más grande</span>
      <h3>${esc(f10.nombre)}</h3>
      <div class="gran num" data-k="imp">${millones(f10.imp)}</div>
      <p class="sub">${fmt(nPens / 1e6, 1)} millones de pensiones al mes, más el paro, las bajas y las ayudas a familias</p>
      <div class="de1000">${I('flecha', 18)} Ver y cambiar las pensiones</div></div>
    <div class="moneda-1000"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="none" stroke="rgba(20,38,61,.2)" stroke-width="14"/><circle cx="60" cy="60" r="50" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * 50 * sh).toFixed(1)} 400" data-k="anillo"/></svg>
      <div class="centro"><span><b class="num" data-k="mil1">${fmt(sh * 1000, 0)} €</b><small>DE CADA 1.000 €</small></span></div></div>
    <button class="btn btn-cristal destacada-otras" data-ir="#ficha/F10">Paro, bajas, familias y otras ayudas ${I('flecha', 16)}</button>
  </section>
  <div class="rejilla-fun" style="margin-top:12px">${F.filter(id => id !== 'F10').map(fun).join('')}</div>
  <button class="tarjeta mas-pronto aparece" style="--i:14;margin-top:12px;width:100%;text-align:left" data-ir="#ingresos">${Iconos.ficha('I01', 44)}<span><b style="color:var(--tinta)">¿Y de dónde sale el dinero?</b><br>Mira y cambia los impuestos: IRPF, IVA, sociedades y cotizaciones.</span>${I('flecha', 20)}</button>
</div>`;
    },
    montar(el) { barras(el); },
    refrescar(el, e) {
      const q = k => $(`[data-k="${k}"]`, el);
      fijar(q('vg'), e.c.G, v => millones(v));
      $$('[data-fun]', el).forEach(c => {
        const id = c.dataset.fun, v = J.efReal(id), pc = J.st.pct[id] || 0;
        $('[data-k="imp"]', c).textContent = millones(v);
        const mil = $('[data-k="mil"]', c); if (mil) mil.textContent = J.de1000(v, e.c.G).txt + ' de cada 1.000 €';
        c.classList.toggle('cambiada', Math.abs(v - D.P[id].imp) > 0.01);
        let ch = $('.chip.cambio', c);
        if (pc) { if (!ch) { ch = document.createElement('span'); $('h3', c).after(ch); } ch.className = 'chip cambio ' + (pc > 0 ? 'sube' : 'baja'); ch.style.marginTop = '4px'; ch.textContent = pctTxt(pc); }
        else if (ch) ch.remove();
      });
      const an = q('anillo'), f10v = J.efReal('F10') / e.c.G;
      if (an) { an.setAttribute('stroke-dasharray', `${(2 * Math.PI * 50 * f10v).toFixed(1)} 400`); q('mil1').textContent = fmt(f10v * 1000, 0) + ' €'; }
    }
  };

  // =====================================================================
  //  4. FICHA DE UNA PARTIDA
  // =====================================================================
  const COL_QUIEN = ['#3986F6', '#20B99A', '#F49B48', '#8B6CF2', '#EF716B'];
  const Ficha = {
    id: null,
    html(p) {
      const id = D.P[p] ? p : 'F07';
      this.id = id;
      visitas.add(id); LS.set('visitas', [...visitas]);
      if (RETO) { RETO.vistas.add(id); guardarReto(); }
      const P = D.P[id], [a, b] = Iconos.colores(id), img = ilustracion(id);
      const ing = J.esIngreso(id), conTipos = ing && (J.tramosDe(id).length > 0 || J.tiposPartida[id] != null);
      this.ing = ing;
      const migas = []; let x = P.padre;
      while (x) { migas.unshift(x); x = D.P[x].padre; }
      const des = t => D.D.filter(r => r.pid === id && r.tipo === t);
      const quien = des('quien'), enque = des('en_que'), dato = des('dato')[0];
      const nP = D.D.find(r => r.pid === id && r.tipo === 'num_pensiones'), mP = D.D.find(r => r.pid === id && r.tipo === 'pension_media');
      const hijos = D.hijos[id] || [];
      const bloq = J.bloqueada(id) || (RETO && RETO.rg.bloqueo(id)), eq = EQUIV[id];
      const totQ = quien.reduce((s, r) => s + r.imp, 0), maxE = Math.max(1, ...enque.map(r => r.imp));
      const maxH = hijos.length ? D.P[hijos[0]].imp : 1;
      const grupos = (P.grupos || '').split(';').map(s => s.trim().split(':')).filter(g => g[0]);
      const nombreG = g => g === 'todos' ? 'Toda la población' : (D.grupos.find(x => x.id === g) || { nombre: g }).nombre;
      return `${hudHTML()}
<div class="heroe" style="--a:${a};--b:${b}">
  <button class="btn-ico oscuro volver" data-ir="${RETO && destinoReto(RETO.r) === '#reto-lista' && RETO.rg.libres().includes(id) ? '#reto-lista' : P.padre && P.padre !== 'GASTO' && P.padre !== 'INGRESO' ? '#ficha/' + P.padre : ing ? '#ingresos' : '#panel'}" aria-label="Volver">${I('atras', 22)}</button>
  ${img ? `<img src="${img}" alt="">` : `<div class="patron"></div><div class="escena">${Ciudad.svg({ semilla: id.length * 7 + id.charCodeAt(0), ajuste: 'xMidYMax meet' })}</div><span class="marca-ilus">Ilustración provisional</span>`}
  <span class="tile-grande">${Iconos.ficha(id, 72)}</span>
</div>
<div class="contenedor con-nav">
  <div class="ficha-cab"><div class="tarjeta aparece">
    <nav class="miga" aria-label="Dónde estás">${migas.map(m => `<a href="#${m === 'GASTO' || m === 'INGRESO' ? 'panel' : 'ficha/' + m}">${esc(m === 'GASTO' ? 'Gasto público' : m === 'INGRESO' ? 'Ingresos' : D.P[m].nombre)}</a>${I('flecha', 12)}`).join('')}<span>${esc(P.nombre)}</span></nav>
    <h1>${esc(P.nombre)}</h1>
    ${P.oficial && !/diferencia/i.test(P.oficial) ? `<p class="oficial">Nombre oficial: ${esc(P.oficial)}</p>` : ''}
    <div class="importe"><b class="num" data-k="imp">${fmt(P.imp, 0)}</b><span>millones de € en ${P.anio}</span>${P.prov ? '<span class="chip">Dato provisional</span>' : ''}</div>
    <div class="datos3">
      <div class="dato"><b class="num" data-k="pct">–</b><small>${ing ? 'de los ingresos' : 'del gasto público'}</small></div>
      <div class="dato"><b class="num" data-k="hab">–</b><small>por habitante al año</small></div>
      <div class="dato"><b class="num" data-k="mil">–</b><small>de cada 1.000 € que ${ing ? 'entran' : 'se gastan'}</small></div>
    </div>
  </div></div>

  <section class="control aparece" style="--i:1;margin-top:12px">
    <div class="cab"><h2>${bloq ? 'Partida bloqueada' : conTipos ? 'Cambia los tipos' : ing ? 'Cambia lo que se recauda' : 'Cambia el gasto'}</h2><span class="chip oscuro">${I('moneda', 14)} ${millones(P.imp)}</span></div>
    ${bloq ? `<div class="bloqueo">${I('candado', 22)}<span>${esc(bloq)}</span></div>` : conTipos ? `<p class="pct-sub" style="text-align:left;margin-top:12px">Este impuesto se cambia subiendo o bajando sus tipos (el % que se paga).</p>
    <div class="tipos-oscuro">${filasTipos(id)}</div>` : `
    <div class="pct-grande num" data-k="pctg">0 %</div>
    <p class="pct-sub" data-k="pcts">Usa los botones o desliza</p>
    <div class="deslizador">
      <button class="paso" data-paso="-1" aria-label="Bajar un 1 %">−1 %</button>
      <input type="range" min="-100" max="100" step="1" value="${J.st.pct[id] || 0}" aria-label="Porcentaje de cambio" data-k="rango">
      <button class="paso" data-paso="1" aria-label="Subir un 1 %">+1 %</button>
    </div>
    <div class="marcas"><span>−100 %</span><span>0</span><span>+100 %</span></div>
    <div class="efectos">
      <div class="efecto"><small>Déficit</small><div class="de-a"><s>${pct1(BASE.c.def)}</s>${I('flecha', 14)}<span class="num" data-k="efd">–</span></div></div>
      <div class="efecto"><small>Apoyo ciudadano</small><div class="de-a"><s>${fmt(BASE.ap.total, 0)}</s>${I('flecha', 14)}<span class="num" data-k="efa">–</span></div></div>
    </div>
    <div class="frase-1000 oculto" data-k="frase">${I('moneda', 20)}<span data-k="frase-t"></span></div>
    ${nP && mP ? `<div class="frase-1000" style="background:rgba(57,134,246,.14);color:#CFE2FF">${I('pension', 20)}<span data-k="pens">–</span></div>` : ''}
    <div class="control-pie"><button class="btn btn-cristal" data-paso="0">${I('reiniciar', 18)} Dejar como estaba</button></div>`}
  </section>
  ${guiaReto(id)}

  <div class="secciones" style="margin-top:12px">
    <section class="tarjeta bloque aparece" style="--i:2"><h3>${I('info', 22)} ¿Qué es?</h3><p>${esc(P.que)}</p>
      ${P.benef ? `<h3 style="margin-top:16px">${I('personas', 22)} ¿A quién llega?</h3><p>${esc(P.benef)}</p>` : ''}
      ${grupos.length ? `<button class="btn btn-claro btn-ancho" style="margin-top:14px" data-acc="quien">${I('personas', 18)} ¿Quién lo nota si ${ing ? 'lo' : 'la'} cambias?</button>` : ''}
    </section>
    ${!bloq && !conTipos ? `<section class="tarjeta bloque eliminar aparece" style="--i:3"><h3>${I('alerta', 22)} ${ing ? 'Si lo quitaras' : 'Si la eliminaras'}, ¿qué pasaría?</h3><p data-k="elim-t">–</p>
      <div class="vs"><div><small>Déficit</small><b class="num" data-k="elim-d">–</b></div><div><small>Apoyo</small><b class="num" data-k="elim-a">–</b></div></div></section>` : ''}
    ${eq ? `<section class="tarjeta equivale aparece" style="--i:4">${Iconos.ficha(eq.ico, 56).replace('class="tile"', 'class="tile" ')}<div><p class="etiqueta">Equivale a…</p><b class="num" data-k="eq">–</b><p data-k="eq-t">${esc(eq.txt)}</p></div></section>` : ''}
    ${nP && mP ? `<section class="tarjeta bloque aparece" style="--i:4"><h3>${I('pension', 22)} Pensiones</h3><div class="datos3" style="grid-template-columns:1fr 1fr"><div class="dato"><b class="num">${fmt(nP.imp / 1e6, 2)} M</b><small>pensiones</small></div><div class="dato"><b class="num">${fmt(mP.imp, 2)} €</b><small>pensión media al mes (${D.par.P_PAGAS || 14} pagas)</small></div></div></section>` : ''}
    ${quien.length ? `<section class="tarjeta bloque aparece" style="--i:5"><h3>${I('cupula', 22)} ¿Quién lo gasta?</h3>
      <div class="apilada">${quien.map((r, i) => `<i data-w="${r.imp / totQ * 100}" style="background:${COL_QUIEN[i % 5]}" title="${esc(r.nombre)}"></i>`).join('')}</div>
      <div class="leyenda">${quien.map((r, i) => `<div><i style="background:${COL_QUIEN[i % 5]}"></i><span>${esc(r.nombre)}</span><b class="num">${fmt(r.imp / totQ * 100, 1)} %</b></div>`).join('')}</div>
      ${quien[0].que ? `<p class="nota">${I('info', 16)}<span>${esc(quien[0].que)}</span></p>` : ''}</section>` : ''}
    ${enque.length ? `<section class="tarjeta bloque aparece" style="--i:6"><h3>${I('resultados', 22)} ¿En qué se gasta?</h3><div class="lista-barras">
      ${enque.map(r => `<div class="it"><div class="it-cab"><span>${esc(r.nombre)}</span><b class="num">${millones(r.imp)}</b></div><div class="barra"><i data-w="${r.imp / maxE * 100}" style="--c:linear-gradient(90deg,${a},${b})"></i></div></div>`).join('')}</div></section>` : ''}
    ${hijos.length ? `<section class="tarjeta bloque ancha aparece" style="--i:7"><h3>${I('gastos', 22)} Partidas de dentro</h3>
      ${hijos.map(h => `<button class="subp" data-ir="#ficha/${h}"><span><h4>${esc(D.P[h].nombre)}</h4><span class="barra" style="height:7px"><i data-w="${D.P[h].imp / maxH * 100}" style="--c:linear-gradient(90deg,${a},${b})"></i></span></span><span class="der"><span class="num" data-sub="${h}">${millones(D.P[h].imp)}</span>${I('flecha', 18)}</span></button>`).join('')}</section>` : ''}
    ${dato ? `<section class="tarjeta curioso aparece" style="--i:8"><span class="tile" style="width:52px;height:52px">${I('ojo', 26, '#fff')}</span><div><p class="etiqueta">Dato curioso</p><p style="font-weight:700">${esc(dato.nombre)}: <b class="num">${millones(dato.imp)}</b></p>${dato.que ? `<p class="nota" style="margin-top:4px">${esc(dato.que)}</p>` : ''}</div></section>` : ''}
    <section class="ancha aparece" style="--i:9"><p class="fuente">${I('info', 16)}<span>Fuente: ${esc(P.fuente)}${P.enlace ? ` · <a href="${esc(P.enlace)}" target="_blank" rel="noopener">ver el documento oficial</a>` : ''}</span></p></section>
  </div>
</div>`;
    },
    montar(el) {
      barras(el);
      const id = this.id, r = $('[data-k="rango"]', el);
      if (!r) return;
      let arrastra = false;
      r.addEventListener('input', () => { editar(); J.setPct(id, +r.value, arrastra); arrastra = true; cambio(); });
      r.addEventListener('change', () => { arrastra = false; });
      el.addEventListener('click', ev => {
        const t = ev.target.closest('[data-paso]'); if (!t) return;
        const d = +t.dataset.paso;
        Sonido.efecto(d > 0 ? 'subir' : d < 0 ? 'bajar' : 'reiniciar');
        editar();
        J.setPct(id, d === 0 ? 0 : Math.round(J.st.pct[id] || 0) + d);
        cambio();
      });
    },
    refrescar(el, e) {
      const id = this.id, P = D.P[id], v = J.efReal(id), dif = v - P.imp, pc = J.st.pct[id] || 0;
      const q = k => $(`[data-k="${k}"]`, el);
      fijar(q('imp'), v, x => fmt(x, 0));
      const tot = this.ing ? e.c.I : e.c.G;
      const pc100 = v / tot * 100;
      q('pct').textContent = pc100 > 0 && pc100 < 0.005 ? '< 0,01 %' : fmt(pc100, pc100 < 1 ? 2 : 1) + ' %';
      const hab = v * 1e6 / D.pob;
      // Tarjetas pequeñas: «cént.» en vez de «céntimos» para que quepa en el móvil
      const corto = x => Math.abs(x) < 1e-9 ? '0 €' : Math.abs(x) >= 1 ? fmt(x, Math.abs(x) < 10 ? 2 : 0) + ' €' : Math.abs(x) * 100 < 0.5 ? '< 1 cént.' : fmt(x * 100, 0) + ' cént.';
      q('hab').textContent = corto(hab);
      q('mil').textContent = corto(J.de1000(v, tot).v);
      refrescarTipos(el);
      $$('[data-sub]', el).forEach(s => { s.textContent = millones(J.efReal(s.dataset.sub)); });
      const r = q('rango');
      if (r) {
        if (+r.value !== pc) r.value = pc;
        const pos = (pc + 100) / 2;
        r.style.background = 'none';
        r.style.setProperty('--pista', pc > 0 ? `linear-gradient(90deg,rgba(255,255,255,.14) 50%,var(--naranja) 50%,var(--naranja) ${pos}%,rgba(255,255,255,.14) ${pos}%)`
          : pc < 0 ? `linear-gradient(90deg,rgba(255,255,255,.14) ${pos}%,#7FE3CC ${pos}%,#7FE3CC 50%,rgba(255,255,255,.14) 50%)` : 'rgba(255,255,255,.14)');
        const g = q('pctg');
        g.textContent = pctTxt(pc);
        g.className = 'pct-grande num ' + (pc > 0 ? 'sube' : pc < 0 ? 'baja' : '');
        q('pcts').textContent = Math.abs(dif) > 0.001 ? `Nuevo importe: ${millones(v)} (${millones(dif, true)})` : 'Usa los botones o desliza';
        fijar(q('efd'), e.c.def, pct1);
        q('efd').style.color = e.c.def > BASE.c.def + 0.0005 ? 'var(--coral)' : e.c.def < BASE.c.def - 0.0005 ? '#7FE3CC' : '';
        fijar(q('efa'), e.ap.total, x => fmt(x, 1));
        q('efa').style.color = e.ap.total > BASE.ap.total + 0.05 ? '#7FE3CC' : e.ap.total < BASE.ap.total - 0.05 ? 'var(--coral)' : '';
        const fr = q('frase');
        if (Math.abs(dif) > 0.001) {
          fr.classList.remove('oculto');
          const tot0 = this.ing ? BASE.c.I : BASE.c.G, m1 = J.de1000(Math.abs(dif), tot0), verbo = dif > 0 ? 'subir' : this.ing ? 'bajar' : 'reducir', cola = this.ing ? 'que entran' : 'que gasta el Estado';
          q('frase-t').textContent = Math.abs(m1.v) < 0.01 ? `Acabas de ${verbo} ${millones(Math.abs(dif))} al año: menos de 1 céntimo de cada 1.000 € ${cola}.` : `Acabas de ${verbo} ${m1.txt} de cada 1.000 € ${cola}.`;
        } else fr.classList.add('oculto');
        const pe = q('pens');
        if (pe) {
          const mP = D.D.find(x => x.pid === id && x.tipo === 'pension_media').imp;
          const cambioMes = mP * (v / P.imp - 1);
          pe.textContent = Math.abs(cambioMes) >= 0.005 ? `Cada pensionista cobraría ${signo(cambioMes, x => fmt(x, 2))} € al mes (${signo(cambioMes * (D.par.P_PAGAS || 14), x => fmt(x, 0))} € al año).` : `Pensión media: ${fmt(mP, 2)} € al mes.`;
        }
      }
      const ed = q('elim-d');
      if (ed) {
        // Se compara siempre con la partida tal como era (con el resto de tus cambios), aunque ya la hayas tocado
        // En Economista e Imprevistos, con los efectos en la economía (los mismos números que la barra de arriba)
        const calc = () => { if (DIF !== 'basico') { const e = estado(); return { c: e.c, ap: e.ap }; } return { c: J.cuentas(), ap: J.apoyo() }; };
        const a = simular({ [id]: 0 }, () => Object.assign(calc(), { v: J.efReal(id) }));
        const s = simular({ [id]: -100 }, calc);
        const ya = pc <= -100;
        ed.textContent = s.c.def < 0 ? 'Superávit ' + pct1(-s.c.def) : pct1(s.c.def); ed.style.color = s.c.def > a.c.def + 1e-9 ? 'var(--coral-osc)' : s.c.def < a.c.def - 1e-9 ? 'var(--turquesa-osc)' : '';
        q('elim-a').textContent = fmt(s.ap.total, 1);
        q('elim-a').style.color = s.ap.total < a.ap.total - 0.05 ? 'var(--coral-osc)' : s.ap.total > a.ap.total + 0.05 ? 'var(--turquesa-osc)' : '';
        // Frase del cambio en las cuentas: déficit o superávit, antes y después
        const da = a.c.def, ds = s.c.def, fd = v => v < 0 ? `un superávit (sobra dinero) del ${pct1(-v)}` : `un déficit del ${pct1(v)}`;
        const cambioDef = pct1(Math.abs(da)) === pct1(Math.abs(ds)) && (da < 0) === (ds < 0) ? `las cuentas casi no ${ya ? 'cambian' : 'cambiarían'}: ${ya ? 'sigues' : 'seguirías'} con ${fd(ds)}`
          : (da < 0) === (ds < 0) ? `${da < 0 ? 'el superávit' : 'el déficit'} ${ya ? 'pasa' : 'pasaría'} del ${pct1(Math.abs(da))} al ${pct1(Math.abs(ds))}`
          : `${ya ? 'pasas' : 'pasarías'} de ${fd(da)} a ${fd(ds)}`;
        const ahorro = a.v, defTxt = cambioDef;
        const dAp = a.ap.total - s.ap.total;
        if (this.ing) q('elim-t').textContent = (ya ? `Ya lo has quitado: dejan de entrar ${millones(ahorro)} al año y ` : `Dejarían de entrar ${millones(ahorro)} al año: `) + cambioDef + '. ' + (dAp < -0.05 ? `A quien lo paga le ${ya ? 'gusta' : 'gustaría'}: el apoyo ${ya ? 'sube' : 'subiría'} ${fmt(-dAp, 1)} puntos.` : dAp > 0.05 ? `Como lo pagan sobre todo los que más tienen, el resto lo ${ya ? 've' : 'vería'} injusto: el apoyo ${ya ? 'baja' : 'bajaría'} ${fmt(dAp, 1)} puntos.` : `Y ${ya ? 'hay' : 'habría'} que recortar gastos o subir otros impuestos.`);
        else q('elim-t').textContent = (ya ? `Ya la has eliminado: te ahorras ${millones(ahorro)} al año y ` : `Se ahorrarían ${millones(ahorro)} al año: `) + defTxt + '. ' +
          (dAp > 0.05 ? `Pero el apoyo ciudadano ${ya ? 'baja' : 'bajaría'} ${fmt(dAp, 1)} puntos: lo ${ya ? 'notan' : 'notarían'} quienes reciben este dinero.` : `Casi nadie lo ${ya ? 'nota' : 'notaría'} en su bolsillo, pero el servicio ${ya ? 'deja' : 'dejaría'} de existir.`);
      }
      const eqb = q('eq');
      if (eqb) {
        const eq = EQUIV[id], coste = D.par[eq.par];
        if (Math.abs(dif) > 0.001) { eqb.textContent = signo(dif * 1e6 / coste, x => fmt(x, 0)); q('eq-t').textContent = `${eq.txt}: lo que cambia con tu decisión`; }
        else { eqb.textContent = '≈ ' + fmt(P.imp * 0.01 * 1e6 / coste, 0); q('eq-t').textContent = `${eq.txt} más, si subes esta partida solo un 1 %`; }
      }
    }
  };

  // =====================================================================
  //  5. RESULTADOS Y RECOMPENSAS
  // =====================================================================
  const MEDALLAS = [
    { id: 'superavit', nombre: 'Primer superávit', txt: 'Entra más de lo que sale', icono: 'subida', a: '#20B99A', b: '#14957C', ok: e => e.c.saldo > 0 },
    { id: 'equilibrio', nombre: 'Cuentas en regla', txt: 'Déficit del 3 % o menos', icono: 'balanza', a: '#3986F6', b: '#2466D0', ok: e => hayCambios() && e.c.def <= 3 },
    { id: 'pensiones', nombre: 'Sin tocar pensiones', txt: 'Cuentas en regla sin bajar pensiones', icono: 'pension', a: '#F49B48', b: '#D9792A',
      ok: e => hayCambios() && e.c.def <= 3 && !Object.keys(J.st.pct).some(k => J.st.pct[k] < 0 && (['GASTO', 'F10', 'F10.1', 'F10.2', 'F10.3'].includes(k) || IDS_PENS.includes(k))) },
    { id: 'explorador', nombre: 'Explorador', txt: 'Abre 5 fichas', icono: 'brujula', a: '#8B6CF2', b: '#6A4BD6', ok: () => visitas.size >= 5 },
    { id: 'eficiente', nombre: 'Gobierno eficiente', txt: 'Recorta en administración con apoyo de 50', icono: 'rayo', a: '#2C9FB3', b: '#1D7F91',
      ok: e => Object.keys(J.st.pct).some(k => k.startsWith('F01') && J.st.pct[k] < 0) && e.ap.total >= 50 },
    { id: 'cazabulos', nombre: 'Cazabulos', txt: 'Supera el reto Cazabulos', icono: 'lupa', a: '#EF716B', b: '#D4524C', ok: () => (progreso.N01 || 0) >= 1 }
  ];
  const EJEMPLO = { pct: { F07: 5, F09: 5, F01: -10 }, pts: { 'I02.T21': 1, 'I01.IS': 2 } };
  const Resultados = {
    html() {
      const e = estado(), cambios = hayCambios();
      const crit = [
        ['El déficit no sube', e.c.def <= BASE.c.def + 1e-6],
        ['Déficit del 3 % o menos (regla de la UE)', e.c.def <= 3],
        ['Apoyo ciudadano de 50 o más', e.ap.total >= 50 - 1e-9]
      ];
      const n = cambios ? crit.filter(c => c[1]).length : 0;
      // El título y la frase dependen de QUÉ objetivos se cumplen, no solo de cuántos
      const [okD, okR, okA] = crit.map(c => c[1]);
      const tit = !cambios ? 'Todavía no has gobernado' : ['Las cuentas no cuadran', 'Presupuesto mejorable', 'Buen presupuesto', '¡Presupuesto de matrícula!'][n];
      const lema = !cambios ? 'Este es el presupuesto real. Cambia algo y vuelve a ver cómo te va.'
        : n === 3 ? 'Cuentas en regla y la gente contenta. ¡Así se gobierna!'
        : n === 0 ? 'El déficit ha subido y la gente no está contenta. Prueba otra combinación.'
        : okD && okR ? 'Cumples la regla europea del déficit. Falta convencer a más gente.'
        : okD && okA ? 'Has evitado que suba el déficit y la gente está contenta. ¿Puedes bajarlo del 3 %?'
        : okR && okA ? 'Cumples la regla europea y la gente está contenta, aunque el déficit ha subido un poco.'
        : okD ? 'Has evitado que suba el déficit, pero la gente no está contenta. ¿Puedes conseguir más apoyo?'
        : okA ? 'La gente está contenta, pero el déficit ha subido. ¿Puedes pagarlo sin perder apoyo?'
        : 'Cumples la regla europea, pero el déficit ha subido y la gente no está contenta.';
      const expr = !cambios ? 'normal' : n >= 2 ? 'contento' : n === 1 ? 'normal' : 'preocupado';
      // Voz que lee el título y la frase (mismo orden de casos que «lema»)
      this.voz = !cambios ? 'sin-cambios' : n === 3 ? 'matricula' : n === 0 ? 'no-cuadran' : okD && okR ? 'falta-apoyo' : okD && okA ? 'bajar-del-3'
        : okR && okA ? 'deficit-sube-poco' : okD ? 'mas-apoyo' : okA ? 'pagarlo' : 'regla-sin-apoyo';
      this.n = n; this.cambios = cambios;
      let conf = '';
      if (n === 3 && !reducido()) for (let i = 0; i < 40; i++) conf += `<i style="left:${(i * 47) % 100}%;background:${['#F2C45B', '#20B99A', '#3986F6', '#EF716B', '#F49B48'][i % 5]};--d:${(i % 10) * .12 + .6}s"></i>`;
      const est = [0, 1, 2].map(i => Medallas.estrella(i < n).replace('<svg ', `<svg style="--i:${i}" `)).join('');
      const filas = this.filas(e);
      return `<div class="res-heroe">
  <div class="confeti">${conf}</div>
  <p class="etiqueta">${cambios ? 'Tu propuesta de presupuesto' : 'Resultados'}</p>
  <h1>${tit}</h1><p class="lema">${lema}</p>
  <div class="res-av ${n === 3 ? 'celebra' : ''}">${Personaje.img(yo().pj, expr, 'Tu personaje')}</div>
  <div class="estrellas-res">${est}</div>
  <div class="criterios">${crit.map(([t, ok]) => `<div class="${cambios && ok ? 'ok' : ''}">${I('estrella', 18)}<span>${t}</span></div>`).join('')}</div>
</div>
<div class="contenedor con-nav res-cuerpo">
  ${!cambios ? `<section class="tarjeta ejemplo aparece"><span class="tile" style="width:48px;height:48px">${I('dado', 24, '#fff')}</span><p>¿Quieres ver cómo quedaría? Prueba una propuesta de ejemplo: más sanidad y educación, menos gasto en administración, 1 punto más de IVA general y 2 de impuesto de sociedades.</p><button class="btn btn-oro" data-acc="ejemplo">Probar</button></section>` : ''}
  <section class="tarjeta aparece" style="--i:1"><h3>Medallas</h3><div class="medallas" style="margin-top:10px">
    ${MEDALLAS.map((m, i) => { const ok = m.ok(e); return `<div class="medalla ${ok ? 'si' : 'no'}" style="--i:${i}">${Medallas.medalla(m, ok)}${esc(m.nombre)}<small>${esc(m.txt)}</small></div>`; }).join('')}
  </div></section>
  <div class="dos" style="margin-top:12px">
    <section class="tarjeta aparece" style="--i:2"><h3>Antes y después</h3><p class="etiqueta" style="margin:4px 0 14px">Presupuesto real · tu propuesta</p><div class="comparar">${filas}</div></section>
    <section class="tarjeta aparece grafico-deuda" style="--i:3"><h3>La deuda en 5 años</h3><p class="etiqueta" style="margin:4px 0 10px">% del PIB</p>${this.grafico(e)}
      <div class="leyenda-linea"><span><i style="background:#B9C5D3"></i>Sin cambios</span><span><i style="background:var(--electrico)"></i>Tu propuesta</span></div>
      <p class="nota">${I('info', 16)}<span>La UE pide no pasar del 60 %. Cálculo simplificado con el crecimiento previsto del PIB.</span></p></section>
  </div>
  ${e.eco ? `<section class="tarjeta aparece" style="--i:4;margin-top:12px"><h3>Efectos en la economía</h3><p class="etiqueta" style="margin:4px 0 12px">Estimación simplificada · primer año</p>
    <div class="datos3"><div class="dato"><b class="num">${(e.eco.dPIBpct >= 0 ? '+' : '−') + fmt(Math.abs(e.eco.dPIBpct), 2)} %</b><small>PIB</small></div>
      <div class="dato"><b class="num">${(e.eco.empleos >= 0 ? '+' : '−') + fmt(Math.abs(e.eco.empleos), 0)}</b><small>empleos</small></div>
      <div class="dato"><b class="num">${(e.eco.ipc >= 0 ? '+' : '−') + fmt(Math.abs(e.eco.ipc), 1)}</b><small>puntos de IPC</small></div></div>
    ${largoPlazo(e.eco)}
    <button class="btn btn-claro btn-ancho" style="margin-top:12px" data-acc="eco">${I('info', 18)} ¿Cómo se calcula?</button></section>` : ''}
  ${EVENTO && EVENTO.opcion ? (() => { const ev = evDato(EVENTO.id); return `<section class="tarjeta aparece" style="--i:4;margin-top:12px"><h3>Evento del año</h3><p class="etiqueta" style="margin:4px 0 10px">Gravedad ${(GRAV_TXT[EVENTO.grav] || EVENTO.grav)} · ${millones(EVENTO.impacto)}</p>
    <p style="font-weight:800">${esc(ev.titular_en_el_juego)}</p><p class="nota">${I('check', 16)}<span>Tu respuesta: ${esc(ev['opcion_' + EVENTO.opcion])}</span></p>
    <button class="btn btn-claro btn-ancho" style="margin-top:10px" data-acc="evento-ver">Esto pasó de verdad</button></section>`; })() : ''}
  <section class="tarjeta aparece" style="--i:4;margin-top:12px"><h3>¿Quién gana y quién pierde?</h3><p class="etiqueta" style="margin:4px 0 6px">Cambio de dinero por persona y apoyo de cada grupo</p>
    <div class="grupos">${e.ap.prin.slice().sort((x, y) => y.personas - x.personas).map(g => this.grupo(g)).join('')}</div>
    <div class="quienes" style="margin-top:12px">${e.ap.capas.map(g => `<span class="chip ${g.sat >= 52.5 ? 'baja' : g.sat <= 47.5 ? 'alerta' : ''}">${esc(g.nombre.replace(/ \(.*\)/, ''))}: ${fmt(g.sat, 0)}</span>`).join('')}</div>
    ${Math.abs(e.ap.justicia || 0) >= 0.05 ? `<p class="nota">${I('balanza', 16)}<span>${e.ap.justicia > 0 ? `Las rentas altas pagan ${millones(e.ap.pagoRicos)} más. El resto lo ve más justo y su apoyo sube` : `Las rentas altas pagan ${millones(-e.ap.pagoRicos)} menos. El resto lo ve injusto y su apoyo baja`} ${fmt(Math.abs(e.ap.justicia), 1)} puntos de media, más en los grupos con menos renta (estimación).</span></p>` : ''}
    ${(e.ap.protesta || 0) >= 0.05 ? `<p class="nota">${I('alerta', 16)}<span>Protestas y huelgas: ${e.ap.prin.filter(g => g.sat < 30).map(g => esc(g.nombre.replace(/ \(.*\)/, '').toLowerCase())).join(', ') || 'algún grupo'} ${e.ap.prin.filter(g => g.sat < 30).length > 1 ? 'están' : 'está'} muy enfadados y el apoyo total baja ${fmt(e.ap.protesta, 1)} puntos más.</span></p>` : ''}
    <p class="nota">${I('info', 16)}<span>Es una simulación simplificada, no una encuesta real. Los grupos de colores no se solapan y suman toda la población de 16 años o más.</span></p>
    <button class="btn btn-claro btn-ancho" style="margin-top:12px" data-metro="apoyo">${I('info', 18)} ¿Cómo se calcula el apoyo?</button>
  </section>
  <div class="acciones">
    <button class="btn btn-claro" data-ir="#resumen">${I('atras', 20)} Seguir gobernando</button>
    <button class="btn btn-azul" data-acc="pdf">${I('pdf', 20)} Informe PDF</button>
  </div>
  <div class="acciones" style="margin-top:10px">
    <button class="btn btn-claro" data-acc="exportar">${I('flecha', 18)} Guardar copia de la partida</button>
    <button class="btn btn-claro" data-acc="importar">${I('reiniciar', 18)} Cargar una copia</button>
  </div>
  <button class="creditos-link oscuro" data-acc="creditos">${AUTORIA} · Créditos y licencia</button>
</div>`;
    },
    filas(e) {
      const par = (t, a, b, f, esc2, malSiSube) => {
        const w = v => Math.min(100, Math.abs(v) / esc2 * 100);
        const dd = b - a, col = Math.abs(dd) < 1e-6 ? 'var(--electrico)' : (dd > 0) === malSiSube ? 'var(--coral)' : 'var(--turquesa)';
        return `<div class="comp"><b>${t}</b><div class="pares"><div class="par antes"><span class="barra"><i data-w="${w(a)}"></i></span><span class="num">${f(a)}</span></div>
          <div class="par"><span class="barra"><i data-w="${w(b)}" style="--c:${col}"></i></span><span class="num" style="color:${col === 'var(--electrico)' ? '' : col}">${f(b)}</span></div></div></div>`;
      };
      const m = Math.max(e.c.G, e.c.I, BASE.c.G, BASE.c.I);
      const ms = Math.max(Math.abs(e.c.saldo), Math.abs(BASE.c.saldo), 1);
      return par('Ingresos', BASE.c.I, e.c.I, v => millones(v), m, false) + par('Gastos', BASE.c.G, e.c.G, v => millones(v), m, true) +
        (e.eco && Math.abs(e.efEco || 0) >= 0.5 ? par('Efecto en la economía', 0, e.efEco, v => millones(v, true), ms, false) : '') +
        par(e.c.saldo < 0 ? 'Déficit' : 'Superávit', BASE.c.saldo, e.c.saldo, v => millones(v, true), ms, false) +
        par(e.c.def < 0 ? 'Déficit o superávit (% PIB)' : 'Déficit (% PIB)', BASE.c.def, e.c.def, v => v < 0 ? 'superávit ' + pct1(-v) : pct1(v), 8, true) + par('Deuda en 5 años', BASE.deuda, e.deuda, pct1, 150, true) +
        par('Apoyo', BASE.ap.total, e.ap.total, v => fmt(v, 1), 100, false);
    },
    grafico(e) {
      const a = BASE.d5, b = e.d5, W = 420, H = 230, L = 50, R = 12, T = 18, B = 30;
      const vals = [...a, ...b].map(x => x.pct);
      let lo = Math.floor(Math.min(...vals) - 2), hi = Math.ceil(Math.max(...vals) + 2);
      const X = i => L + i * (W - L - R) / (a.length - 1), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
      const path = s => s.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.pct).toFixed(1)).join(' ');
      const len = s => s.reduce((acc, p, i) => i ? acc + Math.hypot(X(i) - X(i - 1), Y(p.pct) - Y(s[i - 1].pct)) : 0, 0) + 2;
      let ejes = '';
      const paso = Math.max(1, Math.round((hi - lo) / 4));
      for (let v = Math.ceil(lo / paso) * paso; v <= hi; v += paso) ejes += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="#E2E8F0"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="14" font-weight="700" fill="#8494A8">${v} %</text>`;
      a.forEach((p, i) => { ejes += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="14" font-weight="700" fill="#8494A8">${i === 0 ? 'Hoy' : '+' + i}</text>`; });
      const ult = b[b.length - 1];
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolución de la deuda en 5 años">${ejes}
        <path class="linea" d="${path(a)}" stroke="#B9C5D3" style="--l:${len(a)}"/>
        <path class="linea" d="${path(b)}" stroke="#3986F6" style="--l:${len(b)};animation-delay:.6s"/>
        ${b.map((p, i) => `<circle class="punto" style="--i:${i + 2}" cx="${X(i)}" cy="${Y(p.pct)}" r="5" fill="#fff" stroke="#3986F6" stroke-width="3"/>`).join('')}
        <g class="punto" style="--i:8"><rect x="${X(b.length - 1) - 92}" y="${Y(ult.pct) - 36}" width="84" height="26" rx="8" fill="#14263D"/><text x="${X(b.length - 1) - 50}" y="${Y(ult.pct) - 18}" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">${pct1(ult.pct)}</text></g>
      </svg>`;
    },
    grupo(g) {
      const eur = g.eur, col = eur > 0.5 ? 'var(--turquesa-osc)' : eur < -0.5 ? 'var(--coral-osc)' : 'var(--tinta-3)';
      const pers = g.personas >= 1e6 ? fmt(g.personas / 1e6, 1) + ' millones' : fmt(g.personas, 0);
      return `<div class="grupo"><span class="cara">${Personaje.caraGrupo(g.id, exprDe(g.sat)) || cara(CARAS[g.id] || CFG_DEF, exprDe(g.sat))}</span>
        <div><h4>${esc(g.nombre)}</h4><p class="meta">${pers} de personas</p><div class="barra"><i data-w="${g.sat}" style="--c:${g.sat >= 52.5 ? 'var(--turquesa)' : g.sat <= 47.5 ? 'var(--coral)' : 'var(--dorado)'}"></i></div></div>
        <div class="der" style="color:${col}">${Math.abs(eur) < 0.5 ? '±0 €' : signo(eur, x => fmt(x, 0)) + ' €'}<small>al año por persona</small><small>apoyo ${fmt(g.sat, 0)}</small></div></div>`;
    },
    montar(el) {
      barras(el);
      if (this.cambios) { Sonido.estrellas(this.n); if (this.n === 3) setTimeout(() => Sonido.efecto('fanfarria'), 1500); }
      // La voz solo se repite si el resultado ha cambiado desde la última vez que se oyó
      if (this.voz !== vozResultados) setTimeout(() => { if (actual && actual.r === 'resultados' && Sonido.voz('resultados-' + this.voz)) vozResultados = this.voz; }, this.cambios ? 1900 : 400);
    }
  };
  let vozResultados = null;


  // =====================================================================
  //  Tipos impositivos (tramos del IRPF e IVA, sociedades, cotizaciones)
  // =====================================================================
  const QUIEN_TRAMO = {
    'I02.T21': 'Casi todo: ropa, móviles, coches, gasolina…', 'I02.T10': 'Comida en general, restaurantes, transporte, obras en casa…',
    'I02.T4': 'Pan, leche, fruta, verdura, libros, medicinas…', 'I01.TAH': 'Intereses del banco, dividendos y lo que se gana al vender acciones o casas',
    'I01.IS': 'Lo pagan las empresas sobre sus beneficios', 'I04.EMP': 'Lo paga la empresa por cada trabajador (% del sueldo)',
    'I04.TRAB': 'Sale de la nómina del trabajador (% del sueldo)', 'I04.AUT': 'Lo paga cada autónomo (% de su base de cotización)'
  };
  function filaTipo(tid, nombre, paso) {
    const t = D.tramos.find(x => x.id === tid);
    const sub = QUIEN_TRAMO[tid] || (t ? `Renta que se paga en este tramo: ${millones(t.imp)}` : '');
    return `<div class="tipo" data-tipo="${tid}">
      <div class="tipo-info"><b>${esc(nombre)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>
      <div class="tipo-ctrl"><button class="paso-t" data-tp="${tid}" data-d="${-paso}" aria-label="Bajar ${fmt(paso, 1)} puntos">−</button>
        <div class="tipo-val"><b class="num" data-t="v">–</b><small class="num" data-t="a"></small></div>
        <button class="paso-t" data-tp="${tid}" data-d="${paso}" aria-label="Subir ${fmt(paso, 1)} puntos">+</button></div>
      <span class="tipo-dif num" data-t="dif"></span></div>`;
  }
  function filasTipos(pid) {
    const tr = J.tramosDe(pid);
    if (tr.length) return tr.map(t => filaTipo(t.id, t.nombre.replace(/ \(\d+(,\d+)? %\)$/, ''), 1)).join('');
    if (J.tiposPartida[pid] != null) return filaTipo(pid, 'Tipo', pid.startsWith('I04') ? 0.5 : 1);
    return '';
  }
  // Lo que cambia la recaudación por un tramo o un tipo: el mismo cálculo que el total (en Economista e Imprevistos,
  // ya con lo que se escapa), para que las cifras de cada fila sumen lo que sale arriba
  function deltaDe(tid) {
    if (D.tramos.some(x => x.id === tid)) return J.deltaTramo(tid);
    return J.tiposPartida[tid] ? J.deltaTipo(tid) : 0;
  }
  function refrescarTipos(root) {
    $$('[data-tipo]', root).forEach(f => {
      const tid = f.dataset.tipo, base = J.tipoActual(tid), pts = J.st.pts[tid] || 0, dec = (base % 1 || pts % 1) ? 2 : 0;
      $('[data-t="v"]', f).textContent = fmt(base + pts, dec) + ' %';
      $('[data-t="a"]', f).textContent = pts ? `real: ${fmt(base, dec)} %` : '';
      f.classList.toggle('sube', pts > 0); f.classList.toggle('baja', pts < 0);
      const dd = deltaDe(tid), el = $('[data-t="dif"]', f);
      el.textContent = Math.abs(dd) >= 0.05 ? millones(dd, true) : '';
      el.className = 'tipo-dif num ' + (dd > 0 ? 'mas' : dd < 0 ? 'menos' : '');
    });
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-tp]'); if (!b) return;
    const tid = b.dataset.tp;
    Sonido.efecto(parseFloat(b.dataset.d) > 0 ? 'subir' : 'bajar');
    editar();
    J.setPts(tid, (J.st.pts[tid] || 0) + parseFloat(b.dataset.d));
    cambio();
  });

  // =====================================================================
  //  INGRESOS E IMPUESTOS
  // =====================================================================
  const COL_ING = { I01: '#20B99A', I02: '#3986F6', I03: '#8B6CF2', I04: '#F49B48', I05: '#C5D0DD' };
  const Ingresos = {
    html() {
      const R = D.hijos.INGRESO;
      const dc = id => D.D.find(x => x.pid === id && x.tipo === 'deja_de_cobrar');
      const dato = id => D.D.find(x => x.id === id);
      const tarjetaImp = (pid, titulo, extra, i) => `<section class="tarjeta imp aparece" style="--i:${i}" id="imp-${pid.replace('.', '-')}">
        <div class="imp-cab">${Iconos.ficha(pid, 48)}<div><h3>${esc(titulo)}</h3><p class="imp-rec"><span>Recauda</span> <b class="num" data-rec="${pid}">–</b> <span class="num" data-recd="${pid}"></span></p></div>
        <button class="btn-ico claro" data-ir="#ficha/${pid}" aria-label="Ver la ficha">${I('info', 20)}</button></div>
        <div class="tipos">${filasTipos(pid)}</div>${extra || ''}</section>`;
      const nota = (txt) => `<p class="nota">${I('info', 16)}<span>${txt}</span></p>`;
      const irpfDc = dc('I01.IRPF'), ivaDc = dc('I02.IVA'), nopaga = dato('I01.D.NOPAGA');
      const otros = Object.values(D.P).filter(p => J.esIngreso(p.id) && !D.hijos[p.id] && !J.tramosDe(p.id).length && J.tiposPartida[p.id] == null && !J.tramosDe(p.padre).length && !J.bloqueada(p.id))
        .sort((a, b) => b.imp - a.imp);
      return `${hudHTML()}
<div class="contenedor con-nav">
  <div class="saludo aparece"><div><p class="etiqueta">Ingresos</p><h1>¿De dónde sale el dinero?</h1><p>Sube o baja los impuestos y mira cuánto se recauda.</p></div></div>
  ${guiaReto('ingresos')}
  <section class="tarjeta aparece" style="--i:1">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px"><div><h3>Lo que entra</h3><p class="etiqueta" style="margin-top:4px">Todas las administraciones</p></div><b class="num" style="font-size:var(--t-xl)" data-k="ti">–</b></div>
    <div class="apilada" style="height:30px">${R.map(id => `<i data-w="${D.P[id].imp / D.P.INGRESO.imp * 100}" style="background:${COL_ING[id]}"></i>`).join('')}</div>
    <div class="leyenda">${R.map(id => `<div><i style="background:${COL_ING[id]}"></i><span>${esc(D.P[id].nombre)}</span><b class="num">${J.de1000(D.P[id].imp, D.P.INGRESO.imp).txt}</b></div>`).join('')}</div>
    <p class="nota">${I('moneda', 16)}<span>Las cifras de la derecha son de cada 1.000 € que entran.</span></p>
  </section>
  ${tarjetaImp('I01.IRPF', 'IRPF: impuesto sobre la renta', nota(`Cada tramo paga su % solo por la parte de la renta que cae en él.${nopaga ? ` El ${fmt(nopaga.imp, 1)} % de las declaraciones no paga nada.` : ''}${irpfDc ? ` Con deducciones y rebajas, Hacienda deja de cobrar ${millones(irpfDc.imp)}.` : ''}`), 2)}
  ${tarjetaImp('I02.IVA', 'IVA', ivaDc ? nota(`Con los tipos reducidos y lo que no paga IVA, Hacienda deja de cobrar ${millones(ivaDc.imp)} al año.`) : '', 3)}
  ${tarjetaImp('I01.IS', 'Impuesto de sociedades', nota('El tipo general es el 25 %. Muchas empresas pagan menos por deducciones y tipos reducidos.'), 4)}
  <section class="tarjeta imp aparece" style="--i:5"><div class="imp-cab">${Iconos.ficha('I04', 48)}<div><h3>Cotizaciones sociales</h3><p class="imp-rec"><span>Recaudan</span> <b class="num" data-rec="I04">–</b> <span class="num" data-recd="I04"></span></p></div>
    <button class="btn-ico claro" data-ir="#ficha/I04" aria-label="Ver la ficha">${I('info', 20)}</button></div>
    <div class="tipos">${filaTipo('I04.EMP', 'Lo que paga la empresa', 0.5)}${filaTipo('I04.TRAB', 'Lo que paga el trabajador', 0.5)}${filaTipo('I04.AUT', 'Cuota de los autónomos', 0.5)}</div>
    ${nota('Con las cotizaciones se pagan sobre todo las pensiones, el paro y las bajas.')}</section>
  <section class="tarjeta aparece" style="--i:6"><h3>Otros impuestos e ingresos</h3><p class="etiqueta" style="margin:4px 0 6px">Toca uno para cambiar lo que se recauda</p>
    ${otros.map(p => `<button class="subp" data-ir="#ficha/${p.id}"><span><h4>${esc(p.nombre)}</h4><span class="barra" style="height:7px"><i data-w="${p.imp / otros[0].imp * 100}" style="--c:${COL_ING[p.id.slice(0, 3)] || '#C5D0DD'}"></i></span></span><span class="der"><span class="num" data-sub="${p.id}">${millones(p.imp)}</span>${I('flecha', 18)}</span></button>`).join('')}
  </section>
</div>`;
    },
    montar(el) { barras(el); },
    refrescar(el, e) {
      fijar($('[data-k="ti"]', el), e.c.I, v => millones(v));
      $$('[data-rec]', el).forEach(x => { const id = x.dataset.rec; x.textContent = millones(J.efReal(id)); });
      $$('[data-recd]', el).forEach(x => { const id = x.dataset.recd, d = J.efReal(id) - D.P[id].imp; x.textContent = Math.abs(d) >= 0.05 ? `(${millones(d, true)})` : ''; x.style.color = d > 0 ? 'var(--turquesa-osc)' : 'var(--coral-osc)'; });
      $$('[data-sub]', el).forEach(x => { x.textContent = millones(J.efReal(x.dataset.sub)); });
      refrescarTipos(el);
    }
  };

  // =====================================================================
  //  PENSIONES
  // =====================================================================
  const PENSIONES = [
    { id: 'F10.2.JUB', nombre: 'Jubilación', ico: 'pension' },
    { id: 'F10.3.VIUD', nombre: 'Viudedad', ico: 'personas' },
    { id: 'F10.1.IP', nombre: 'Incapacidad permanente', ico: 'F07' },
    { id: 'F10.3.ORF', nombre: 'Orfandad', ico: 'F10' },
    { id: 'F10.3.FAM', nombre: 'A favor de familiares', ico: 'personas' },
    { id: 'F10.2.NOCONT', nombre: 'No contributivas', ico: 'moneda', nota: 'Para mayores que no cotizaron lo suficiente. Las de invalidez se cambian a la vez con «Subir o bajar todas».' },
    { id: 'F10.2.CLPAS', nombre: 'Clases pasivas (funcionarios)', ico: 'cupula' }
  ];
  const IDS_PENS = PENSIONES.filter(p => !p.d).map(p => p.id).concat('F10.2.MIN', 'F10.1.NOCONT');
  const Pensiones = {
    html() {
      const dat = (id, t) => D.D.find(x => x.pid === id && x.tipo === t);
      const num = PENSIONES.reduce((a, p) => a + ((dat(p.d || p.id, 'num_pensiones') || {}).imp || 0), 0);
      const ipc = D.par.P_IPC_PENSIONES;
      return `${hudHTML()}
<div class="pens-heroe"><div class="contenedor">
  <button class="btn-ico oscuro volver-pens" data-ir="#panel" aria-label="Volver al panel">${I('atras', 22)}</button>
  <p class="etiqueta" style="color:var(--dorado)">La partida más grande del presupuesto</p>
  <h1>Pensiones</h1>
  <div class="pens-cifras"><div><b class="num">${fmt(num / 1e6, 2)} M</b><small>pensiones cada mes</small></div><div><b class="num" data-k="pg">–</b><small>gasto al año en estas pensiones</small></div><div><b class="num">${D.par.P_PAGAS} pagas</b><small>al año</small></div></div>
</div></div>
<div class="contenedor con-nav" style="margin-top:-28px;position:relative">
  <section class="control aparece">
    <div class="cab"><h2>Subir o bajar todas a la vez</h2></div>
    <div class="pct-grande num" data-k="pctg">0 %</div><p class="pct-sub" data-k="pcts">El mismo % para todas las pensiones</p>
    <div class="deslizador"><button class="paso" data-todas="-1" aria-label="Bajar todas un 1 %">−1 %</button>
      <input type="range" min="-30" max="30" step="1" value="0" aria-label="Cambio de todas las pensiones" data-k="rango">
      <button class="paso" data-todas="1" aria-label="Subir todas un 1 %">+1 %</button></div>
    <div class="marcas" style="padding:0 68px"><span>−30 %</span><span>0</span><span>+30 %</span></div>
    ${ipc ? `<div class="control-pie"><button class="btn btn-oro" data-todas="ipc">${I('subida', 18)} Subir con el IPC (+${fmt(ipc, 1)} %)</button><button class="btn btn-cristal" data-todas="0">${I('reiniciar', 18)} Como estaban</button></div>` : ''}
    <div class="frase-1000" data-k="pfr">${I('pension', 20)}<span data-k="pfr-t">–</span></div>
  </section>
  <div class="titulo-sec"><div><h2>Cada tipo de pensión</h2><p>Número, pensión media al mes y gasto al año</p></div></div>
  <div class="rejilla-fun">${PENSIONES.map((p, i) => {
        const n = dat(p.d || p.id, 'num_pensiones'), m = dat(p.d || p.id, 'pension_media');
        return `<section class="tarjeta pens aparece" style="--i:${i + 1}" data-pens="${p.id}" data-pm="${m ? m.imp : ''}">
          <div class="pens-cab">${Iconos.ficha(p.ico === 'pension' || p.ico === 'personas' || p.ico === 'moneda' || p.ico === 'cupula' ? 'F10' : p.ico, 44)}<h3>${esc(p.nombre)}</h3><span class="chip" data-p="chip">0 %</span></div>
          <div class="datos3">
            <div class="dato"><b class="num">${n ? (n.imp >= 1e6 ? fmt(n.imp / 1e6, 2) + ' M' : fmt(n.imp, 0)) : '–'}</b><small>pensiones</small></div>
            <div class="dato"><b class="num" data-p="m">${m ? fmt(m.imp, 0) + ' €' : '–'}</b><small>media al mes</small></div>
            <div class="dato"><b class="num" data-p="g">–</b><small>${p.d ? 'gasto de toda la partida' : 'gasto al año'}</small></div>
          </div>
          <div class="pens-ctrl"><button class="paso-t" data-pp="${p.id}" data-d="-1" aria-label="Bajar un 1 %">−</button><span class="num" data-p="txt">Sin cambios</span><button class="paso-t" data-pp="${p.id}" data-d="1" aria-label="Subir un 1 %">+</button></div>
          ${p.nota ? `<p class="nota">${I('info', 16)}<span>${esc(p.nota)}</span></p>` : ''}
        </section>`;
      }).join('')}</div>
  <button class="tarjeta mas-pronto aparece" style="--i:9;margin-top:12px;width:100%;text-align:left" data-ir="#ficha/F10">${Iconos.ficha('F10', 44)}<span><b style="color:var(--tinta)">Resto de ayudas sociales</b><br>Paro, bajas por enfermedad, ayudas a familias y contra la pobreza.</span>${I('flecha', 20)}</button>
</div>`;
    },
    montar(el) {
      const r = $('[data-k="rango"]', el);
      let arrastra = false;
      const todas = (v, sinHist) => { editar(); IDS_PENS.forEach((id, i) => J.setPct(id, v, sinHist || i > 0)); cambio(); };
      r.addEventListener('input', () => { todas(+r.value, arrastra); arrastra = true; });
      r.addEventListener('change', () => { arrastra = false; });
      el.addEventListener('click', ev => {
        const t = ev.target.closest('[data-todas],[data-pp]'); if (!t) return;
        if (t.dataset.pp) { const id = t.dataset.pp; Sonido.efecto(+t.dataset.d > 0 ? 'subir' : 'bajar'); editar(); J.setPct(id, Math.round(J.st.pct[id] || 0) + +t.dataset.d); cambio(); return; }
        const v = t.dataset.todas;
        const actual = J.st.pct['F10.2.JUB'] || 0;
        Sonido.efecto(v === '0' ? 'reiniciar' : +v < 0 ? 'bajar' : 'subir');
        todas(v === 'ipc' ? D.par.P_IPC_PENSIONES : v === '0' ? 0 : Math.round(actual) + +v);
        if (v === 'ipc') aviso(`Todas las pensiones suben un ${fmt(D.par.P_IPC_PENSIONES, 1)} %, como el IPC`, 'subida');
      });
    },
    refrescar(el, e) {
      const q = k => $(`[data-k="${k}"]`, el);
      const total = IDS_PENS.reduce((a, id) => a + J.efReal(id), 0), base = IDS_PENS.reduce((a, id) => a + D.P[id].imp, 0);
      q('pg').textContent = millones(total);
      const pcs = IDS_PENS.map(id => J.st.pct[id] || 0), igual = pcs.every(v => v === pcs[0]), pc = igual ? pcs[0] : null;
      const r = q('rango'); r.value = pc ?? 0;
      const pos = ((pc ?? 0) + 30) / 60 * 100;
      r.style.setProperty('--pista', (pc ?? 0) > 0 ? `linear-gradient(90deg,rgba(255,255,255,.14) 50%,var(--naranja) 50%,var(--naranja) ${pos}%,rgba(255,255,255,.14) ${pos}%)` : (pc ?? 0) < 0 ? `linear-gradient(90deg,rgba(255,255,255,.14) ${pos}%,#7FE3CC ${pos}%,#7FE3CC 50%,rgba(255,255,255,.14) 50%)` : 'rgba(255,255,255,.14)');
      const g = q('pctg');
      g.textContent = pc == null ? 'Distintas' : pctTxt(pc);
      g.className = 'pct-grande num ' + (pc > 0 ? 'sube' : pc < 0 ? 'baja' : '');
      const dif = total - base;
      q('pcts').textContent = Math.abs(dif) > 0.5 ? `Gasto en pensiones: ${millones(total)} (${millones(dif, true)} al año)` : 'El mismo % para todas las pensiones';
      const mJ = D.D.find(x => x.pid === 'F10.2.JUB' && x.tipo === 'pension_media').imp, pj = J.st.pct['F10.2.JUB'] || 0;
      q('pfr-t').textContent = pj ? `Una pensión media de jubilación (${fmt(mJ, 0)} €) cambiaría ${signo(mJ * pj / 100, x => fmt(x, 2))} € al mes, ${signo(mJ * pj / 100 * D.par.P_PAGAS, x => fmt(x, 0))} € al año.` : `La pensión media de jubilación es de ${fmt(mJ, 2)} € al mes, en ${D.par.P_PAGAS} pagas.`;
      $$('[data-pens]', el).forEach(c => {
        const id = c.dataset.pens, v = J.efReal(id), p = J.st.pct[id] || 0, m = +c.dataset.pm;
        $('[data-p="g"]', c).textContent = millones(v);
        const ch = $('[data-p="chip"]', c); ch.textContent = pctTxt(p); ch.className = 'chip ' + (p > 0 ? 'sube' : p < 0 ? 'baja' : '');
        $('[data-p="m"]', c).textContent = m ? fmt(m * (1 + p / 100), 0) + ' €' : '–';
        $('[data-p="txt"]', c).textContent = !p ? 'Sin cambios' : m ? `${signo(m * p / 100, x => fmt(x, 2))} € al mes por pensión` : `${millones(v - D.P[id].imp, true)} al año`;
        c.classList.toggle('cambiada', !!p);
      });
    }
  };


  // =====================================================================
  //  RETOS
  // =====================================================================
  // ---------- A quién afecta una partida (se abre con un botón en la ficha) ----------
  function hojaQuien(id) {
    const P = D.P[id], ing = J.esIngreso(id);
    const grupos = (P.grupos || '').split(';').map(s => s.trim().split(':')).filter(g => g[0]);
    const nombre = g => g === 'todos' ? 'Toda la población' : (D.grupos.find(x => x.id === g) || { nombre: g }).nombre;
    const orden = { alta: 0, media: 1, baja: 2 };
    grupos.sort((a, b) => (orden[a[1]] ?? 3) - (orden[b[1]] ?? 3));
    abrirHoja(`<p class="etiqueta">${esc(P.nombre)}</p><h2>¿Quién lo nota si ${ing ? 'lo' : 'la'} cambias?</h2>
      <p class="explica">Son los grupos cuyo apoyo sube o baja si cambias ${ing ? 'este ingreso' : 'esta partida'}. Cuanto más les afecta, más cambia su apoyo.</p>
      <div class="quien-lista">${grupos.map(([g, n]) => `<div class="quien-fila"><span>${esc(nombre(g))}</span><span class="chip ${n === 'alta' ? 'oro' : ''}">${n === 'alta' ? 'Mucho' : n === 'media' ? 'Algo' : 'Poco'}</span></div>`).join('')}</div>`);
  }

  // ---------- Guía del reto: qué partidas puedes cambiar y cuál toca ahora ----------
  function partidasReto() {
    if (!RETO) return [];
    // Partidas (llevan a su ficha) y tramos o tipos de impuestos (llevan a Ingresos)
    return RETO.rg.libres().map(x => {
      if (D.P[x]) return { id: x, nombre: D.P[x].nombre, ir: '#ficha/' + x, hecha: !!(J.st.pct[x] || J.st.pts[x] || J.tramosDe(x).some(t => J.st.pts[t.id])) };
      const t = D.tramos.find(t => t.id === x);
      return t ? { id: x, nombre: t.nombre, ir: '#ingresos', hecha: !!J.st.pts[x] } : null;
    }).filter(Boolean);
  }
  function guiaReto(actual, enHoja) {
    const ps = partidasReto();
    // Retos sin lista de partidas: en el panel se recuerda el objetivo y cómo terminar
    if (!ps.length) return RETO && (actual === null || actual === 'ingresos') && !enHoja ? `<section class="tarjeta guia-reto aparece">
      <div class="cab"><span class="chip oro">${I('retos', 14)} Reto ${RETO.r.orden} · ${esc(RETO.r.nombre)}</span></div>
      <p class="explica" style="margin-bottom:12px">${esc(RETO.r.texto)}</p>
      ${RETO.r.cambios.length ? `<p class="nota" style="margin:-4px 0 12px">${I('check', 16)}<span>El reto ya ha hecho este cambio por ti. Ahora te toca conseguir las estrellas.</span></p>` : ''}
      <div class="acciones"><button class="btn btn-claro" data-acc="reto-info">${I('info', 18)} Ver las estrellas</button><button class="btn btn-oro" data-acc="reto-fin">Terminar</button></div>
    </section>` : '';
    const n = ps.filter(p => p.hecha).length, sig = ps.find(p => !p.hecha && p.id !== actual);
    return `<section class="tarjeta guia-reto aparece">
      <div class="cab"><span class="chip oro">${I('retos', 14)} Reto ${RETO.r.orden}</span><b>Lo que tienes que cambiar · ${n} de ${ps.length} ${n === 1 ? "hecho" : "hechos"}</b></div>
      <div class="guia-lista">${ps.map(p => `<button class="guia-p ${p.hecha ? 'hecha' : ''} ${p.id === actual ? 'actual' : ''}" data-ir="${p.ir}"${p.ir === '#ingresos' ? ` data-ancla="${p.id}"` : ''}>${p.hecha ? I('check', 14) : '<i></i>'}<span>${esc(p.nombre)}</span></button>`).join('')}</div>
      ${sig && !(sig.ir === '#ingresos' && actual === 'ingresos') ? `<button class="btn btn-azul btn-ancho btn-varias" data-ir="${sig.ir}">Siguiente: ${esc(sig.nombre)} ${I('flecha', 18)}</button>` : sig ? `<p class="nota">${I('info', 16)}<span>Cambia estos tipos aquí abajo, con los botones + y −.</span></p>` : `<button class="btn btn-oro btn-ancho" data-acc="reto-fin">${I('retos', 18)} Terminar y ver estrellas</button>`}
    </section>`;
  }
  function guardarReto() {
    if (!RETO) { LS.set('reto', null); return; }
    LS.set('reto', { id: RETO.r.id, vistas: [...RETO.vistas], acierto: RETO.acierto, libre: RETO.libre, receta: RETO.receta || null });
  }
  let setPct0, setPts0;
  function instalarGuardas() {
    setPct0 = J.setPct; setPts0 = J.setPts;
    const guarda = (orig, unidad) => (id, v, sinHist) => {
      if (RETO) {
        const b = RETO.rg.bloqueo(id);
        if (b) { aviso(b, 'candado'); return false; }
        const l = RETO.rg.limites(id);
        if (v > l.max) { v = l.max; aviso(`En este reto no puedes subir ${unidad}`, 'candado'); }
        if (v < l.min) { v = l.min; aviso(`En este reto no puedes bajar ${unidad}`, 'candado'); }
      }
      orig(id, v, sinHist); return true;
    };
    J.setPct = guarda(setPct0, 'esta partida'); J.setPts = guarda(setPts0, 'este impuesto');
  }
  function aplicarCambiosReto(r) { for (const c of r.cambios) (c.pts ? setPts0 : setPct0)(c.id, c.v, true); }
  function estrellasReto(final) {
    if (!RETO) return [false, false, false];
    const lib = RETO.rg.libres();
    const e = estado();
    const recetas = new Set(LS.get('recetas', [])); if (RETO.receta) recetas.add(RETO.receta);
    const extra = { ha_abierto_fichas: lib.length > 0 && lib.every(x => RETO.vistas.has(x)), acierta_pregunta_inicial: RETO.acierto === true,
      receta_elegida: !!RETO.receta, años_jugados: final ? 5 : 0, recetas_probadas: final ? recetas.size : 0 };
    if (e.eco) extra.eco = { def: e.c.def, def5: e.eco.def5, saldo: e.c.saldo, deuda5: e.deuda, apoyo: e.ap.total, apoyoMin: e.apoyoMin };
    // Reto de la crisis: empleos al 5.º año frente a no hacer nada
    if (e.eco && RETO.r.avanzado && e.eco.anios && e.eco.anios.length) {
      const J0 = Motor.nuevo(D); J0.st.avanzado = true;
      const nada = Economia.calcular(J0, D, BASE, { recesion: true, shock: -0.03 * D.pib });
      extra.empleos_5 = e.eco.anios[e.eco.anios.length - 1].empleos;
      extra.empleos_5_sin_hacer_nada = nada.anios[nada.anios.length - 1].empleos;
    }
    try {
      return Retos.evaluar(RETO.r, J, D, BASE_RETO, extra);
    } catch (err) { console.error(err); return [false, false, false]; }
  }
  // Todos los retos están abiertos y se juegan en el orden que se quiera (el de la crisis, solo en Economista o Imprevistos)
  const desbloqueado = r => !r.avanzado || DIF !== 'basico';
  function destinoReto(r) {
    const ids = r.reglas.todoFija ? [...r.reglas.libres] : r.cambios.map(c => c.id);
    if (!ids.length) return '#panel';
    if (ids.every(x => D.tramos.some(t => t.id === x))) return '#ingresos';
    // Varias partidas sueltas (Cazabulos): todas en una sola pantalla
    if (r.reglas.todoFija && ids.length > 1 && ids.every(x => D.P[x])) return '#reto-lista';
    return r.reglas.todoFija ? '#ficha/' + ids[0] : '#panel';
  }
  function estrellasTxt(r, s) {
    return r.textoEstrellas.map((t, i) => `<div class="crit ${s && s[i] ? 'ok' : ''}">${'<span class="mini-est">' + I('estrella', 14) + '</span>'.repeat(1)}<span><b>${i + 1} ${i ? 'estrellas' : 'estrella'}:</b> ${esc(t)}</span></div>`).join('');
  }
  function fichaReto(r) {
    const lib = r.reglas.todoFija ? [...r.reglas.libres] : [];
    const cifra = r.cifra != null ? `<div class="dato" style="margin-top:12px"><b class="num">${r.cifraQue && r.cifraQue.includes('%') ? fmt(r.cifra, 1) + ' %' : millones(r.cifra)}</b><small>${esc((r.cifraQue || '').replace(/ \((millones de €|% del PIB)\)$/, ''))}</small></div>` : '';
    return `<p class="etiqueta">Reto ${r.orden}${progreso[r.id] ? ' · mejor: ' + '★'.repeat(progreso[r.id]) : ''}</p><h2>${esc(r.nombre)}</h2>
      <p class="explica">${esc(r.texto)}</p>${cifra}
      <h3 class="sub-h">Estrellas</h3><div class="crits">${estrellasTxt(r, null)}</div>
      ${lib.length && !(RETO && RETO.r === r) ? `<h3 class="sub-h">Partidas que puedes tocar</h3><div class="quienes">${lib.map(x => `<span class="chip">${esc((D.P[x] || D.tramos.find(t => t.id === x) || { nombre: x }).nombre)}</span>`).join('')}</div>` : ''}
      ${r.cambios.length ? `<p class="nota">${I('info', 16)}<span>Al empezar, el reto ya aplica el cambio que pide; tú tienes que conseguir el resto.</span></p>` : ''}`;
  }
  function abrirReto(id) {
    const i = RETOS.findIndex(x => x.id === id), r = RETOS[i];
    if (!r) return;
    if (r.avanzado && DIF === 'basico') { aviso('Este reto solo se juega en los modos Economista o Imprevistos. Cambia el modo tocando «Modo: Básico» arriba.', 'candado'); return; }
    abrirHoja(fichaReto(r) + `<div class="acciones" style="margin-top:16px"><button class="btn btn-claro" data-hoja="cerrar">Ahora no</button><button class="btn btn-oro" data-empezar="${r.id}">${I('retos', 20)} Empezar</button></div>`, h => {
      h.addEventListener('click', ev => {
        if (ev.target.closest('[data-hoja="cerrar"]')) cerrarHoja();
        else if (ev.target.closest('[data-empezar]')) { if (r.avanzado) recetaCrisis(r); else if (r.pregunta) pregunta(r); else empezarReto(r, null); }
      });
    });
  }
  function pregunta(r) {
    let primera = null;
    abrirHoja(`<p class="etiqueta">Antes de empezar</p><h2>${esc(r.pregunta.texto)}</h2><p class="explica">Elige una respuesta. Si aciertas a la primera, ganas una estrella extra.</p>
      <div class="opciones">${r.pregunta.opciones.map(o => `<button class="btn btn-claro btn-ancho" data-op="${esc(o)}">${esc(o)}</button>`).join('')}</div>`, h => {
      h.addEventListener('click', ev => {
        const b = ev.target.closest('[data-op]'); if (!b) return;
        const ok = b.dataset.op === r.pregunta.correcta;
        if (primera === null) primera = ok;
        Sonido.efecto(ok ? 'acierto' : 'fallo');
        if (ok) { b.classList.add('acierto'); setTimeout(() => empezarReto(r, primera), 700); }
        else { b.classList.add('fallo'); b.disabled = true; aviso('No es esa. Prueba otra vez.', 'info'); }
      });
    });
  }
  function empezarReto(r, acierto) {
    // La partida libre (con su noticia de Imprevistos, si la hay) se guarda y el reto empieza sin noticia
    const libre = RETO ? RETO.libre : { pct: { ...J.st.pct }, pts: { ...J.st.pts }, evento: EVENTO };
    J.st.pct = {}; J.st.pts = {};
    EVENTO = null; LS.set('evento', null); aplicarEvento();
    aplicarCambiosReto(r);
    RETO = { r, rg: Retos.reglas(D, r), vistas: new Set(), acierto, libre };
    guardarReto(); guardar(); cerrarHoja();
    aviso(`Reto ${r.orden}: ${r.nombre}`, 'retos');
    J.limpiarHist();
    irA(destinoReto(r));
    setTimeout(() => Sonido.voz('reto-' + r.id), 500);
  }
  function salirReto() {
    if (!RETO) return;
    J.st.pct = { ...(RETO.libre.pct || {}) }; J.st.pts = { ...(RETO.libre.pts || {}) };
    EVENTO = DIF === 'eventos' ? (RETO.libre.evento || null) : null; LS.set('evento', EVENTO); aplicarEvento();
    RETO = null; J.limpiarHist(); guardarReto(); guardar();
  }
  function irA(h) { if (location.hash === h) pintar(); else location.hash = h; }
  function infoReto() {
    if (!RETO) return;
    const s = estrellasReto();
    abrirHoja(fichaReto(RETO.r).replace(estrellasTxt(RETO.r, null), estrellasTxt(RETO.r, s)) + guiaReto(null, true) + `<div class="acciones" style="margin-top:16px"><button class="btn btn-claro" data-r="salir">Abandonar el reto</button><button class="btn btn-oro" data-r="fin">Terminar y ver estrellas</button></div>`, h => {
      h.addEventListener('click', ev => {
        const b = ev.target.closest('[data-r]'); if (!b) return;
        if (b.dataset.r === 'fin') terminarReto();
        else { salirReto(); cerrarHoja(); aviso('Has salido del reto. Vuelves a tu partida libre.', 'atras'); irA('#retos'); }
      });
    });
  }
  function terminarReto() {
    if (!RETO) return;
    const r = RETO.r, s = estrellasReto(true), n = s.filter(Boolean).length;
    if (RETO.receta) { const rc = new Set(LS.get('recetas', [])); rc.add(RETO.receta); LS.set('recetas', [...rc]); }
    const antes = progreso[r.id] || 0;
    if (n > antes) { progreso[r.id] = n; LS.set('progreso', progreso); }
    const i = RETOS.indexOf(r), sig = RETOS[i + 1];
    const est = [0, 1, 2].map(k => Medallas.estrella(k < n).replace('<svg ', `<svg style="--i:${k}" `)).join('');
    abrirHoja(`<div class="res-reto ${n ? 'bien' : ''}">
      <p class="etiqueta">Reto ${r.orden} · ${esc(r.nombre)}</p>
      <h2>${n === 3 ? '¡Reto perfecto!' : n ? '¡Reto superado!' : 'Todavía no lo has conseguido'}</h2>
      <div class="estrellas-res">${est}</div>
      <div class="crits">${estrellasTxt(r, s)}</div>
      ${hechoTu(r)}
      <div class="aprendido"><h3>${I('info', 20)} Lo que has aprendido</h3><p>${esc(r.final)}</p></div>
      ${n > antes && antes ? `<p class="nota">${I('estrella', 16)}<span>¡Has mejorado tu marca!</span></p>` : ''}
    </div>
    <div class="acciones" style="margin-top:16px">${n ? `<button class="btn btn-claro" data-f="repetir">${I('reiniciar', 18)} Repetir</button>${sig && (!sig.avanzado || DIF !== 'basico') ? `<button class="btn btn-oro" data-f="sig">Siguiente reto ${I('flecha', 18)}</button>` : `<button class="btn btn-oro" data-f="mapa">Volver a los retos</button>`}`
      : `<button class="btn btn-claro" data-f="salir">Salir del reto</button><button class="btn btn-oro" data-f="seguir">Seguir intentándolo</button>`}</div>`, h => {
      h.addEventListener('click', ev => {
        const b = ev.target.closest('[data-f]'); if (!b) return;
        const f = b.dataset.f;
        if (f === 'seguir') { cerrarHoja(); return; }
        salirReto(); cerrarHoja();
        if (f === 'repetir') abrirReto(r.id);
        else if (f === 'sig') { irA('#retos'); setTimeout(() => abrirReto(sig.id), 350); }
        else irA('#retos');
      });
    });
    if (n === 3 && !reducido()) confeti();
    Sonido.efecto(n === 3 ? 'fanfarria' : n ? 'superado' : 'intentar');
    Sonido.estrellas(n);
    setTimeout(() => Sonido.voz(n === 3 ? 'reto-final-perfecto' : n ? 'reto-final-superado' : 'reto-final-intentar'), 1700);
  }
  // «Lo que has hecho tú»: de dónde salió el dinero, qué grupos lo notan más y el apoyo antes y después
  function hechoTu(r) {
    const e = estado(), fijos = new Set(r.cambios.map(c => c.id));
    const filas = Object.keys(J.st.pct).filter(id => !fijos.has(id) && D.P[id]).map(id => {
      const v = J.efReal(id) - D.P[id].imp, ing = J.esIngreso(id);
      return { v, txt: `${ing ? (v >= 0 ? 'Recaudas más con' : 'Recaudas menos con') : (v >= 0 ? 'Subes' : 'Recortas')} ${D.P[id].nombre}: ${millones(v, true)}` };
    }).concat(Object.keys(J.st.pts).filter(t => !fijos.has(t)).map(t => {
      const tr = D.tramos.find(x => x.id === t), v = deltaDe(t), pts = J.st.pts[t];
      const nom = tr ? `${D.P[tr.pid].nombre.split(':')[0]} (${tr.nombre})` : (D.P[t] ? D.P[t].nombre : t);
      return { v, txt: `${pts > 0 ? 'Subes' : 'Bajas'} ${fmt(Math.abs(pts), pts % 1 ? 1 : 0)} ${Math.abs(pts) === 1 ? 'punto' : 'puntos'} ${nom}: ${millones(v, true)}` };
    })).filter(f => Math.abs(f.v) >= 0.5).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    const base = {}; (BASE.ap.prin || []).forEach(g => { base[g.id] = g.sat; });
    const grupos = e.ap.prin.map(g => ({ g, d: g.sat - (base[g.id] ?? 50) })).filter(x => Math.abs(x.d) >= 0.5).sort((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 3);
    const lista = filas.length ? `<ul class="hecho-l">${filas.slice(0, 4).map(f => `<li>${esc(f.txt)}</li>`).join('')}${filas.length > 4 ? `<li>Y ${filas.length - 4} ${filas.length - 4 === 1 ? 'cambio' : 'cambios'} más</li>` : ''}</ul>` : '<p>No has hecho más cambios que los que pedía el reto.</p>';
    const gtxt = grupos.length ? `<p><b>Quién lo nota más:</b> ${grupos.map(x => `${esc(x.g.nombre.toLowerCase())} (${x.d > 0 ? 'más' : 'menos'} contentos)`).join(', ')}.</p>` : '';
    return `<div class="aprendido hecho"><h3>${I('balanza', 20)} Lo que has hecho tú</h3>${lista}${gtxt}<p><b>Apoyo ciudadano:</b> ${fmt(BASE.ap.total, 1)} → ${fmt(e.ap.total, 1)}</p></div>`;
  }
  function confeti() {
    const c = document.createElement('div'); c.className = 'confeti'; c.style.cssText = 'position:fixed;inset:0;z-index:72';
    for (let i = 0; i < 50; i++) c.innerHTML += `<i style="left:${(i * 37) % 100}%;background:${['#F2C45B', '#20B99A', '#3986F6', '#EF716B', '#F49B48'][i % 5]};--d:${(i % 12) * .08}s"></i>`;
    document.body.appendChild(c); setTimeout(() => c.remove(), 3500);
  }

  // Reto con varias partidas sueltas (Cazabulos): todas en una pantalla, con «Eliminar», deslizador y enlace a su ficha
  const RetoLista = {
    html() {
      if (!RETO || destinoReto(RETO.r) !== '#reto-lista') return `${hudHTML()}<div class="contenedor con-nav"><section class="tarjeta" style="margin-top:16px"><p>No hay ningún reto de este tipo en curso.</p><button class="btn btn-oro" data-ir="#retos">Ir a los retos</button></section></div>`;
      const r = RETO.r, ids = RETO.rg.libres();
      return `${hudHTML()}
<div class="contenedor con-nav">
  <section class="tarjeta lista-cab aparece" style="margin-top:16px">
    <div class="cab"><span class="chip oro">${I('retos', 14)} Reto ${r.orden} · ${esc(r.nombre)}</span></div>
    <p class="explica" style="margin-bottom:10px">${esc(r.texto)}</p>
    <div class="datos3" style="grid-template-columns:1fr 1fr">
      <div class="dato"><b class="num" data-k="quitado">–</b><small>lo que has quitado al año</small></div>
      <div class="dato"><b class="num" data-k="def">–</b><small>el déficit (antes ${fmt(BASE.c.def, 2)} %)</small></div>
    </div>
    <p class="nota" data-k="frase" style="margin-top:10px">${I('info', 16)}<span>–</span></p>
  </section>
  ${ids.map((id, i) => `<section class="tarjeta lista-p aparece" style="--i:${i + 1};margin-top:12px" data-lp="${id}">
    <div class="lp-cab"><span class="lp-ico">${Iconos.ficha(id, 40)}</span><div><h3>${esc(D.P[id].nombre)}</h3><p class="etiqueta"><span data-k="imp">–</span> · antes ${millones(D.P[id].imp)}</p></div></div>
    <div class="lp-fila"><input type="range" min="-100" max="100" step="1" value="${J.st.pct[id] || 0}" aria-label="Cambio de ${esc(D.P[id].nombre)}" data-k="rango"><b class="num lp-pct" data-k="pct">0 %</b></div>
    <div class="acciones lp-acc"><button class="btn btn-claro" data-lp-ficha="${id}"><span data-k="vista"></span> Ver su ficha</button><button class="btn btn-coral" data-lp-elim="${id}">${I('cerrar', 16)} <span data-k="elim">Eliminar</span></button></div>
  </section>`).join('')}
  <div class="acciones" style="margin-top:16px"><button class="btn btn-claro" data-acc="reto-info">${I('info', 18)} Ver las estrellas</button><button class="btn btn-oro" data-acc="reto-fin">Terminar</button></div>
</div>`;
    },
    montar(el) {
      $$('[data-lp]', el).forEach(c => {
        const id = c.dataset.lp, rg = $('[data-k="rango"]', c);
        let arrastra = false;
        rg.addEventListener('input', () => { J.setPct(id, +rg.value, arrastra); arrastra = true; cambio(); });
        rg.addEventListener('change', () => { arrastra = false; });
      });
      el.addEventListener('click', ev => {
        const f = ev.target.closest('[data-lp-ficha]'), e = ev.target.closest('[data-lp-elim]');
        if (f) irA('#ficha/' + f.dataset.lpFicha);
        else if (e) { const id = e.dataset.lpElim, ya = (J.st.pct[id] || 0) <= -100; Sonido.efecto(ya ? 'reiniciar' : 'bajar'); J.setPct(id, ya ? 0 : -100); cambio(); }
      });
    },
    refrescar(el, e) {
      if (!RETO) return;
      let quitado = 0;
      $$('[data-lp]', el).forEach(c => {
        const id = c.dataset.lp, pc = J.st.pct[id] || 0, v = J.efReal(id), q = k => $(`[data-k="${k}"]`, c);
        quitado += D.P[id].imp - v;
        q('imp').textContent = v <= 0.0005 ? 'Eliminada' : millones(v);
        q('pct').textContent = pctTxt(pc); q('pct').className = 'num lp-pct ' + (pc > 0 ? 'sube' : pc < 0 ? 'baja' : '');
        if (+q('rango').value !== pc) q('rango').value = pc;
        q('elim').textContent = pc <= -100 ? 'Recuperar' : 'Eliminar';
        q('vista').innerHTML = RETO.vistas.has(id) ? I('check', 16) : I('ojo', 16);
        c.classList.toggle('hecha', pc <= -100);
      });
      $('[data-k="quitado"]', el).textContent = millones(quitado);
      $('[data-k="def"]', el).textContent = e.c.def < 0 ? 'superávit ' + fmt(-e.c.def, 2) + ' %' : fmt(e.c.def, 2) + ' %';
      const deficit = -BASE.c.saldo, parte = deficit > 0 ? quitado / deficit * 100 : 0;
      $('[data-k="frase"] span', el).textContent = quitado > 0.0005 ? `Es el ${fmt(parte, parte < 1 ? 2 : 1)} % de lo que falta cada año (el déficit son ${millones(deficit)}).` : 'Quita estas partidas y mira cuánto baja de verdad el déficit.';
    }
  };

  const MapaRetos = {
    html() {
      const total = RETOS.filter(r => !r.avanzado || DIF !== 'basico').length * 3, tengo = RETOS.reduce((a, r) => a + (progreso[r.id] || 0), 0);
      const pos = i => [50, 74, 60, 30, 24, 44][i % 6], PASO = 150;  // PASO: alto de cada reto en el mapa (círculo, estrellas y nombre de 2 líneas)
      return `<div class="mapa-cab"><div class="contenedor">
        <p class="etiqueta" style="color:var(--dorado)">Modo retos</p><h1>Retos del Gobierno</h1>
        <p>Puedes jugarlos en el orden que quieras. Cuantas más estrellas, mejor.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="chip-dif" data-acc="dif">Modo: ${NOMBRE_DIF[DIF]} · cambiar</button><button class="chip-dif" data-acc="tuto-retos">${I('info', 14)} Cómo funcionan</button></div>
        <div class="mapa-total"><span class="tile" style="width:44px;height:44px;--a:#FFD978;--b:#D9A23A">${I('estrella', 24, '#fff')}</span><div><b class="num">${tengo} / ${total}</b><small>estrellas conseguidas</small></div>
        ${RETO ? `<button class="btn btn-cristal btn-varias" data-acc="reto-info" style="margin-left:auto;min-height:44px;font-size:var(--t-s)">Reto en curso: ${esc(RETO.r.nombre)}</button>` : ''}</div>
      </div></div>
      <div class="contenedor con-nav"><div class="mapa">
        <svg class="camino" viewBox="0 0 100 ${RETOS.length * PASO}" preserveAspectRatio="none" aria-hidden="true"><path d="${RETOS.map((r, i) => (i ? 'L' : 'M') + pos(i) + ' ' + (i * PASO + 38)).join(' ')}" fill="none" stroke="#C9D6E6" stroke-width="1.2" stroke-dasharray="3 3" vector-effect="non-scaling-stroke"/></svg>
        ${RETOS.map((r, i) => {
          const ok = desbloqueado(r, i), e = progreso[r.id] || 0, actual = RETO && RETO.r.id === r.id;
          const estado = r.avanzado && DIF === 'basico' ? 'avanzado' : !ok ? 'bloqueado' : e ? 'hecho' : 'libre';
          return `<button class="nivel ${estado} ${actual ? 'actual' : ''} aparece" style="--i:${i};top:${i * PASO}px;left:${pos(i)}%" data-reto="${r.id}" aria-label="Reto ${r.orden}: ${esc(r.nombre)}">
            <span class="disco">${estado === 'bloqueado' || estado === 'avanzado' ? I('candado', 26) : `<b>${r.orden}</b>`}</span>
            <span class="est-n">${[0, 1, 2].map(k => `<i class="${k < e ? 'on' : ''}">${I('estrella', 14)}</i>`).join('')}</span>
            <span class="nombre-n">${esc(r.nombre)}${r.avanzado ? '<small>Economista o Imprevistos</small>' : ''}</span></button>`;
        }).join('')}
        <div style="height:${(RETOS.length - 1) * PASO + 190}px"></div>
      </div></div>`;
    },
    montar(el) {
      el.addEventListener('click', ev => { const b = ev.target.closest('[data-reto]'); if (b) abrirReto(b.dataset.reto); });
      if (!(LS.get('tutoModo', {}) || {}).retos) setTimeout(() => { if (actual && actual.r === 'retos' && !$('.hoja') && !$('.tuto')) empezarTutorial(TUTO_RET); }, 700);
    }
  };


  // =====================================================================
  //  CAZABULOS: MITO Y REALIDAD
  // =====================================================================
  function datosMito(m) {
    const ids = (m.partidas_relacionadas || '').split(';').map(x => x.trim()).filter(x => D.P[x]);
    const cifra = m.cifra_millones !== '' ? Number(String(m.cifra_millones).replace(',', '.')) : null;
    const soloGasto = ids.length && ids.every(x => !J.esIngreso(x));
    return { ids, cifra: isFinite(cifra) ? cifra : null, soloGasto };
  }
  const Mitos = {
    html() {
      return `<div class="mitos-cab"><div class="contenedor">
        <p class="etiqueta" style="color:#FFD2CF">Cazabulos</p><h1>Mito y realidad</h1>
        <p>Lo que se oye en la calle y en las redes, comparado con lo que dicen los datos oficiales.</p></div></div>
      <div class="contenedor con-nav" style="margin-top:-34px;position:relative"><div class="rejilla-fun">
      ${D.mitos.map((m, i) => { const x = datosMito(m); return `<button class="tarjeta mito aparece" style="--i:${i}" data-ir="#mito/${m.id}">
        <span class="mito-tema">${esc(m.tema)}</span>
        <span class="mito-oye">${esc(m.lo_que_se_oye)}</span>
        ${x.cifra != null ? `<span class="mito-cifra"><b class="num">${millones(x.cifra)}</b> · ${J.de1000(x.cifra, BASE.c.G).txt} de cada 1.000 € de gasto</span>` : '<span class="mito-cifra">No es una partida del presupuesto</span>'}
        <span class="mito-ver">Ver qué dicen los datos ${I('flecha', 16)}</span></button>`; }).join('')}
      </div></div>`;
    }
  };
  const Mito = {
    html(p) {
      const m = D.mitos.find(x => x.id === p) || D.mitos[0], x = datosMito(m);
      this.m = m;
      const pctG = x.cifra != null ? x.cifra / BASE.c.G * 100 : null;
      return `${hudHTML()}<div class="contenedor con-nav">
      <section class="tarjeta mito-ficha aparece">
        <nav class="miga"><a href="#mitos">Cazabulos</a>${I('flecha', 12)}<span>${esc(m.tema)}</span></nav>
        <h1>${esc(m.tema)}</h1>
        <div class="mito-bloque oye"><p class="etiqueta">Lo que se oye</p><p class="cita">${esc(m.lo_que_se_oye)}</p></div>
        <div class="mito-bloque real"><p class="etiqueta">Qué dicen los datos</p><p>${esc(m.la_realidad)}</p>${m.dato_clave ? `<p class="clave">${I('info', 16)} ${esc(m.dato_clave)}</p>` : ''}</div>
        ${x.cifra != null ? `<div class="datos3"><div class="dato"><b class="num">${millones(x.cifra)}</b><small>al año (${esc(m['año'])})</small></div>
          <div class="dato"><b class="num">${pctG < 0.01 ? '< 0,01 %' : fmt(pctG, pctG < 1 ? 2 : 1) + ' %'}</b><small>del gasto público</small></div>
          <div class="dato"><b class="num">${J.de1000(x.cifra, BASE.c.G).txt}</b><small>de cada 1.000 € de gasto</small></div></div>` : ''}
        ${x.cifra != null && x.soloGasto ? `<div class="eliminar" style="margin-top:12px;border-radius:var(--r-m);padding:14px"><h3 style="display:flex;gap:8px;align-items:center;font-size:var(--t-m)">${I('alerta', 20)} Si se eliminara del todo</h3>
          <p style="color:var(--tinta-2);font-weight:500;margin-top:6px">El déficit pasaría del <b>${pct1(BASE.c.def)}</b> al <b>${pct1((-BASE.c.saldo - x.cifra) / D.pib * 100)}</b> del PIB.</p></div>` : ''}
        ${x.ids.length ? `<h3 class="sub-h">Partidas relacionadas</h3>${x.ids.map(id => `<button class="subp" data-ir="#ficha/${id}"><span><h4>${esc(D.P[id].nombre)}</h4></span><span class="der"><span class="num">${millones(D.P[id].imp)}</span>${I('flecha', 18)}</span></button>`).join('')}` : ''}
        <p class="fuente" style="margin-top:12px">${I('info', 16)}<span>Fuente: ${esc(m.fuente)}${m.enlace ? ` · <a href="${esc(m.enlace)}" target="_blank" rel="noopener">ver el documento oficial</a>` : ''}</span></p>
      </section>
      <div class="acciones" style="margin-top:12px"><button class="btn btn-claro" data-ir="#mitos">${I('atras', 18)} Todos los mitos</button>${(() => { const i = D.mitos.indexOf(m), sg = D.mitos[i + 1]; return sg ? `<button class="btn btn-azul" data-ir="#mito/${sg.id}">Siguiente mito ${I('flecha', 18)}</button>` : ''; })()}</div></div>`;
    }
  };


  // =====================================================================
  //  Descargas, informe PDF y copia de la partida
  // =====================================================================
  async function descargar(nombre, datos, tipo) {
    const blob = datos instanceof Blob ? datos : new Blob([datos], { type: tipo });
    if (window.claude && typeof window.claude.use === 'function') {
      try {
        const dl = await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(() => r(null), 4000))]);
        if (dl) { await dl.save({ filename: nombre, data: blob }); return true; }
      } catch (err) { console.warn(err); return false; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nombre;
    document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    return true;
  }
  const palabras = t => (t.trim().match(/\S+/g) || []).length;

  // ---------- Autoría, licencias y créditos ----------
  const AUTORIA = '© 2026 Carlos Sánchez Criado';
  const MUSICA = [['Inicio', 'Game - Game Music', 'vaitsez', 'https://pixabay.com/music/video-games-game-game-music-620132/'],
    ['Gobierno', 'LoFi - LoFi Music', 'prettyjohn1', 'https://pixabay.com/music/lofi-lofi-lofi-music-587176/'],
    ['Retos', 'Puzzle Game Loop - Bright Casual Video Game Music', 'Cyberwave-Orchestra', 'https://pixabay.com/music/main-title-puzzle-game-loop-bright-casual-video-game-music-249201/'],
    ['Noticias', 'Breaking News Report Loop - Tension Flash', 'Sonican', 'https://pixabay.com/music/upbeat-breaking-news-report-loop-tension-flash-438086/'],
    ['Resultados', 'Inspiring Happy Acoustic Folk', 'Stockaudios', 'https://pixabay.com/music/folk-inspiring-happy-acoustic-folk-639677/']];
  const enlace = (url, t) => `<a href="${url}" target="_blank" rel="noopener">${t}</a>`;
  function hojaCreditos() {
    abrirHoja(`<p class="etiqueta">Créditos y licencia</p><h2>Gobierno mi país</h2>
      <div class="creditos">
        <section><h3>Autor</h3><p><b>Carlos Sánchez Criado</b>, profesor de Economía. Idea, diseño didáctico, textos y dirección del proyecto. ${AUTORIA}.</p></section>
        <section><h3>Licencia: uso educativo, sin fines comerciales</h3>
          <p>Puedes usar, copiar y adaptar este juego en clase y para aprender, citando al autor. <b>No se puede usar para ganar dinero</b>: ni venderlo, ni cobrar por usarlo, ni meterlo en productos o servicios de pago.</p>
          <ul><li>Contenido (textos, diseño, imágenes): ${enlace('https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es', 'Creative Commons BY-NC-SA 4.0')}.</li>
          <li>Programa: ${enlace('https://polyformproject.org/licenses/noncommercial/1.0.0', 'PolyForm Noncommercial 1.0.0')}.</li></ul></section>
        <section><h3>Datos</h3><p>Presupuesto real de las Administraciones públicas españolas, de fuentes oficiales; cada partida indica la suya. El apoyo ciudadano es una estimación del juego, no una encuesta.</p></section>
        <section><h3>Música</h3><ul>${MUSICA.map(([d, t, a, u]) => `<li>${d}: ${enlace(u, esc(t))}, de ${esc(a)}.</li>`).join('')}</ul>
          <p class="nota-cred">Pistas de Pixabay, con su propia ${enlace('https://pixabay.com/service/license-summary/', 'licencia de contenido')} (no forman parte de la licencia del juego).</p></section>
        <section><h3>Hecho con ayuda de inteligencia artificial</h3><p>Personajes e ilustraciones: Google Flow. Voz: Google AI Studio (Gemini). Programación: Claude (Anthropic). Todo a partir de las indicaciones y bajo la revisión del autor.</p></section>
        <section><h3>Otros</h3><p>Tipografía Manrope (SIL Open Font License). PDF creado con jsPDF (licencia MIT). Efectos de sonido creados con código.</p></section>
      </div>`);
  }

  function hojaInforme() {
    const just = LS.get('justif', '');
    abrirHoja(`<p class="etiqueta">Informe para entregar</p><h2>Descarga tu propuesta en PDF</h2>
      <p class="explica">Saldrá con tu personaje, tu nick <b>${esc(yo().nick)}</b>, tus cambios y los resultados.</p>
      <label class="campo-txt"><span>Nombre real (si es un trabajo en grupo, uno por línea)</span><textarea rows="2" data-c="nombres" placeholder="Nombre y apellidos"></textarea></label>
      <p class="nota" style="margin-top:4px">${I('candado', 16)}<span>Los nombres solo van al PDF: la app no los guarda ni los envía.</span></p>
      <label class="campo-txt"><span>Justifica tu propuesta (mínimo 10 palabras)</span><textarea rows="6" data-c="just" placeholder="¿Por qué has hecho estos cambios? ¿A quién beneficias y a quién perjudicas?">${esc(just)}</textarea></label>
      <p class="contador" data-c="cont">0 / 10 palabras</p>
      <button class="btn btn-oro btn-ancho" data-c="pdf" disabled>${I('pdf', 20)} Descargar el PDF</button>`, h => {
      const j = $('[data-c="just"]', h), cont = $('[data-c="cont"]', h), b = $('[data-c="pdf"]', h);
      const val = () => { const n = palabras(j.value); cont.textContent = `${n} / 10 palabras`; cont.classList.toggle('ok', n >= 10); b.disabled = n < 10; LS.set('justif', j.value); };
      j.addEventListener('input', val); val();
      b.addEventListener('click', async () => {
        b.disabled = true; b.innerHTML = 'Preparando el PDF…';
        try {
          const x = await datosInforme($('[data-c="nombres"]', h).value.split('\n').map(t => t.trim()).filter(Boolean), j.value.trim());
          const pdf = await Informe.generar(x);
          const ok = await descargar(`Gobierno mi pais - ${Informe.limpio(yo().nick).replace(/[^A-Za-z0-9 _-]/g, '')}.pdf`, pdf, 'application/pdf');
          if (ok) { cerrarHoja(); aviso('Informe descargado', 'pdf'); }
        } catch (err) { console.error(err); aviso('No se pudo crear el PDF. Inténtalo otra vez.', 'alerta'); }
        b.disabled = false; b.innerHTML = I('pdf', 20) + ' Descargar el PDF';
      });
    });
  }
  async function datosInforme(nombres, justificacion) {
    const e = estado();
    const signoTxt = (v, f) => (v > 0 ? '+' : v < 0 ? '-' : '') + f(Math.abs(v));
    // fd: cómo se escribe la diferencia (en los % del PIB, la diferencia va en «puntos»)
    const fila = (nombre, a, b, f, malSiSube, fd) => ({ nombre, antes: f(a), ahora: f(b), dif: Math.abs(b - a) < 1e-6 ? '=' : signoTxt(b - a, fd || f), bien: Math.abs(b - a) < 1e-6 ? null : (b > a) !== malSiSube });
    const puntos = v => fmt(v, 1) + (Math.abs(v) >= 0.95 && Math.abs(v) < 1.05 ? ' punto' : ' puntos');
    const resumen = [
      fila('Ingresos', BASE.c.I, e.c.I, v => millones(v), false), fila('Gastos', BASE.c.G, e.c.G, v => millones(v), true),
      ...(e.eco && Math.abs(e.efEco || 0) >= 0.5 ? [fila('Efecto en la economía (recaudación y paro)', 0, e.efEco, v => millones(v), false)] : []),
      fila(e.eco ? 'Saldo (ingresos - gastos + efecto en la economía)' : 'Saldo (ingresos - gastos)', BASE.c.saldo, e.c.saldo, v => millones(v), false), fila('Déficit (% del PIB)', BASE.c.def, e.c.def, v => v < 0 ? 'superávit ' + pct1(-v) : pct1(v), true, puntos),
      fila('Deuda dentro de 5 años (% del PIB)', BASE.deuda, e.deuda, pct1, true, puntos), fila('Apoyo ciudadano', BASE.ap.total, e.ap.total, v => fmt(v, 1), false)
    ];
    const cambios = Object.keys(J.st.pct).map(id => ({ nombre: D.P[id] ? D.P[id].nombre : id, antes: millones(D.P[id].imp), cambio: pctTxt(J.st.pct[id]), ahora: millones(J.efReal(id)), dif: millones(J.efReal(id) - D.P[id].imp, true) }));
    const impuestos = Object.keys(J.st.pts).map(tid => {
      const t = D.tramos.find(x => x.id === tid), base = J.tipoActual(tid), pts = J.st.pts[tid];
      return { nombre: t ? `${D.P[t.pid].nombre.split(':')[0]}: ${t.nombre}` : D.P[tid].nombre, antes: fmt(base, base % 1 ? 2 : 0) + ' %', ahora: fmt(base + pts, (base + pts) % 1 ? 2 : 0) + ' %', dif: millones(deltaDe(tid), true) };
    });
    const dat = (id, t) => D.D.find(x => x.pid === id && x.tipo === t);
    const pensiones = PENSIONES.filter(p => Math.abs(J.efReal(p.id) - D.P[p.id].imp) > 0.01).map(p => {
      const n = dat(p.id, 'num_pensiones'), m = dat(p.id, 'pension_media'), f = J.efReal(p.id) / D.P[p.id].imp;
      return { nombre: p.nombre, num: n ? fmt(n.imp, 0) : '-', media: m ? fmt(m.imp, 2) + ' €' : '-', cambio: m ? signo(m.imp * (f - 1), x => fmt(x, 2)) + ' €' : '-', gasto: millones(J.efReal(p.id)) };
    });
    const grupos = e.ap.prin.slice().sort((a, b) => b.personas - a.personas).map(g => ({ nombre: g.nombre, personas: fmt(g.personas, 0), eur: Math.abs(g.eur) < 0.5 ? '0 €' : signo(g.eur, x => fmt(x, 0)) + ' €', apoyo: fmt(g.sat, 0), v: g.eur }));
    const fuentes = [...new Set(Object.keys(J.st.pct).concat(Object.keys(J.st.pts).map(t => (D.tramos.find(x => x.id === t) || { pid: t }).pid)).map(id => D.P[id] && D.P[id].fuente).filter(Boolean))];
    let reto = null;
    if (RETO) reto = { nombre: `${RETO.r.orden}. ${RETO.r.nombre}`, estrellas: estrellasReto().filter(Boolean).length };
    const avatar = await Personaje.aPng(yo().pj, 'contento', 340, 378);
    const hoy = new Date();
    return {
      nick: yo().nick, nombres, fecha: hoy.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }), anio: D.anio,
      modo: RETO ? `Reto ${reto.nombre}` : 'Modo libre', dificultad: 'Modo: ' + NOMBRE_DIF[DIF] + (DIF === 'basico' ? ' (déficit, deuda y apoyo ciudadano)' : DIF === 'eventos' ? ' (efectos estimados en PIB, empleo y precios, y una noticia de última hora)' : ' (con efectos estimados en PIB, empleo y precios)'), reto,
      eco: e.eco ? { pib: (e.eco.dPIBpct >= 0 ? '+' : '-') + fmt(Math.abs(e.eco.dPIBpct), 2) + ' %', rango: e.eco.rangoPct.map(v => fmt(v, 2) + ' %').join(' a '), empleos: (e.eco.empleos >= 0 ? '+' : '-') + fmt(Math.abs(e.eco.empleos), 0), ipc: (e.eco.ipc >= 0 ? '+' : '-') + fmt(Math.abs(e.eco.ipc), 1) + ' puntos' } : null,
      evento: EVENTO && EVENTO.opcion ? (() => { const ev = evDato(EVENTO.id); return { titular: ev.titular_en_el_juego, gravedad: GRAV_TXT[EVENTO.grav] || EVENTO.grav, impacto: millones(EVENTO.impacto), respuesta: ev['opcion_' + EVENTO.opcion], real: `Esto pasó de verdad (${ev.cuando}): ${ev.que_paso} ${ev.que_hizo_el_gobierno}`, fuente: ev.fuente }; })() : null,
      resumen, cambios, impuestos, pensiones, grupos, medallas: MEDALLAS.filter(m => m.ok(e)).map(m => m.nombre), justificacion, fuentes, avatar,
      anexo: anexoProfesor(e, hoy)
    };
  }
  // ---------- Anexo para el profesor: sin nombres, con los datos para explicar los resultados ----------
  // El «código de la partida» permite repetir el cálculo exacto (herramientas/reproducir.py)
  const TIPO_TXT = { consumo: 'Consumo público (sanidad, seguridad…)', educacion: 'Educación', idi: 'Investigación (I+D)', inversion: 'Inversión (obras)', pensiones: 'Pensiones y ayudas a familias',
    paro: 'Paro y ayudas contra la pobreza', empresas: 'Ayudas a empresas, energía, agricultura', defensa: 'Defensa', exterior: 'UE y ayuda a otros países', mixto: 'Otros gastos generales',
    rescate: 'Rescate de bancos', consumo_imp: 'IVA y especiales', renta: 'IRPF y cotizaciones', sociedades: 'Sociedades', ricos: 'Impuestos de los que más tienen', otros_imp: 'Otros impuestos' };
  function codigoPartida() {
    const par = o => Object.entries(o).map(([k, v]) => `${k}:${+v.toFixed(3)}`).join(',');
    const partes = ['GMP1', 'm=' + DIF, 'pct=' + par(J.st.pct), 'pts=' + par(J.st.pts)];
    if (EVENTO && EVENTO.opcion) partes.push(`ev=${EVENTO.id},${EVENTO.opcion},${EVENTO.grav},${+(+EVENTO.pct).toFixed(3)}`);
    if (RETO) partes.push(`reto=${RETO.r.id}${RETO.receta ? ',' + RETO.receta : ''}`);
    return partes.join(';');
  }
  function anexoProfesor(e, hoy) {
    const s1 = (v, n) => (v > 0 ? '+' : v < 0 ? '-' : '') + fmt(Math.abs(v), n);
    const x = e.eco;
    const a = {
      fecha: hoy.toLocaleString('es-ES', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
      modo: NOMBRE_DIF[DIF], reto: RETO ? `${RETO.r.orden}. ${RETO.r.nombre}${RETO.receta ? ' (receta: ' + ({ neoliberal: 'austeridad', neokeynesiana: 'estímulo keynesiano' }[RETO.receta] || RETO.receta) + ')' : ''}` : 'Modo libre',
      evento: EVENTO && EVENTO.opcion ? `${EVENTO.id}, gravedad ${GRAV_TXT[EVENTO.grav] || EVENTO.grav}, respuesta ${EVENTO.opcion}` : 'Ninguno',
      codigo: codigoPartida()
    };
    if (x) {
      a.anios = x.anios.map((y, i) => [String(y.anio), s1(y.dPIBpct, 2) + ' %', s1(Math.round(y.empleos), 0), fmt(y.def, 2) + ' %', fmt(x.d5[i + 1].pct, 1) + ' %', fmt(y.prima * 100, 0), millones(y.cicatriz, true), millones(y.oferta, true)]);
      a.efectos = x.efectos.filter(f => Math.abs(f.euros) > 0.5).map(f => [TIPO_TXT[f.tipo] || f.tipo, millones(f.euros, true), fmt(f.k, 2), millones(f.pib, true)]);
      a.notas = [`Multiplicador recesión ${fmt(x.kRec, 2)} · estrés de la deuda ${fmt(x.kEst, 2)} · PIB año 1 ${s1(x.dPIBpct, 2)} % (${millones(x.dPIB1, true)}) · empleos directos ${fmt(Math.round(x.directos || 0), 0)}`,
        `Precios: demanda ${s1(x.ipcDem, 2)} · IVA y especiales ${s1(x.ipcImp, 2)} puntos · tipos del BCE ${s1(x.tipoBCE * 100, 2)} puntos · progresividad en frío ${millones(x.anios[0].frio, true)} al año · largo plazo (10-20 años) ${s1(x.largoPct, 2)} % del PIB`];
      // Impuestos: lo que se recauda sin escape (Básico), con escape el año 1 y el año 5 (Sociedades tarda)
      const Jb = Motor.nuevo(D, { pct: { ...J.st.pct }, pts: { ...J.st.pts } }); Jb.st.avanzado = false;
      const delta = (JJ, id) => D.tramos.some(t => t.id === id) ? JJ.deltaTramo(id) : JJ.tiposPartida[id] != null ? JJ.deltaTipo(id) : JJ.efReal(id) - D.P[id].imp;
      const ids = Object.keys(J.st.pts).concat(Object.keys(J.st.pct).filter(id => J.esIngreso(id) && !(D.hijos[id] || []).length));
      a.impuestos = ids.map(id => {
        const t = D.tramos.find(z => z.id === id), b = delta(Jb, id), e1 = delta(J, id), e5 = e1 + (id === 'I01.IS' && J.socPendiente ? J.socPendiente() : 0);
        const fuga = v => Math.abs(b) > 0.5 ? fmt((1 - v / b) * 100, 1) + ' %' : '-';
        return [t ? `${D.P[t.pid].nombre.split(':')[0]}: ${t.nombre}` : D.P[id].nombre, millones(b, true), millones(e1, true), millones(e5, true), fuga(e5)];
      });
    }
    a.grupos = e.ap.prin.slice().sort((p, q) => q.personas - p.personas).map(g => [g.nombre, s1(g.relI || 0, 2) + ' %', s1(g.relG || 0, 2) + ' %', fmt(g.sat, 1)]);
    const pen = x && x.pen.length ? x.pen[x.pen.length - 1] : 0;
    a.apoyo = `Apoyo total ${fmt(e.ap.total, 1)} · justicia ${s1(e.ap.justicia || 0, 2)} · castigo por déficit -${fmt(e.ap.penal || 0, 2)} · protestas -${fmt(e.ap.protesta || 0, 2)} · castigo por deuda a 5 años -${fmt(pen, 2)}`;
    return a;
  }
  function exportarPartida() {
    const datos = { app: 'gobierno-mi-pais', version: 1, guardado: new Date().toISOString(), perfil: yo(), juego: { pct: J.st.pct, pts: J.st.pts }, progreso, visitas: [...visitas], ajustes, justif: LS.get('justif', ''), reto: LS.get('reto', null) };
    descargar(`Partida - ${Informe.limpio(yo().nick).replace(/[^A-Za-z0-9 _-]/g, '')}.json`, JSON.stringify(datos, null, 1), 'application/json').then(ok => ok && aviso('Copia de la partida descargada', 'pdf'));
  }
  function importarPartida(despues) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      try {
        const x = JSON.parse(await f.text());
        if (x.app !== 'gobierno-mi-pais') throw new Error('no es una partida');
        if (x.perfil && x.perfil.nick) { perfil = { pj: Personaje.arregla(x.perfil.pj), nick: String(x.perfil.nick).slice(0, 30) }; LS.set('perfil', perfil); }
        J.st.pct = {}; J.st.pts = {};
        for (const k in (x.juego && x.juego.pct) || {}) if (D.P[k]) J.st.pct[k] = +x.juego.pct[k] || 0;
        for (const k in (x.juego && x.juego.pts) || {}) if (D.tramos.some(t => t.id === k) || J.tiposPartida[k] != null) J.st.pts[k] = +x.juego.pts[k] || 0;
        Object.keys(progreso).forEach(k => delete progreso[k]);
        for (const k in x.progreso || {}) if (RETOS.some(r => r.id === k)) progreso[k] = Math.max(0, Math.min(3, +x.progreso[k] || 0));
        LS.set('progreso', progreso);
        (x.visitas || []).forEach(v => visitas.add(v)); LS.set('visitas', [...visitas]);
        if (typeof x.justif === 'string') LS.set('justif', x.justif);
        RETO = null; LS.set('reto', null);
        LS.set('tutorial', true); // quien carga una copia ya ha jugado (los tutoriales de los modos sí salen si no se han visto)
        J.limpiarHist(); guardar(); pintar();
        aviso('Partida cargada', 'check');
        if (typeof despues === 'function') despues();
      } catch (err) { console.warn(err); aviso('Ese archivo no es una partida de Gobierno mi país.', 'alerta'); }
    });
    inp.click();
  }

  // =====================================================================
  //  Tutorial (el personaje hace de guía)
  // =====================================================================
  const PASOS_TUTO = [
    { sel: null, t: n => `¡Hola, ${n}! Desde hoy llevas el Ministerio de Hacienda. Tienes el presupuesto real de España. Te enseño lo básico en un minuto.` },
    { sel: '.balanza', t: () => 'Lo que entra son los ingresos: impuestos y cotizaciones. Lo que sale son los gastos. Si sale más de lo que entra, hay un hueco: el déficit.' },
    { sel: '[data-metro="def"]', t: () => 'El déficit es lo que falta cada año, comparado con todo lo que produce el país (el PIB). La UE pide no pasar del 3 %.' },
    { sel: '[data-metro="deuda"]', t: () => 'La deuda es todo lo que se debe. Si cada año hay déficit, la deuda sigue alta y hay que pagar más intereses.' },
    { sel: '[data-metro="apoyo"]', t: () => 'El apoyo ciudadano dice, más o menos, cuánta gente está contenta con tus decisiones. ¡Cuidado con enfadar a todo el mundo!' },
    { sel: '[data-acc="buscar"]', t: () => '¿Buscas algo concreto? Toca la lupa y escribe lo que quieras: «colegios», «paro», «IVA», «Casa Real»… Te lleva directo a esa partida.' },
    { sel: '[data-acc="deshacer"]', t: () => 'Si te equivocas, esta flecha deshace el último cambio. El botón de al lado vuelve al presupuesto real (y también se puede deshacer).' },
    { sel: '[data-acc="menu"]', t: () => 'Tu partida se guarda sola en este dispositivo. Si tocas tu personaje, abres el menú: guardar una copia para otro ordenador o para entregarla, cargar una copia, empezar de nuevo o salir.' },
    { sel: '[data-bal="gastos"]', t: () => 'Toca «Lo que sale» para ver y cambiar los gastos, o «Lo que entra» para los impuestos. Abajo tienes también los retos y tus resultados. ¡A gobernar!' }
  ];
  // Tutoriales de cada modo (se añaden detrás del general). Voces: tutorial-eco-NN y tutorial-imp-NN.
  const PASOS_ECO = [
    { sel: '.eco-fila', t: () => 'Estás en modo Economista. En esta fila ves cómo tus decisiones cambian el PIB, el empleo y los precios. Tócala cuando quieras para ver los detalles.' },
    { sel: null, t: () => 'Gastar más o bajar impuestos anima la economía: se crea empleo, pero los precios pueden subir. Recortar gastos o subir impuestos la frena.' },
    { sel: '[data-metro="def"]', t: () => 'Ahora las cuentas se corrigen solas: si la economía crece, se recauda algo más; si se frena, algo menos. Y si subes mucho un impuesto, sobre todo a quienes más ganan, parte del dinero se escapa.' },
    { sel: '[data-metro="deuda"]', t: () => 'Si la deuda se dispara, la gente se preocupa y baja tu apoyo. Además, en Retos se abre el reto 15: Crisis. ¡Suerte, economista!' }
  ];
  const PASOS_IMP = [
    { sel: null, t: () => 'Estás en modo Imprevistos. Cuando hayas hecho tres cambios, llegará una noticia de última hora: una guerra, una crisis, una DANA, unos fondos europeos…' },
    { sel: null, t: () => 'Cada noticia cambia tus cuentas y tu economía. Tú eliges cómo responder entre varias opciones: piénsalo bien, porque cada una tiene sus consecuencias.' },
    { sel: '.balanza', t: () => 'Después verás qué hizo de verdad el Gobierno y si tu respuesta se parece. Solo llega una noticia por partida. ¡A gobernar!' }
  ];
  // Tutorial de los retos: sale la primera vez que se abre el mapa de retos, y con el botón «Cómo funcionan». Voces: tutorial-ret-NN.
  const PASOS_RET = [
    { sel: null, t: () => 'Los retos son misiones aparte. Cuando empiezas uno, tu partida libre se guarda y la recuperas tal cual al salir.' },
    { sel: '.nivel', t: () => 'Cada reto te dice qué tienes que conseguir y qué pide cada estrella. Puedes volver a leerlo cuando quieras. Puedes jugarlos en el orden que quieras.' },
    { sel: null, t: () => 'Al terminar verás tus estrellas y lo que has aprendido. Puedes repetirlo para mejorar tu marca.' }
  ];
  const conVoz = (lista, pre, parte) => lista.map((p, i) => Object.assign({}, p, { voz: pre + String(i + 1).padStart(2, '0'), parte }));
  const TUTO_GEN = conVoz(PASOS_TUTO, 'tutorial-', 'general'), TUTO_ECO = conVoz(PASOS_ECO, 'tutorial-eco-', 'avanzado'), TUTO_IMP = conVoz(PASOS_IMP, 'tutorial-imp-', 'eventos'); const TUTO_RET = conVoz(PASOS_RET, 'tutorial-ret-', 'retos');
  // Lo que falta por ver al entrar a jugar: el general y el del modo (Imprevistos incluye el de Economista si no se ha visto)
  function pasosPendientes() {
    const vistos = LS.get('tutoModo', {}) || {};
    let l = [];
    if (!LS.get('tutorial', false)) l = l.concat(TUTO_GEN);
    if (DIF !== 'basico' && !vistos.avanzado) l = l.concat(TUTO_ECO);
    if (DIF === 'eventos' && !vistos.eventos) l = l.concat(TUTO_IMP);
    return l;
  }
  let TUTO = [];
  function empezarTutorial(lista) { TUTO = lista; if (TUTO.length) tutorial(0); }
  function marcarTutorial() {
    const vistos = LS.get('tutoModo', {}) || {};
    TUTO.forEach(p => { if (p.parte === 'general') LS.set('tutorial', true); else vistos[p.parte] = true; });
    LS.set('tutoModo', vistos);
  }
  // Botón «Tutorial»: en Básico, el general; en los otros modos, elegir cuál
  function elegirTutorial() {
    if (DIF === 'basico') { empezarTutorial(TUTO_GEN); return; }
    const op = (c, ic, t, sub) => `<button class="menu-op" data-t="${c}"><span class="menu-ic">${I(ic, 20)}</span><span><b>${t}</b><small>${sub}</small></span>${I('flecha', 16)}</button>`;
    abrirHoja(`<p class="etiqueta">${I('info', 16)} Tutorial</p><h2>¿Qué quieres repasar?</h2><div class="menu-lista" style="margin-top:12px">
      ${op('gen', 'cupula', 'Cómo se juega', `Lo básico del juego · ${TUTO_GEN.length} pasos`)}
      ${op('eco', 'subida', 'Modo Economista', `PIB, empleo y precios · ${TUTO_ECO.length} pasos`)}
      ${DIF === 'eventos' ? op('imp', 'alerta', 'Modo Imprevistos', `Las noticias de última hora · ${TUTO_IMP.length} pasos`) : ''}</div>`, h => {
      h.addEventListener('click', ev => {
        const b = ev.target.closest('[data-t]'); if (!b) return;
        cerrarHoja(); setTimeout(() => empezarTutorial({ gen: TUTO_GEN, eco: TUTO_ECO, imp: TUTO_IMP }[b.dataset.t]), 260);
      });
    });
  }
  // ¿Es el primer paso que se puede ver? (los que no tienen su botón en pantalla se saltan)
  function primero(i) {
    for (let k = 0; k < i; k++) { const p = TUTO[k]; if (!p.sel || $(p.sel, actual && actual.el)) return false; }
    return true;
  }
  function tutorial(i, dir) {
    i = Math.max(0, i || 0); dir = dir || 1;
    $$('.tuto').forEach(x => x.remove());
    const paso = TUTO[i];
    if (!paso) { marcarTutorial(); Sonido.callar(); return; }
    const objetivo = paso.sel ? $(paso.sel, actual && actual.el) : null;
    if (paso.sel && !objetivo) { if (dir < 0 && i === 0) tutorial(1); else tutorial(i + dir, dir); return; }
    if (objetivo) objetivo.scrollIntoView({ block: 'center', behavior: reducido() ? 'auto' : 'smooth' });
    setTimeout(() => {
      const t = document.createElement('div'); t.className = 'tuto';
      let hueco = '';
      let arriba = true;
      if (objetivo) {
        const r = objetivo.getBoundingClientRect();
        hueco = `<div class="tuto-hueco" style="left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px"></div>`;
        arriba = r.top > innerHeight / 2;
      }
      const ultimo = i === TUTO.length - 1;
      t.innerHTML = `${hueco || '<div class="tuto-velo"></div>'}<div class="tuto-burbuja ${objetivo ? (arriba ? 'arriba' : 'abajo') : 'centro'}" role="dialog" aria-live="polite">
        <span class="tuto-cara">${Personaje.cara(yo().pj, ultimo ? 'contento' : 'normal')}</span>
        <div><p>${esc(paso.t(yo().nick))}</p><div class="tuto-pie"><span>${i + 1} de ${TUTO.length}</span><button class="btn btn-claro" data-tuto="fin">Saltar</button>${primero(i) ? '' : `<button class="btn btn-claro tuto-atras" data-tuto="ant" aria-label="Paso anterior">${I('atras', 18)}</button>`}<button class="btn btn-oro" data-tuto="sig">${ultimo ? '¡Vamos!' : 'Siguiente'}</button></div></div></div>`;
      document.body.appendChild(t);
      Sonido.voz(paso.voz);
      t.addEventListener('click', ev => {
        const b = ev.target.closest('[data-tuto]'); if (!b) return;
        if (b.dataset.tuto === 'sig') tutorial(i + 1);
        else if (b.dataset.tuto === 'ant') tutorial(i - 1, -1);
        else { t.remove(); marcarTutorial(); Sonido.callar(); }
      });
    }, objetivo ? 450 : 0);
  }


  // =====================================================================
  //  EVENTOS SORPRESA (modo «Imprevistos»)
  // =====================================================================
  const IMG_EVENTO = { E01: 'evento-ucrania', E02: 'evento-crisis-petroleo', E03: 'evento-aranceles', E04: 'evento-bce', E05: 'evento-crisis-financiera', E06: 'evento-covid',
    E07: 'evento-dana', E08: 'evento-volcan', E09: 'evento-cayucos', E10: 'evento-fondos-europeos', E11: 'evento-recaudacion', E12: 'evento-chips', E13: 'evento-cliente' };
  const GRAV = { leve: 'impacto_leve_pct_pib', medio: 'impacto_medio_pct_pib', fuerte: 'impacto_fuerte_pct_pib' };
  const GRAV_TXT = { leve: 'leve', medio: 'media', fuerte: 'fuerte' };
  const numES = x => Number(String(x).replace(',', '.'));
  const evDato = id => D.eventos.find(x => x.id === id);
  // Lee un efecto escrito con las palabras de la leyenda de la pestaña Eventos
  function leerEfecto(txt, impacto) {
    const out = { abs: {}, apoyo: {}, pib: 0, oblig: [], rescate: 0 };
    for (let parte of String(txt || '').split(';')) {
      parte = parte.trim();
      if (parte.includes('|')) {
        const alt = parte.split('|').map(x => x.trim());
        parte = (DIF === 'basico' ? alt.find(x => x.includes('(básico)')) : alt.find(x => x.includes('(avanzado)'))) || alt[0];
      }
      parte = parte.replace(/\((básico|avanzado)\)/g, '').trim();
      if (!parte || parte === 'nada') continue;
      let m;
      if ((m = parte.match(/^(gasto|ingreso|rescate) ([A-Z][A-Z0-9.]*) ([+-])\s*([\d,]*)\s*×\s*impacto$/))) {
        const v = (m[3] === '-' ? -1 : 1) * (m[4] ? numES(m[4]) : 1) * impacto;
        if (D.P[m[2]]) out.abs[m[2]] = (out.abs[m[2]] || 0) + v;
        if (m[1] === 'rescate') out.rescate += v;   // dinero para salvar bancos: cuenta como gasto, pero casi no mueve la demanda
      } else if ((m = parte.match(/^pib ([+-])\s*([\d,]*)\s*×?\s*impacto\s*÷\s*P_T$/))) {
        out.pib += (m[1] === '-' ? -1 : 1) * (m[2] ? numES(m[2]) : 1) * impacto / D.par.P_T;
      } else if ((m = parte.match(/^apoyo (\w+) ([+-])\s*([\d,]+)$/))) {
        out.apoyo[m[1]] = (out.apoyo[m[1]] || 0) + (m[2] === '-' ? -1 : 1) * numES(m[3]);
      } else if ((m = parte.match(/^(recorte_libre|subida_libre|gasto_libre) ([\d,]+)\s*×\s*impacto$/))) {
        out.oblig.push({ tipo: m[1], m: numES(m[2]) * impacto });
      } else console.warn('Efecto de evento que no entiendo:', parte);
    }
    return out;
  }
  function efectosEvento() {
    if (!EVENTO || !EVENTO.opcion) return null;
    const ev = evDato(EVENTO.id); if (!ev) return null;
    const a = leerEfecto(ev.efecto_automatico, EVENTO.impacto), b = leerEfecto(ev['efecto_' + EVENTO.opcion], EVENTO.impacto);
    const abs = Object.assign({}, a.abs); for (const k in b.abs) abs[k] = (abs[k] || 0) + b.abs[k];
    const apoyo = Object.assign({}, a.apoyo); for (const k in b.apoyo) apoyo[k] = (apoyo[k] || 0) + b.apoyo[k];
    // Si la noticia es una crisis que hunde el PIB, sus medidas duran lo que dura la crisis (se apagan como ella); si no, un año
    const persiste = /pib\s*-/.test(String(ev.efecto_automatico) + ';' + String(ev['efecto_' + EVENTO.opcion]));
    return { abs, apoyo, pib: a.pib + b.pib, oblig: a.oblig.concat(b.oblig), rescate: a.rescate + b.rescate, persiste };
  }
  function aplicarEvento() { const ef = efectosEvento(); J.st.abs = ef ? ef.abs : {}; J.st.absPersiste = !!(ef && ef.persiste); }
  function tareaEvento() { const ef = efectosEvento(); return ef && ef.oblig[0]; }
  function sumaAbs(raiz) { const ef = efectosEvento(); if (!ef) return 0; return Object.keys(ef.abs).filter(k => D.raizDe[k] === raiz).reduce((a, k) => a + ef.abs[k], 0); }
  function textoTarea(e) {
    const t = tareaEvento(); if (!t) return '';
    const c = J.cuentas();
    const hecho = t.tipo === 'recorte_libre' ? BASE.c.G + sumaAbs('GASTO') - c.G : t.tipo === 'subida_libre' ? c.I - BASE.c.I - sumaAbs('INGRESO') : c.G - BASE.c.G - sumaAbs('GASTO');
    const verbo = { recorte_libre: 'recorta', subida_libre: 'sube impuestos por', gasto_libre: 'gasta' }[t.tipo];
    return hecho >= t.m - 0.5 ? `Tarea del evento cumplida (${millones(t.m)})` : `Evento: ${verbo} ${millones(t.m)} · llevas ${millones(Math.max(0, hecho))}`;
  }
  function imagenEvento(ev) {
    const n = IMG_EVENTO[ev.id];
    return n && ILUS_LISTAS.has(n) ? `<img src="assets/ilustraciones/${n}.webp" alt="">` : `<span class="tile" style="width:72px;height:72px;--a:${ev.mejora_o_empeora === 'Mejora' ? '#5BD4BA;--b:#14957C' : '#FF8F87;--b:#D4524C'}">${I(ev.mejora_o_empeora === 'Mejora' ? 'subida' : 'alerta', 36, '#fff')}</span>`;
  }
  function lanzarEvento() {
    const lista = D.eventos.filter(x => x.efecto_automatico !== '' || x.opcion_1);
    // Como una baraja: no se repite ninguna noticia hasta que han salido todas (se guarda en el dispositivo)
    let mazo = (LS.get('barajaEv', []) || []).filter(id => lista.some(x => x.id === id));
    if (!mazo.length) {
      mazo = lista.map(x => x.id);
      for (let k = mazo.length - 1; k > 0; k--) { const r = Math.floor(Math.random() * (k + 1)); [mazo[k], mazo[r]] = [mazo[r], mazo[k]]; }
      const ultima = LS.get('ultimaEv', null);
      if (mazo.length > 1 && mazo[0] === ultima) mazo.push(mazo.shift()); // que no se repita al volver a barajar
    }
    const sig = mazo.shift(), ev = lista.find(x => x.id === sig);
    LS.set('barajaEv', mazo); LS.set('ultimaEv', ev.id);
    const graves = Object.keys(GRAV).filter(g => ev[GRAV[g]] !== '');
    const grav = graves[Math.floor(Math.random() * graves.length)];
    const pct = numES(ev[GRAV[grav]]);
    EVENTO = { id: ev.id, grav, pct, impacto: pct / 100 * D.pib, opcion: null };
    LS.set('evento', EVENTO);
    noticia();
  }
  function noticia() {
    const ev = evDato(EVENTO.id);
    Sonido.musica('evento');
    setTimeout(() => { Sonido.efecto('ultimaHora'); setTimeout(() => Sonido.voz('evento-' + ev.id), 1100); }, 60);
    const ops = [1, 2, 3].filter(n => ev['opcion_' + n]);
    abrirHoja(`<div class="noticia">
      <p class="etiqueta noticia-sup">${I('alerta', 14)} Última hora</p>
      <div class="noticia-img">${imagenEvento(ev)}</div>
      <h2>${esc(ev.titular_en_el_juego)}</h2>
      <div class="quienes"><span class="chip ${ev.mejora_o_empeora === 'Mejora' ? 'baja' : 'alerta'}">Gravedad: ${GRAV_TXT[EVENTO.grav] || EVENTO.grav}</span><span class="chip">Impacto: ${fmt(EVENTO.pct, 2)} % del PIB (${millones(EVENTO.impacto)})</span><span class="chip">${esc(ev.efecto)}</span></div>
      <h3 class="sub-h">¿Qué haces?</h3>
      <div class="opciones">${ops.map(n => `<button class="btn btn-claro btn-ancho op-ev" data-opev="${n}">${esc(ev['opcion_' + n])}</button>`).join('')}</div>
    </div>`, h => {
      h.addEventListener('click', ev2 => {
        const b = ev2.target.closest('[data-opev]'); if (!b) return;
        EVENTO.opcion = +b.dataset.opev; LS.set('evento', EVENTO);
        // Se vuelve a pintar la pantalla para que aparezca arriba la tarea del evento
        aplicarEvento(); guardar(); pintar();
        verdad();
      });
    }, true);
  }
  function verdad() {
    const ev = evDato(EVENTO.id), real = +ev.opcion_real;
    Sonido.musica(ambienteDe(actual && actual.r));
    setTimeout(() => { Sonido.efecto(EVENTO.opcion === real ? 'acierto' : 'logro'); Sonido.voz(EVENTO.opcion === real ? 'evento-parecido' : 'evento-distinto'); }, 80);
    abrirHoja(`<div class="noticia">
      <p class="etiqueta noticia-sup" style="color:var(--turquesa-osc)">${I('check', 14)} Esto pasó de verdad (${esc(ev.cuando)})</p>
      <h2>${esc(ev.nombre)}</h2>
      <p class="explica">${esc(ev.que_paso)}</p>
      <div class="aprendido"><h3>${I('cupula', 20)} Qué hizo el Gobierno</h3><p>${esc(ev.que_hizo_el_gobierno)}</p>
        ${ev.coste_oficial_millones ? `<p style="margin-top:8px"><b>${ev.mejora_o_empeora === 'Mejora' ? 'Lo que entró' : 'Coste'}:</b> ${millones(numES(ev.coste_oficial_millones))}</p>` : ''}</div>
      <p class="nota">${I(EVENTO.opcion === real ? 'estrella' : 'info', 16)}<span>${EVENTO.opcion === real ? 'Tu respuesta se parece a lo que hizo el Gobierno.' : `Lo que hizo el Gobierno se parece más a: «${esc(ev['opcion_' + real])}».`} ${esc(ev.nota_opciones)}</span></p>
      ${tareaEvento() ? `<p class="nota">${I('alerta', 16)}<span>Tienes una tarea: ${esc(textoTarea())}. La verás arriba, debajo de los indicadores.</span></p>` : ''}
      <p class="fuente" style="margin-top:12px">${I('info', 16)}<span>Fuente: ${esc(ev.fuente)}${ev.enlace ? ` · <a href="${esc(ev.enlace)}" target="_blank" rel="noopener">ver el documento oficial</a>` : ''}</span></p>
      <button class="btn btn-oro btn-ancho" style="margin-top:14px" data-hoja="cerrar">Seguir gobernando</button></div>`, h => {
      h.addEventListener('click', e2 => { if (e2.target.closest('[data-hoja="cerrar"]')) cerrarHoja(); });
    });
  }
  function quizasEvento() {
    if (DIF !== 'eventos' || RETO || !actual || !['resumen', 'panel', 'ficha', 'ingresos', 'pensiones'].includes(actual.r)) return;
    if (EVENTO && !EVENTO.opcion) { if (!$('.hoja')) noticia(); return; }
    if (!EVENTO && Object.keys(J.st.pct).length + Object.keys(J.st.pts).length >= 3) setTimeout(() => { if (!EVENTO && !$('.hoja')) lanzarEvento(); }, 900);
  }

  // =====================================================================
  //  Dificultad y «¿Cómo se calcula?»
  // =====================================================================
  function elegirDificultad(dif) {
    DIF = dif; LS.set('dificultad', DIF); J.st.avanzado = DIF !== 'basico';
    if (DIF !== 'eventos' && EVENTO) { EVENTO = null; LS.set('evento', null); aplicarEvento(); }
    cerrarHoja(); aviso('Modo: ' + NOMBRE_DIF[DIF], MODOS[DIF].ic);
    // Dentro del juego, si hay tutorial del modo sin ver, se va al Resumen para enseñarlo
    if (perfil && actual && !['inicio', 'avatar', 'resumen'].includes(actual.r) && !RETO && pasosPendientes().length) location.hash = '#resumen';
    else pintar();
  }
  // Tarjeta de un modo: qué es y botón para jugarlo
  function hojaModo(k) {
    const m = MODOS[k], ya = DIF === k;
    abrirHoja(`<div class="modo-cab"><span class="modo-ic m-${k}">${I(m.ic, 26, '#fff')}</span><div><p class="etiqueta">Modo de juego</p><h2>${NOMBRE_DIF[k]}</h2><p class="modo-lema">${m.lema}</p></div></div>
      <ul class="modo-ideas">${m.ideas.map(x => `<li>${I('check', 16)}<span>${x}</span></li>`).join('')}</ul>
      ${k === 'basico' || !perfil ? '' : `<p class="nota">${I('info', 16)}<span>Tus cambios se mantienen al cambiar de modo; solo cambia cómo se calculan.</span></p>`}
      <div class="acciones confirmar">${ya ? `<button class="btn btn-azul" data-c="no">Entendido</button>` : `<button class="btn btn-claro" data-c="no">Cancelar</button><button class="btn btn-azul" data-c="si">Jugar en ${NOMBRE_DIF[k]}</button>`}</div>`, h => {
      $('[data-c="no"]', h).addEventListener('click', cerrarHoja);
      const si = $('[data-c="si"]', h); if (si) si.addEventListener('click', () => elegirDificultad(k));
      Sonido.voz(m.voz);
    });
  }
  function hojaDificultad() {
    const op = k => `<button class="opcion-dif ${DIF === k ? 'on' : ''}" data-dif="${k}"><span class="modo-ic m-${k}">${I(MODOS[k].ic, 20, '#fff')}</span><span><b>${NOMBRE_DIF[k]}</b><small>${MODOS[k].lema}</small></span>${I('flecha', 16)}</button>`;
    abrirHoja(`<h2>Modo de juego</h2><p class="explica">Puedes cambiarlo cuando quieras: tus cambios se mantienen. Toca uno para ver en qué consiste.</p><div class="difs">
      ${op('basico')}${op('avanzado')}${op('eventos')}</div>`, h => {
      h.addEventListener('click', ev => { const b = ev.target.closest('[data-dif]'); if (b) { cerrarHoja(); setTimeout(() => hojaModo(b.dataset.dif), 260); } });
    });
  }
  // A largo plazo (10-20 años): lo que aportan (o quitan) la educación, la I+D y las obras. Orientativo.
  function largoPlazo(x) {
    if (!x || Math.abs(x.largoPct) < 0.005) return '';
    const sube = x.largoPct > 0;
    return `<p class="nota largo-plazo ${sube ? 'bien' : 'mal'}">${I(sube ? 'subida' : 'bajada', 16)}<span><b>A largo plazo (10-20 años):</b> por lo que cambias en educación, investigación y obras, el PIB podría ser un ${fmt(Math.abs(x.largoPct), 2)} % ${sube ? 'mayor' : 'menor'}. Es una estimación orientativa: estos efectos tardan, pero son los que hacen crecer a un país.</span></p>`;
  }
  function hojaEconomia() {
    const e = estado(), x = e.eco, p = D.par;
    if (!x) { hojaDificultad(); return; }
    const s2 = v => (v >= 0 ? '+' : '−') + fmt(Math.abs(v), 2);
    abrirHoja(`<p class="etiqueta">Modo Economista · estimación simplificada</p><h2>Efectos en la economía</h2>
      <div class="grid2">
        <div class="dato"><b class="num">${s2(x.dPIBpct)} %</b><small>PIB el primer año (${millones(x.dPIB1, true)})</small></div>
        <div class="dato"><b class="num">${x.empleos >= 0 ? '+' : '−'}${fmt(Math.abs(x.empleos), 0)}</b><small>empleos (directos y por el PIB)</small></div>
        <div class="dato"><b class="num">${s2(x.ipc)}</b><small>puntos de subida de precios (IPC)</small></div>
        <div class="dato"><b class="num">${millones(e.efEco || 0, true)}</b><small>en las cuentas por cómo cambia la economía</small></div>
      </div>
      <p class="nota">${I('info', 16)}<span>Según los estudios, el efecto en el PIB podría ir de ${s2(x.rangoPct[0])} % a ${s2(x.rangoPct[1])} %.</span></p>
      <h3 class="sub-h">¿Cómo se calcula?</h3>
      <p class="explica">El punto de partida es la fórmula de los apuntes, el <b>multiplicador</b>:</p>
      <div class="formula">PIB = C + I + G + X − M<br>k = 1 / (1 − c·(1 − t) + m)</div>
      <p class="explica"><i>c</i> es lo que se gasta de cada euro que se gana, <i>t</i> lo que se va en impuestos y <i>m</i> lo que se compra fuera.
      <b>El juego la afina por detrás</b>, como hacen los economistas, para que los resultados se parezcan más a la realidad.</p>
      <details class="afina"><summary>Ver qué afina</summary><ul>
        <li><b>Cada gasto y cada impuesto mueve distinto la economía.</b> La sanidad, la educación o el paro mueven más, porque ese dinero se gasta aquí; las pensiones, la defensa o las obras, algo menos el primer año; lo que se paga a la UE o a otros países, casi nada.</li>
        <li><b>No todo es lineal.</b> En una crisis (también si una noticia hunde la economía) el gasto mueve más; con la deuda muy alta, menos; y los cambios muy grandes rinden menos.</li>
        <li><b>Efectos a 5 años.</b> El empujón se va apagando, pero la inversión, la investigación y la educación hacen crecer al país poco a poco.</li>
        <li><b>Empleo.</b> Los sueldos públicos crean empleo directo; el resto llega por lo que sube o baja el PIB. Con más empleo se paga menos en paro.</li>
        <li><b>Precios.</b> Si la economía se calienta, suben los precios; con ellos suben las pensiones, y el BCE sube un poco los tipos de interés. También se recauda más: los tramos del IRPF no se ajustan a la inflación y la gente salta de tramo (progresividad en frío).</li>
        <li><b>Deuda.</b> Si la deuda sube mucho, los inversores piden más interés (prima de riesgo).</li>
        <li><b>Cicatrices.</b> Si la economía cae, una parte no se recupera nunca (paro de larga duración, empresas que cierran), sobre todo en una crisis.</li>
        <li><b>Cada impuesto tiene su escape.</b> Al subirlo se declara, se gana o se compra algo menos: más en las grandes fortunas y las grandes empresas, casi nada en los sueldos normales.</li>
      </ul></details>
      <h3 class="sub-h">Año a año</h3>
      <div class="anios">${x.anios.map((a, i) => `<div><small>Año ${i + 1}</small><b class="num">${s2(a.dPIBpct)} %</b><small>déficit ${fmt(a.def, 1)} %</small></div>`).join('')}</div>
      <p class="explica" style="margin-top:6px;font-size:var(--t-s)">Es la proyección a 5 años, que ya cuenta lo que se espera que crezca la economía. Por eso el déficit del año 1 puede salir un poco distinto del de arriba, que es el de tu presupuesto tal cual.</p>
      ${largoPlazo(x)}`);
  }

  // =====================================================================
  //  Reto de la crisis (solo en avanzado)
  // =====================================================================
  function recetaCrisis(r) {
    abrirHoja(`<p class="etiqueta">Reto ${r.orden} · ${esc(r.nombre)}</p><h2>Elige tu receta</h2><p class="explica">${esc(r.texto)}</p>
      <div class="difs">
        <button class="opcion-dif" data-receta="neoliberal"><span class="modo-ic m-eventos">${I('bajada', 20, '#fff')}</span><span><b>Austeridad: recortar y ahorrar</b><small>Bajar el gasto para que la deuda no se dispare y vuelva la confianza.</small></span>${I('flecha', 16)}</button>
        <button class="opcion-dif" data-receta="neokeynesiana"><span class="modo-ic m-avanzado">${I('subida', 20, '#fff')}</span><span><b>Estímulo keynesiano: gastar más</b><small>Subir el gasto para que la economía se recupere antes, aunque suba la deuda.</small></span>${I('flecha', 16)}</button>
      </div>`, h => {
      h.addEventListener('click', ev => { const b = ev.target.closest('[data-receta]'); if (b) { empezarReto(r, null); RETO.receta = b.dataset.receta; guardarReto(); refrescar(); } });
    });
  }

  // =====================================================================
  //  Navegación entre pantallas
  // =====================================================================
  // Música de fondo según la pantalla (archivos de assets/sonido/musica/)
  function ambienteDe(r) {
    if (r === 'inicio' || r === 'avatar') return 'inicio';
    if (r === 'resultados') return 'resultados';
    if (RETO && r !== 'retos') return 'reto';
    return 'gobierno';
  }
  const RUTAS = { inicio: Inicio, avatar: Crear, resumen: Resumen, panel: Panel, ficha: Ficha, resultados: Resultados, ingresos: Ingresos, pensiones: Pensiones, retos: MapaRetos, mitos: Mitos, mito: Mito, 'reto-lista': RetoLista };
  const CON_NAV = { resumen: 'resumen', panel: 'gastos', ficha: 'gastos', resultados: 'resultados', ingresos: 'ingresos', pensiones: 'gastos', retos: 'retos', mitos: 'resumen', mito: 'resumen', 'reto-lista': 'retos' };
  let actual = null;
  function pintar() {
    if (!D || !J) return; // aún se están cargando los datos: se pinta al terminar
    if (pendiente() && location.hash !== BORRADOR.hash) { // se va de la pantalla con un cambio sin aplicar
      const destino = location.hash || '#inicio';
      history.replaceState(null, '', BORRADOR.hash);
      preguntarSalida(destino);
      return;
    }
    if (BORRADOR && location.hash !== BORRADOR.hash) BORRADOR = null;
    const [r0, p] = (location.hash.slice(1) || 'inicio').split('/');
    if (r0 === 'avatar' && perfil) { location.replace('#resumen'); return; } // el personaje no se cambia durante la partida
    if (!perfil && r0 && !['inicio', 'avatar'].includes(r0)) { location.replace('#inicio'); return; } // sin personaje no se entra al juego
    const r = RUTAS[r0] ? r0 : 'inicio', S = RUTAS[r];
    cerrarHoja();
    $$('.tuto').forEach(x => x.remove()); // el tutorial no sigue en otra pantalla
    Sonido.callar();
    if (!(EVENTO && !EVENTO.opcion && Sonido.ambiente() === 'evento')) Sonido.musica(ambienteDe(r));
    const viejo = app.firstElementChild;
    const nuevo = document.createElement('section');
    nuevo.className = 'pantalla ' + r;
    nuevo.innerHTML = S.html(p);
    if (viejo) { viejo.classList.add('sale'); setTimeout(() => viejo.remove(), 170); }
    app.appendChild(nuevo);
    window.scrollTo(0, 0);
    actual = { r, S, el: nuevo };
    ultimoAnimo = null;
    if (S.montar) S.montar(nuevo, p);
    refrescar();
    if (EVENTO && !EVENTO.opcion) setTimeout(quizasEvento, 600);
    $$('#proto a').forEach(a => { if (a.getAttribute('href').slice(1) === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const nav = $('#nav');
    nav.classList.toggle('oculto', !CON_NAV[r]);
    $$('button', nav).forEach(b => { if (b.dataset.nav === CON_NAV[r]) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    document.title = { inicio: 'Gobierno mi país', avatar: 'Crea tu personaje · Gobierno mi país', resumen: 'Resumen · Gobierno mi país', panel: 'Gastos · Gobierno mi país', ficha: (D.P[Ficha.id] || {}).nombre + ' · Gobierno mi país', resultados: 'Resultados · Gobierno mi país', ingresos: 'Ingresos · Gobierno mi país', pensiones: 'Pensiones · Gobierno mi país', retos: 'Retos · Gobierno mi país', mitos: 'Cazabulos · Gobierno mi país', mito: 'Mito y realidad · Gobierno mi país', 'reto-lista': 'Reto · Gobierno mi país' }[r];
    if (r === 'ficha' && J.esIngreso(Ficha.id)) $$('button', nav).forEach(b => { if (b.dataset.nav === 'ingresos') b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  }
  // Cifras grandes en casillas estrechas (móvil, tarjetas de pensiones en el ordenador): si no caben, la letra se hace
  // un poco más pequeña, para que nunca se salgan de su casilla
  const CIFRAS = '.dato b, .pens-cifras b, .anios b, .destacada .gran';
  let relojEnc = 0;
  function encajar(root) {
    $$(CIFRAS, root || document).forEach(el => {
      el.style.fontSize = '';
      if (!el.clientWidth) return;
      let fs = parseFloat(getComputedStyle(el).fontSize), n = 0;
      while (el.scrollWidth > el.clientWidth + 1 && fs > 11 && n++ < 14) { fs -= 1; el.style.fontSize = fs + 'px'; }
    });
  }
  function encajarLuego(root) { // tras los números que cuentan hasta la cifra nueva (0,65 s)
    requestAnimationFrame(() => encajar(root));
    clearTimeout(relojEnc); relojEnc = setTimeout(() => encajar(root), 750);
  }
  addEventListener('resize', () => { clearTimeout(relojEnc); relojEnc = setTimeout(() => encajar(document), 200); });
  function refrescar() {
    pintarAplicar();
    if (!actual) return;
    const e = estado();
    refrescarHUD(actual.el, e);
    if (actual.S.refrescar) actual.S.refrescar(actual.el, e);
    encajarLuego(actual.el);
    // La guía del reto marca al momento las partidas que ya has cambiado
    const g = $('.guia-reto', actual.el);
    if (g) { const t = document.createElement('div'); t.innerHTML = guiaReto(actual.r === 'ficha' ? Ficha.id : actual.r === 'ingresos' ? 'ingresos' : null); const n = t.firstElementChild; if (n) { n.classList.remove('aparece'); g.replaceWith(n); } else g.remove(); }
  }
  function cambio() { guardar(); refrescar(); if (!pendiente()) quizasEvento(); }

  // ---------- «Aplicar cambio» (pedido por Carlos, 10-12) ----------
  // Lo que se cambia en la ficha, en Ingresos o en Pensiones queda pendiente hasta pulsar «Aplicar cambio».
  // Mientras, se ve su efecto (también en la barra de arriba). Al aplicar se va al Resumen, con un aviso para volver.
  // Si se sale sin aplicar, se pregunta: Aplicar o Descartar.
  const EDITA = ['ficha', 'ingresos', 'pensiones'];
  let BORRADOR = null; // { hash, foto, hist }: cómo estaba todo antes del primer cambio en esta pantalla
  function editar() { if (!BORRADOR && actual && EDITA.includes(actual.r)) BORRADOR = { hash: location.hash, foto: J.foto(), hist: J.histLen() }; }
  function pendiente() { return !!(BORRADOR && J.foto() !== BORRADOR.foto); }
  function textoCambio() {
    const a = JSON.parse(BORRADOR.foto), n = { pct: J.st.pct, pts: J.st.pts }, ids = [];
    for (const k of ['pct', 'pts']) for (const id of new Set([...Object.keys(a[k]), ...Object.keys(n[k])])) if ((a[k][id] || 0) !== (n[k][id] || 0)) ids.push([k, id]);
    if (ids.length === 1 && ids[0][0] === 'pct' && D.P[ids[0][1]]) { const id = ids[0][1], v = J.st.pct[id] || 0; return `${D.P[id].nombre}: ${v ? pctTxt(v) : 'como estaba'}`; }
    if (ids.length === 1) { // un tipo o un tramo: «IRPF · Hasta 12.450 €: +1 punto»
      const id = ids[0][1], tr = D.tramos.find(x => x.id === id), padre = D.P[tr ? tr.pid : id], v = J.st.pts[id] || 0;
      const nom = (padre ? padre.nombre : 'Tipo') + (tr ? ' · ' + tr.nombre.replace(/ \(\d+(,\d+)? %\)$/, '') : '');
      return `${nom}: ${v ? (v > 0 ? '+' : '−') + fmt(Math.abs(v), v % 1 ? 1 : 0) + (Math.abs(v) === 1 ? ' punto' : ' puntos') : 'como estaba'}`;
    }
    // Todas las pensiones a la vez (botones de arriba de Pensiones): «Pensiones: +2,8 %»
    const vs = new Set(ids.map(([k, id]) => J.st[k][id] || 0));
    if (ids.every(([k, id]) => k === 'pct' && IDS_PENS.includes(id)) && vs.size === 1) { const v = [...vs][0]; return `Pensiones: ${v ? pctTxt(v) : 'como estaban'}`; }
    return `${fmt(ids.length, 0)} cambios aplicados`;
  }
  function fijarCambio() { // el cambio cuenta: un solo paso para la flecha de deshacer
    if (pendiente()) J.recortarHist(BORRADOR.hist, BORRADOR.foto);
    BORRADOR = null; guardar(); pintarAplicar();
  }
  function aplicarCambio() {
    if (!pendiente()) { BORRADOR = null; pintarAplicar(); return; }
    const volver = BORRADOR.hash, txt = textoCambio();
    fijarCambio();
    Sonido.efecto('acierto');
    location.hash = '#resumen';
    setTimeout(() => {
      aviso(txt, 'check', { boton: 'Seguir cambiando', accion: () => { location.hash = volver; } });
      quizasEvento();
    }, 250);
  }
  function descartarCambio() {
    if (BORRADOR) J.volverA(BORRADOR.foto, BORRADOR.hist);
    BORRADOR = null; guardar();
  }
  function preguntarSalida(destino) {
    abrirHoja(`<p class="etiqueta">${I('alerta', 16)} Sin aplicar</p><h2>Tienes un cambio sin aplicar</h2>
      <p class="explica">${esc(textoCambio().replace(/ aplicados?$/, ''))}. ¿Lo aplicas o lo descartas?</p>
      <div class="acciones confirmar"><button class="btn btn-claro" data-c="no">Descartar</button><button class="btn btn-azul" data-c="si">${I('check', 20)} Aplicar</button></div>`, h => {
      $('[data-c="no"]', h).addEventListener('click', () => { cerrarHoja(); descartarCambio(); Sonido.efecto('deshacer'); aviso('Cambio descartado', 'deshacer'); location.hash = destino; });
      $('[data-c="si"]', h).addEventListener('click', () => { const txt = textoCambio(); cerrarHoja(); fijarCambio(); Sonido.efecto('acierto'); aviso(txt, 'check'); location.hash = destino; });
      setTimeout(() => $('[data-c="si"]', h).focus(), 50);
    });
  }
  function pintarAplicar() {
    let b = $('#aplicar');
    const ver = pendiente() && actual && EDITA.includes(actual.r) && !$('#nav').classList.contains('oculto');
    if (!ver) { if (b) b.remove(); document.body.classList.remove('con-aplicar'); return; }
    if (!b) {
      b = document.createElement('button'); b.id = 'aplicar'; b.className = 'aplicar-btn'; b.dataset.acc = 'aplicar';
      b.innerHTML = `${I('check', 20)} Aplicar cambio`;
      document.body.appendChild(b);
    }
    document.body.classList.add('con-aplicar');
  }

  // Clics generales
  document.addEventListener('click', ev => {
    const t = ev.target.closest('[data-ir],[data-acc],[data-metro],[data-nav]');
    if (!t) return;
    if (t.dataset.ir) {
      cerrarHoja();
      // «Ancla»: tras llegar, baja hasta esa fila (por ejemplo, un tramo del IRPF en Ingresos)
      const ancla = t.dataset.ancla, bajar = () => { const f = ancla && $(`[data-tipo="${ancla}"]`); if (f) { f.scrollIntoView({ behavior: reducido() ? 'auto' : 'smooth', block: 'center' }); f.classList.add('resaltar'); setTimeout(() => f.classList.remove('resaltar'), 1600); } };
      if (location.hash === t.dataset.ir) bajar(); else { location.hash = t.dataset.ir; if (ancla) setTimeout(bajar, 450); }
      return;
    }
    if (t.dataset.metro) { metroInfo(t.dataset.metro); return; }
    if (t.dataset.nav) {
      const n = t.dataset.nav;
      if (n === 'resumen') location.hash = '#resumen';
      else if (n === 'gastos') location.hash = '#panel';
      else if (n === 'resultados') location.hash = '#resultados';
      else if (n === 'ingresos') location.hash = '#ingresos';
      else if (n === 'retos') location.hash = '#retos';
      return;
    }
    const a = t.dataset.acc;
    if (a === 'aplicar') aplicarCambio();
    else if (a === 'deshacer') { if (J.deshacer()) { if (BORRADOR && J.histLen() <= BORRADOR.hist) BORRADOR = null; Sonido.efecto('deshacer'); cambio(); aviso('Cambio deshecho', 'deshacer'); } else aviso('No hay nada que deshacer', 'info'); }
    else if (a === 'reiniciar' && RETO) confirmarReinicio(true, () => { Sonido.efecto('reiniciar'); J.reiniciar(); aplicarCambiosReto(RETO.r); cambio(); aviso('Has vuelto al principio del reto', 'reiniciar'); });
    else if (a === 'reto-info') infoReto();
    else if (a === 'reto-fin') { fijarCambio(); terminarReto(); }
    else if (a === 'quien') hojaQuien(Ficha.id);
    else if (a === 'reiniciar') { if (hayCambios() || EVENTO) confirmarReinicio(false, () => { Sonido.efecto('reiniciar'); J.reiniciar(); EVENTO = null; LS.set('evento', null); aplicarEvento(); cambio(); aviso('Has vuelto al presupuesto real', 'reiniciar'); if (actual.r === 'resultados') pintar(); }); else aviso('Ya estás en el presupuesto real', 'info'); }
    else if (a === 'buscar') buscador();
    else if (a === 'anim') { ajustes.anim = !ajustes.anim; LS.set('ajustes', ajustes); document.documentElement.classList.toggle('sin-anim', !ajustes.anim); pintar(); aviso(ajustes.anim ? 'Animaciones activadas' : 'Animaciones desactivadas', 'rayo'); }
    else if (a === 'pdf') hojaInforme();
    else if (a === 'creditos') hojaCreditos();
    else if (a === 'nueva-partida') nuevaPartida();
    else if (a === 'menu') menuPartida();
    else if (a === 'cargar-portada') cargarDesdePortada();
    else if (a === 'exportar') exportarPartida();
    else if (a === 'importar') confirmarCarga(importarPartida);
    else if (a === 'tutorial') elegirTutorial();
    else if (a === 'tuto-retos') empezarTutorial(TUTO_RET);
    else if (a === 'eco') hojaEconomia();
    else if (a === 'dif') hojaDificultad();
    else if (a === 'evento-ver') verdad();
    else if (a === 'ejemplo') {
      J.reiniciar();
      for (const k in EJEMPLO.pct) J.setPct(k, EJEMPLO.pct[k], true);
      for (const k in EJEMPLO.pts) J.setPts(k, EJEMPLO.pts[k], true);
      guardar(); pintar();
    }
  });
  document.addEventListener('click', ev => { const b = ev.target.closest('[data-dif-ini]'); if (b) hojaModo(b.dataset.difIni); });
  document.addEventListener('keydown', ev => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('[role=button][data-ir]')) { ev.preventDefault(); ev.target.click(); }
  });
  window.addEventListener('hashchange', pintar);

  // =====================================================================
  //  Arranque
  // =====================================================================
  async function arrancar() {
    document.documentElement.classList.toggle('sin-anim', !ajustes.anim);
    const bar = $('#carga .barra>i'), txt = $('#carga p');
    try {
      D = await Motor.cargar('datos/', (h, n) => { bar.style.width = (h / n * 100) + '%'; });
    } catch (err) {
      txt.textContent = 'No se han podido cargar los datos. Comprueba la conexión y vuelve a entrar.';
      console.error(err);
      return;
    }
    J = Motor.nuevo(D, LS.get('juego', null));
    RETOS = Retos.preparar(D);
    instalarGuardas();
    { const lh = J.limpiarHist, re = J.reiniciar; J.limpiarHist = () => { BORRADOR = null; lh(); }; J.reiniciar = () => { BORRADOR = null; re(); }; }
    const rg = LS.get('reto', null), rr = rg && RETOS.find(x => x.id === rg.id);
    if (rr) RETO = { r: rr, rg: Retos.reglas(D, rr), vistas: new Set(rg.vistas || []), acierto: rg.acierto, libre: rg.libre, receta: rg.receta || null };
    J.st.avanzado = DIF !== 'basico';
    BASE = (() => {
      const g = { pct: J.st.pct, pts: J.st.pts, abs: J.st.abs }, ev = EVENTO;
      J.st.pct = {}; J.st.pts = {}; J.st.abs = {}; EVENTO = null;
      const e = estado();
      J.st.pct = g.pct; J.st.pts = g.pts; J.st.abs = g.abs; EVENTO = ev;
      return e;
    })();
    aplicarEvento();
    BASE_RETO = { c: BASE.c };
    $('#carga').style.opacity = 0; setTimeout(() => $('#carga').remove(), 300);
    pintar();
    // Solo para la prueba automática (herramientas/prueba_cuadra.py): index.html?prueba deja ver el estado del juego
    if (/[?&]prueba(&|$)/.test(location.search)) window.__prueba = {
      J: () => J, D: () => D, BASE: () => BASE, estado: () => estado(), dif: () => DIF, evento: () => EVENTO,
      modo: m => elegirDificultad(m),
      ir(h) { cerrarHoja(); if (location.hash !== h) history.replaceState(null, '', h); pintar(); return actual && actual.r; },
      deltaDe: tid => deltaDe(tid), idsPens: () => IDS_PENS.slice(), bloqueada: id => J.bloqueada(id) || null,
      retos: () => RETOS.map(r => ({ id: r.id, orden: r.orden, nombre: r.nombre, cambios: r.cambios, avanzado: r.avanzado })), reto: () => RETO && RETO.r.id,
      poner(pct, pts) { J.st.pct = { ...(pct || {}) }; J.st.pts = { ...(pts || {}) }; J.limpiarHist(); guardar(); },
      ponerEvento(ev) { EVENTO = ev; LS.set('evento', ev); aplicarEvento(); },
      async pdf() {
        const x = await datosInforme(['Prueba'], 'Texto de prueba.');
        const b = new Uint8Array(await Informe.generar(x));
        let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
        return { datos: Object.assign({}, x, { avatar: null }), b64: btoa(s) };
      }
    };
  }
  arrancar();
})();
