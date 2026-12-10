/* © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md) */
/* «Gobierno mi país» · Sonido: música de fondo, efectos y voz.
   - Tres canales que se activan o silencian por separado: música, efectos y voz.
   - El navegador no deja sonar nada hasta el primer toque: el sonido arranca entonces,
     bajo, y sube hasta el volumen normal en 10 segundos.
   - Los efectos se crean con código (Web Audio): no hay archivos.
   - La música y la voz son archivos de assets/sonido/. Solo se piden los que están en
     assets/sonido/sonidos.json (lo genera herramientas/sonidos.py), así que, mientras
     falten, el juego funciona igual, sin errores.
   - Lo que elige cada alumno se guarda en este navegador.
   - La voz se calla al cambiar de pantalla, al cerrar una ventana o al pasar de paso en el tutorial. */
const Sonido = (function () {
  'use strict';
  const CLAVE = 'gmp.sonido';
  const VOL = { musica: 0.3, efectos: 0.5, voz: 1 };   // volumen de cada canal con todo activado
  const SUBIDA = 10;                                   // segundos hasta el volumen normal
  const VOL_INICIAL = 0.3;                             // volumen al arrancar (30 %)
  const AGACHA = 0.3;                                  // la música baja al 30 % mientras habla la voz
  let pref = { musica: true, efectos: true, voz: true };
  try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g) pref = Object.assign(pref, g); } catch (e) { /* sin almacenamiento */ }
  const guardarPref = () => { try { localStorage.setItem(CLAVE, JSON.stringify(pref)); } catch (e) { /* sin almacenamiento */ } };

  let ctx = null, master = null, canal = {}, agacha = null, iniciado = false;
  let lista = { musica: new Set(), voz: new Set() };
  fetch('assets/sonido/sonidos.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : null).then(j => {
    if (!j) return;
    lista = { musica: new Set(j.musica || []), voz: new Set(j.voz || []) };
    if (iniciado && deseada) { const d = deseada; deseada = null; musica(d); }
  }).catch(() => { /* sin lista: no suena música ni voz */ });

  function crear() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { ctx = new AC(); } catch (e) { return false; }
    master = ctx.createGain();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
    for (const k in VOL) { canal[k] = ctx.createGain(); canal[k].gain.value = pref[k] ? VOL[k] : 0; canal[k].connect(master); }
    agacha = ctx.createGain(); agacha.connect(canal.musica);
    return true;
  }
  function desbloquear() {
    if (!crear()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (iniciado) return;
    iniciado = true;
    const t = ctx.currentTime;
    master.gain.setValueAtTime(VOL_INICIAL, t);
    master.gain.linearRampToValueAtTime(1, t + SUBIDA);
    if (deseada) { const d = deseada; deseada = null; musica(d); }
  }
  ['pointerdown', 'keydown', 'touchstart', 'touchend', 'click'].forEach(ev => document.addEventListener(ev, desbloquear, { capture: true, passive: true }));
  // Si se cambia de pestaña o se bloquea la pantalla, se pausa todo
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { ctx.suspend().catch(() => {}); vozEl && !vozEl.paused && vozEl.pause(); }
    else if (iniciado) ctx.resume().catch(() => {});
  });

  // ---------------------------------------------------------------------
  //  Efectos creados con código
  // ---------------------------------------------------------------------
  const NOTA = n => 440 * Math.pow(2, (n - 69) / 12);   // número MIDI → hercios
  function tono(f, ini, dur, o = {}) {
    const t = ctx.currentTime + ini;
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.type = o.tipo || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.hasta) osc.frequency.exponentialRampToValueAtTime(o.hasta, t + dur);
    const v = o.vol == null ? 0.5 : o.vol, at = o.ataque || 0.005;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(v, t + at);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let ultimo = env;
    if (o.filtro) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.filtro; env.connect(fl); ultimo = fl; }
    osc.connect(env); ultimo.connect(canal.efectos);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  // Campanita: fundamental + armónicos que se apagan antes
  function campana(f, ini, dur, vol) {
    tono(f, ini, dur, { vol: vol, tipo: 'sine' });
    tono(f * 2.01, ini, dur * 0.6, { vol: vol * 0.35, tipo: 'sine' });
    tono(f * 3.02, ini, dur * 0.35, { vol: vol * 0.15, tipo: 'sine' });
  }
  let ruidoBuf = null;
  function ruido(ini, dur, o = {}) {
    if (!ruidoBuf) {
      ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate);
      const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + ini;
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), env = ctx.createGain();
    src.buffer = ruidoBuf;
    fl.type = 'bandpass'; fl.Q.value = o.q || 1.2;
    fl.frequency.setValueAtTime(o.de || 600, t); fl.frequency.exponentialRampToValueAtTime(o.a || 2400, t + dur);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(o.vol || 0.15, t + dur * 0.4);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(env); env.connect(canal.efectos);
    src.start(t); src.stop(t + dur + 0.05);
  }
  const arpegio = (notas, paso, dur, o) => notas.forEach((n, i) => tono(NOTA(n), i * paso, dur, o));
  const EFECTOS = {
    clic: () => tono(1250, 0, 0.05, { vol: 0.16, tipo: 'triangle', hasta: 900 }),
    subir: () => { tono(NOTA(79), 0, 0.09, { vol: 0.22, tipo: 'triangle' }); tono(NOTA(84), 0.06, 0.12, { vol: 0.22, tipo: 'triangle' }); },
    bajar: () => { tono(NOTA(76), 0, 0.09, { vol: 0.22, tipo: 'triangle' }); tono(NOTA(71), 0.06, 0.12, { vol: 0.22, tipo: 'triangle' }); },
    hoja: () => ruido(0, 0.22, { de: 500, a: 2600, vol: 0.07 }),
    deshacer: () => tono(950, 0, 0.16, { vol: 0.2, tipo: 'sine', hasta: 480 }),
    reiniciar: () => arpegio([84, 79, 76, 72], 0.06, 0.14, { vol: 0.18, tipo: 'triangle' }),
    acierto: () => { arpegio([72, 76, 79], 0.08, 0.22, { vol: 0.22, tipo: 'triangle' }); campana(NOTA(84), 0.24, 0.6, 0.18); },
    fallo: () => { tono(NOTA(50), 0, 0.16, { vol: 0.2, tipo: 'square', filtro: 900 }); tono(NOTA(47), 0.14, 0.26, { vol: 0.2, tipo: 'square', filtro: 700 }); },
    bloqueado: () => { tono(160, 0, 0.12, { vol: 0.35, tipo: 'sine', hasta: 90 }); ruido(0, 0.08, { de: 300, a: 200, vol: 0.06 }); },
    // Cruzar un límite: el déficit pasa del 3 % o el apoyo baja de 50
    alerta: () => { [0, 0.18].forEach(t => { tono(NOTA(76), t, 0.08, { vol: 0.18, tipo: 'square', filtro: 2200 }); tono(NOTA(72), t + 0.08, 0.09, { vol: 0.18, tipo: 'square', filtro: 2200 }); }); },
    // Volver a cumplir un límite
    logro: () => { campana(NOTA(84), 0, 0.5, 0.16); campana(NOTA(91), 0.09, 0.7, 0.14); },
    // Noticia de última hora
    ultimaHora: () => {
      tono(NOTA(45), 0, 0.5, { vol: 0.32, tipo: 'sawtooth', filtro: 600 });
      arpegio([69, 69, 76, 81], 0.13, 0.12, { vol: 0.22, tipo: 'square', filtro: 2600 });
      tono(NOTA(81), 0.52, 0.45, { vol: 0.18, tipo: 'triangle' });
    },
    estrella: () => campana(NOTA(88), 0, 0.7, 0.2),
    estrellaApagada: () => tono(NOTA(64), 0, 0.18, { vol: 0.12, tipo: 'sine' }),
    fanfarria: () => {
      arpegio([72, 76, 79], 0.11, 0.18, { vol: 0.2, tipo: 'sawtooth', filtro: 2400 });
      [72, 76, 79, 84].forEach(n => tono(NOTA(n), 0.36, 0.9, { vol: 0.13, tipo: 'sawtooth', filtro: 2600, ataque: 0.02 }));
      campana(NOTA(96), 0.4, 1, 0.12);
    },
    superado: () => { arpegio([72, 76, 79], 0.1, 0.2, { vol: 0.2, tipo: 'triangle' }); tono(NOTA(84), 0.3, 0.5, { vol: 0.18, tipo: 'triangle' }); },
    intentar: () => arpegio([67, 65, 64], 0.14, 0.24, { vol: 0.16, tipo: 'triangle' }),
    deslizar: f => tono(320 + 900 * f, 0, 0.03, { vol: 0.08, tipo: 'triangle' })
  };
  let clicPendiente = null, bloqueoHasta = 0;
  function efecto(n, arg) {
    if (clicPendiente) { clearTimeout(clicPendiente); clicPendiente = null; }
    if (!iniciado || !pref.efectos || !EFECTOS[n]) return;
    const ahora = performance.now();
    if (n === 'bloqueado') bloqueoHasta = ahora + 150;
    else if (ahora < bloqueoHasta && (n === 'subir' || n === 'bajar' || n === 'deslizar')) return;
    try { EFECTOS[n](arg); } catch (e) { /* un efecto que falla no para el juego */ }
  }
  // Cada toque en un botón suena «clic», salvo que el juego ponga un efecto propio en ese mismo toque
  document.addEventListener('click', ev => {
    const b = ev.target.closest('button,a[href],[role=button],summary');
    if (!b || b.disabled || b.closest('[data-sin-clic]')) return;
    if (clicPendiente) clearTimeout(clicPendiente);
    clicPendiente = setTimeout(() => { clicPendiente = null; if (iniciado && pref.efectos) EFECTOS.clic(); }, 0);
  }, true);
  // Las barras deslizantes suenan más agudo cuanto más alto está el valor
  let ultimoTic = 0;
  document.addEventListener('input', ev => {
    const r = ev.target;
    if (!r.matches || !r.matches('input[type=range]')) return;
    const t = performance.now(); if (t - ultimoTic < 45) return; ultimoTic = t;
    const mn = +r.min || 0, mx = +r.max || 100;
    efecto('deslizar', (+r.value - mn) / (mx - mn || 1));
  }, true);

  // ---------------------------------------------------------------------
  //  Música (archivos en assets/sonido/musica/NOMBRE.mp3, en bucle, con fundido)
  // ---------------------------------------------------------------------
  let deseada = null, sonando = null; // { nombre, el, g }
  function musica(nombre) {
    if (sonando && sonando.nombre === nombre) return;
    if (!iniciado) { deseada = nombre; return; }
    // Fundido de salida de la que suena
    if (sonando) {
      const s = sonando, t = ctx.currentTime;
      s.g.gain.cancelScheduledValues(t); s.g.gain.setValueAtTime(s.g.gain.value, t); s.g.gain.linearRampToValueAtTime(0, t + 1.2);
      setTimeout(() => { s.el.pause(); s.el.removeAttribute('src'); s.el.load(); }, 1300);
      sonando = null;
    }
    if (!nombre || !lista.musica.has(nombre)) { deseada = nombre; return; }
    deseada = null;
    const el = new Audio(); el.loop = true; el.preload = 'auto'; el.crossOrigin = 'anonymous';
    el.src = `assets/sonido/musica/${nombre}.mp3`;
    const g = ctx.createGain(); g.gain.value = 0;
    try { ctx.createMediaElementSource(el).connect(g); } catch (e) { return; }
    g.connect(agacha);
    sonando = { nombre, el, g };
    const t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.5);
    if (pref.musica) el.play().catch(() => {});
  }
  const ambiente = () => (sonando ? sonando.nombre : deseada);

  // ---------------------------------------------------------------------
  //  Voz (archivos en assets/sonido/voz/ID.mp3)
  // ---------------------------------------------------------------------
  let vozEl = null, vozNodo = null;
  function voz(id) {
    callar();
    if (!iniciado || !pref.voz || !lista.voz.has(id)) return false;
    if (!vozEl) {
      vozEl = new Audio(); vozEl.preload = 'auto'; vozEl.crossOrigin = 'anonymous';
      try { vozNodo = ctx.createMediaElementSource(vozEl); vozNodo.connect(canal.voz); } catch (e) { vozEl = null; return false; }
      vozEl.addEventListener('playing', () => { bajarMusica(true); pastilla(true); });
      ['ended', 'pause', 'error'].forEach(ev => vozEl.addEventListener(ev, () => { bajarMusica(false); pastilla(false); }));
    }
    vozEl.src = `assets/sonido/voz/${id}.mp3`;
    vozEl.play().catch(() => {});
    return true;
  }
  function callar() { if (vozEl && !vozEl.paused) vozEl.pause(); }
  function bajarMusica(si) {
    if (!agacha) return;
    const t = ctx.currentTime;
    agacha.gain.cancelScheduledValues(t); agacha.gain.setValueAtTime(agacha.gain.value, t);
    agacha.gain.linearRampToValueAtTime(si ? AGACHA : 1, t + (si ? 0.3 : 0.8));
  }

  // ---------------------------------------------------------------------
  //  Botón del altavoz (siempre visible) y panel para elegir qué suena
  // ---------------------------------------------------------------------
  const svg = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ICO = {
    on: svg('<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" fill-opacity=".9"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>'),
    medio: svg('<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" fill-opacity=".9"/><path d="M16.5 9a4 4 0 0 1 0 6"/>'),
    off: svg('<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" fill-opacity=".9"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>')
  };
  const NOMBRES = { musica: 'Música', efectos: 'Efectos', voz: 'Voz' };
  let boton = null, panel = null, abiertoDesde = null, hablando = false;
  function estadoIco() { const n = ['musica', 'efectos', 'voz'].filter(k => pref[k]).length; return n === 3 ? 'on' : n ? 'medio' : 'off'; }
  // Botón para poner en la cabecera de las pantallas sin barra inferior (inicio, personaje)
  const etiqueta = () => estadoIco() === 'off' ? 'Sonido apagado: tocar para elegir' : 'Sonido: tocar para elegir';
  function botonHTML(clase) {
    return `<button type="button" class="${clase || 'btn-ico oscuro'} son-abrir${hablando ? ' habla' : ''}" data-son-abrir data-sin-clic aria-haspopup="true" aria-expanded="false" aria-label="${etiqueta()}" title="Sonido">${ICO[estadoIco()]}</button>`;
  }
  function pintarBoton() {
    const e = estadoIco();
    document.querySelectorAll('[data-son-abrir]').forEach(b => { b.innerHTML = ICO[e]; b.setAttribute('aria-label', etiqueta()); b.classList.toggle('apagado', e === 'off'); });
    if (!panel) return;
    panel.querySelectorAll('[data-canal]').forEach(b => { const k = b.dataset.canal; b.setAttribute('aria-pressed', pref[k]); b.querySelector('small').textContent = pref[k] ? 'Activada' : 'Apagada'; });
    panel.querySelector('[data-todo]').textContent = e === 'off' ? 'Activar todo' : 'Silenciar todo';
  }
  function poner(k, v) {
    pref[k] = v; guardarPref();
    if (ctx) {
      const t = ctx.currentTime;
      canal[k].gain.cancelScheduledValues(t); canal[k].gain.setValueAtTime(canal[k].gain.value, t);
      canal[k].gain.linearRampToValueAtTime(v ? VOL[k] : 0, t + 0.25);
    }
    if (k === 'musica' && sonando) { if (v) sonando.el.play().catch(() => {}); else setTimeout(() => { if (!pref.musica && sonando) sonando.el.pause(); }, 300); }
    if (k === 'voz' && !v) callar();
    pintarBoton();
  }
  function abrirPanel(desde) {
    if (abiertoDesde) abiertoDesde.setAttribute('aria-expanded', 'false');
    if (!desde) { panel.hidden = true; abiertoDesde = null; return; }
    const r = desde.getBoundingClientRect();
    panel.style.right = Math.max(8, innerWidth - r.right) + 'px';
    if (r.top > innerHeight / 2) { panel.style.top = 'auto'; panel.style.bottom = (innerHeight - r.top + 8) + 'px'; }
    else { panel.style.bottom = 'auto'; panel.style.top = (r.bottom + 8) + 'px'; }
    panel.hidden = false; abiertoDesde = desde; desde.setAttribute('aria-expanded', 'true');
    const p = panel.querySelector('[data-canal]'); if (p) p.focus({ preventScroll: true });
  }
  function montarUI() {
    // Botón flotante: se ve en las pantallas con la barra inferior (en las demás va en la cabecera)
    boton = document.createElement('div');
    boton.className = 'son-flota'; boton.innerHTML = botonHTML('son-btn');
    panel = document.createElement('div');
    panel.className = 'son-panel'; panel.hidden = true; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Sonido');
    panel.dataset.sinClic = '';
    panel.innerHTML = `<p class="son-tit">Sonido</p>${['musica', 'efectos', 'voz'].map(k => `<button type="button" class="son-op" data-canal="${k}" aria-pressed="${pref[k]}"><span>${NOMBRES[k]}</span><small></small><i></i></button>`).join('')}<button type="button" class="son-todo" data-todo></button>`;
    document.body.append(boton, panel);
    document.addEventListener('click', ev => {
      const a = ev.target.closest('[data-son-abrir]');
      if (a) { desbloquear(); abrirPanel(panel.hidden || abiertoDesde !== a ? a : null); return; }
      if (!panel.hidden && !ev.target.closest('.son-panel')) abrirPanel(null);
    });
    panel.addEventListener('click', ev => {
      const b = ev.target.closest('[data-canal],[data-todo]'); if (!b) return;
      if (b.dataset.canal) poner(b.dataset.canal, !pref[b.dataset.canal]);
      else { const on = estadoIco() === 'off'; ['musica', 'efectos', 'voz'].forEach(k => poner(k, on)); }
      if (iniciado && pref.efectos) EFECTOS.clic();
    });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !panel.hidden) { const d = abiertoDesde; abrirPanel(null); if (d) d.focus(); } });
    addEventListener('resize', () => { if (!panel.hidden) abrirPanel(null); });
    pintarBoton();
  }
  // Mientras habla la voz, el altavoz se ilumina
  function pastilla(si) { hablando = si; document.querySelectorAll('[data-son-abrir]').forEach(b => b.classList.toggle('habla', si)); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montarUI); else montarUI();

  // Estrellas que aparecen una a una (mismos tiempos que la animación de estilos.css)
  function estrellas(n, total) {
    for (let i = 0; i < (total || 3); i++) setTimeout(() => efecto(i < n ? 'estrella' : 'estrellaApagada'), 600 + i * 280 + 200);
  }

  return { efecto, musica, voz, callar, estrellas, ambiente, botonHTML, activo: k => !!pref[k] };
})();
