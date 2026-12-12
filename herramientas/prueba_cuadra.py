#!/usr/bin/env python3
# © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md)
"""Prueba automática de «Gobierno mi país»: comprueba que todo cuadra.

Uso:  python3 herramientas/prueba_cuadra.py            (completa, unos minutos)
      python3 herramientas/prueba_cuadra.py --rapida   (una muestra de cada cosa)

Abre el juego en un navegador sin ventana (Playwright) con index.html?prueba, pone cambios en todas las
partidas e impuestos, en los tres modos, y en las noticias de Imprevistos y los retos, y comprueba:
  · que lo que entra menos lo que sale más el efecto en la economía da el saldo (y el déficit);
  · que la barra de arriba dice lo mismo en todas las pantallas;
  · que el Resumen, Gastos, la ficha, Ingresos, Pensiones y Resultados dicen lo mismo;
  · que las subpartidas suman la partida, los tramos suman el impuesto y las tarjetas suman el total;
  · que en Básico las cuentas salen exactas, calculadas aparte desde los CSV;
  · que «Si la eliminaras» dice lo mismo que pasa al eliminarla de verdad;
  · que el PDF dice lo mismo que la pantalla;
  · que no sale ningún NaN, «undefined» ni cifra imposible.
Escribe un informe (consola y herramientas/prueba_cuadra.txt) y sale con error si algo no cuadra.
Necesita: pip install playwright && playwright install chromium; y pdftotext (poppler-utils).
"""
from decimal import Decimal, ROUND_HALF_UP
import asyncio, base64, csv, json, os, random, re, socket, subprocess, sys, tempfile, threading, time
from collections import defaultdict
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAPIDA = '--rapida' in sys.argv
MODOS = ['basico', 'avanzado', 'eventos']
NOMBRE = {'basico': 'Básico', 'avanzado': 'Economista', 'eventos': 'Imprevistos'}


# ---------------------------------------------------------------------------------------------
#  Números en español como los escribe el juego: «1.234 M€», «−12,5 M€», «450 mil €», «3,2 %»
# ---------------------------------------------------------------------------------------------
def num(t):
    """Primer número de un texto, con signo (− o -), puntos de miles y coma decimal."""
    if t is None:
        return None
    t = t.replace('−', '-').replace('\xa0', ' ')
    m = re.search(r'([+-]?)\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?', t)
    if not m:
        return None
    v = float(m.group(2).replace('.', '') + ('.' + m.group(3) if m.group(3) else ''))
    return -v if m.group(1) == '-' else v


def millones(t):
    """Texto de millones(…) → millones de euros (o None)."""
    if t is None:
        return None
    t = t.strip()
    v = num(t)
    if v is None:
        return None
    if 'mil €' in t and 'M€' not in t:
        return v / 1000
    if re.search(r'\d\s*€', t) and 'M€' not in t:
        return v / 1e6
    return v


def tol_millones(v):
    """Lo que puede variar una cifra de millones(…) por el redondeo con que se escribe."""
    a = abs(v)
    return 0.5 if a >= 100 else 0.05 if a >= 1 else 0.0005


def millones_js(m, signo=False):
    """Igual que Motor.millones: para comparar textos con lo que calcula el modelo."""
    a = abs(m)
    s = ('+' if m > 0 else '−' if m < 0 else '') if signo else ('−' if m < 0 else '')
    if a >= 100:
        return s + fmt(a, 0) + ' M€'
    if a >= 1:
        return s + fmt(a, 1) + ' M€'
    if a >= 0.001:
        return s + fmt(a * 1000, 0) + ' mil €'
    return s + '0 €'


def fmt(x, dec=0):
    """Igual que Motor.fmt (toFixed de JavaScript: el empate se redondea hacia arriba, no al par como en Python)."""
    neg = x < 0 and abs(x) >= 0.5 * 10 ** (-dec)
    s = str(Decimal(abs(x)).quantize(Decimal(1).scaleb(-dec), rounding=ROUND_HALF_UP))
    e, _, f = s.partition('.')
    e = re.sub(r'\B(?=(\d{3})+(?!\d))', '.', e)
    return ('−' if neg else '') + e + (',' + f if f else '')


# ---------------------------------------------------------------------------------------------
#  Resultado de la prueba: cuántas comprobaciones de cada tipo y qué ha fallado
# ---------------------------------------------------------------------------------------------
class Informe:
    def __init__(self):
        self.ok = defaultdict(int)
        self.mal = defaultdict(list)
        self.avisos = defaultdict(list)

    def check(self, nombre, cond, caso, detalle=''):
        if cond:
            self.ok[nombre] += 1
        else:
            self.mal[nombre].append(f'{caso}: {detalle}')
        return cond

    def aviso(self, nombre, caso, detalle):
        self.avisos[nombre].append(f'{caso}: {detalle}')

    def cerca(self, nombre, a, b, tol, caso, que=''):
        ok = a is not None and b is not None and abs(a - b) <= tol + 1e-9
        return self.check(nombre, ok, caso, f'{que} {a!r} ≠ {b!r} (margen {tol:g})')

    def texto(self, segundos, n_casos):
        lin = [f'Prueba automática de «Gobierno mi país» · {time.strftime("%d/%m/%Y %H:%M")} · '
               f'{"rápida" if RAPIDA else "completa"} · {n_casos} casos · {segundos:.0f} s', '']
        tot_ok = sum(self.ok.values()); tot_mal = sum(len(v) for v in self.mal.values())
        lin.append(f'RESULTADO: {"TODO CUADRA" if not tot_mal else f"{tot_mal} FALLOS"} ({tot_ok} comprobaciones bien)')
        lin.append('')
        for k in sorted(set(self.ok) | set(self.mal)):
            n_mal = len(self.mal.get(k, []))
            lin.append(f'{"OK   " if not n_mal else "FALLA"} {k}: {self.ok.get(k, 0)} bien' + (f', {n_mal} mal' if n_mal else ''))
        for k, v in sorted(self.mal.items()):
            lin.append(''); lin.append(f'— {k} ({len(v)}):')
            lin += ['   ' + x for x in v[:25]]
            if len(v) > 25:
                lin.append(f'   … y {len(v) - 25} más')
        for k, v in sorted(self.avisos.items()):
            lin.append(''); lin.append(f'Aviso · {k} ({len(v)}):')
            lin += ['   ' + x for x in v[:15]]
            if len(v) > 15:
                lin.append(f'   … y {len(v) - 15} más')
        return '\n'.join(lin)


# ---------------------------------------------------------------------------------------------
#  Datos de los CSV (para calcular aparte las cuentas de Básico)
# ---------------------------------------------------------------------------------------------
def leer_csv(nombre):
    with open(os.path.join(RAIZ, 'datos', '2024', nombre), encoding='utf-8') as f:
        return list(csv.DictReader(f))


def datos_csv():
    P = {r['id']: r for r in leer_csv('Partidas.csv')}
    for r in P.values():
        r['imp'] = float(r['importe'])
    hijos = defaultdict(list)
    for r in P.values():
        if r['id_padre']:
            hijos[r['id_padre']].append(r['id'])
    gen = {r['id']: r for r in leer_csv('General.csv')}
    pib = float(gen['G_PIB']['2024'])
    des = leer_csv('Desgloses.csv')
    tramos = {d['id']: (d['id_partida'], float(d['importe']), float(d['tipo_impositivo'] or 0)) for d in des if d['tipo'] == 'tramo'}
    return P, hijos, pib, tramos, des


# ---------------------------------------------------------------------------------------------
#  Lo que se lee de cada pantalla y del modelo (JavaScript dentro de la página)
# ---------------------------------------------------------------------------------------------
LEER = r"""() => {
  const P = window.__prueba, J = P.J(), D = P.D(), e = P.estado();
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const raw = el => el ? (el._v ?? null) : null, txt = el => el ? el.textContent.trim() : null;
  // La pantalla nueva es la última de #app (la anterior se queda un momento mientras se va)
  const root = $('#app').lastElementChild;
  const hud = k => $(`[data-hud="${k}"]`, root), k = s => $(`[data-k="${s}"]`, root);
  const r = location.hash.slice(1).split('/')[0];
  const out = { ruta: location.hash, r, texto: root.innerText,
    hud: { def: raw(hud('def')), defTxt: txt(hud('def')), defEt: txt(hud('def-et')), deu: raw(hud('deu')), deuTxt: txt(hud('deu')),
           apo: raw(hud('apo')), apoTxt: txt(hud('apo')), pib: txt(hud('pib')), emp: txt(hud('emp')), ipc: txt(hud('ipc')),
           defD: txt(hud('def-d')), deuD: txt(hud('deu-d')), apoD: txt(hud('apo-d')) } };
  if (r === 'resumen') Object.assign(out, { vi: raw(k('vi')), viTxt: txt(k('vi')), vg: raw(k('vg')), vgTxt: txt(k('vg')), vs: raw(k('vs')), vsTxt: txt(k('vs')),
    efeco: k('efeco') && !k('efeco').classList.contains('oculto') ? txt(k('efeco-t')) : null });
  if (r === 'panel') Object.assign(out, { vg: raw(k('vg')), vgTxt: txt(k('vg')),
    cards: $$('[data-fun]', root).map(c => ({ id: c.dataset.fun, imp: txt($('[data-k="imp"]', c)) })) });
  if (r === 'ficha') Object.assign(out, { imp: raw(k('imp')), impTxt: txt(k('imp')), pctg: txt(k('pctg')), pcts: txt(k('pcts')),
    efd: raw(k('efd')), efdTxt: txt(k('efd')), efa: raw(k('efa')), efaTxt: txt(k('efa')), elimD: txt(k('elim-d')), elimA: txt(k('elim-a')),
    subs: $$('[data-sub]', root).map(s => ({ id: s.dataset.sub, v: txt(s) })),
    tipos: $$('[data-tipo]', root).map(f => ({ id: f.dataset.tipo, v: txt($('[data-t="v"]', f)), dif: txt($('[data-t="dif"]', f)) })) });
  if (r === 'ingresos') Object.assign(out, { ti: raw(k('ti')), tiTxt: txt(k('ti')),
    rec: Object.fromEntries($$('[data-rec]', root).map(x => [x.dataset.rec, txt(x)])),
    recd: Object.fromEntries($$('[data-recd]', root).map(x => [x.dataset.recd, txt(x)])),
    tarjetas: $$('.tarjeta.imp', root).map(c => ({ rec: ($('[data-rec]', c) || {}).dataset?.rec, tipos: $$('[data-tipo]', c).map(f => ({ id: f.dataset.tipo, v: txt($('[data-t="v"]', f)), dif: txt($('[data-t="dif"]', f)) })) })),
    subs: $$('[data-sub]', root).map(s => ({ id: s.dataset.sub, v: txt(s) })) });
  if (r === 'pensiones') Object.assign(out, { pg: txt(k('pg')), cards: $$('[data-pens]', root).map(c => ({ id: c.dataset.pens, g: txt($('[data-p="g"]', c)) })) });
  if (r === 'resultados') Object.assign(out, {
    criterios: $$('.criterios > div', root).map(c => c.classList.contains('ok')), medallas: $$('.medalla.si', root).map(x => x.childNodes[1] ? x.childNodes[1].textContent.trim() : ''),
    comp: $$('.comp', root).map(c => ({ t: txt($('b', c)), antes: txt($('.par.antes .num', c)), ahora: txt($$('.par .num', c)[1]) })),
    grupos: $$('.grupo', root).map(g => ({ nombre: txt($('h4', g)), eur: txt($('.der', g).childNodes[0]), apoyo: txt($$('.der small', g)[1]) })),
    eco: $$('.datos3 .dato b', root).map(b => txt(b)), evento: txt($('.tarjeta .etiqueta + p', root) || null) });
  const ids = P.ids || [];
  const B = P.BASE();
  out.base = { def: B.c.def, deuda: B.deuda, apoyo: B.ap.total };
  out.m = { I: e.c.I, G: e.c.G, saldo: e.c.saldo, def: e.c.def, deuda: e.deuda, apoyo: e.ap.total, efEco: e.efEco ?? 0, pib: D.pib,
    d5: e.d5.map(x => x.pct), prin: e.ap.prin.map(g => ({ id: g.id, nombre: g.nombre, eur: g.eur, sat: g.sat, personas: g.personas })),
    capas: (e.ap.capas || []).map(g => ({ nombre: g.nombre, sat: g.sat })),
    eco: e.eco ? { dPIBpct: e.eco.dPIBpct, empleos: e.eco.empleos, ipc: e.eco.ipc, dPIB1: e.eco.dPIB1, ipcDem: e.eco.ipcDem, def1: e.eco.def1, saldo1: e.eco.saldo1,
                   anios: e.eco.anios.map(a => ({ def: a.def, empleos: a.empleos, dPIBpct: a.dPIBpct })) } : null,
    efReal: Object.fromEntries(Object.keys(D.P).map(id => [id, J.efReal(id)])),
    deltas: Object.fromEntries(D.tramos.map(t => [t.id, P.deltaDe(t.id)]).concat(Object.keys(J.tiposPartida).map(t => [t, P.deltaDe(t)]))),
    pct: { ...J.st.pct }, pts: { ...J.st.pts }, abs: { ...J.st.abs } };
  return out;
}"""

MALOS = re.compile(r'NaN|undefined|Infinity|\[object|\bnull\b|−0(?![,\d])|-0(?![,\d.])')


class Prueba:
    def __init__(self, pg, url, inf):
        self.pg, self.url, self.inf = pg, url, inf
        self.P, self.hijos, self.pib, self.tramos, self.des = datos_csv()
        self.casos = 0
        self.modo = None

    # ---------- preparar la página ----------
    async def cargar(self, modo, juego=None, evento=None, reto=None):
        ls = {'perfil': {'pj': {'sexo': 'mujer', 'edad': 18, 'piel': 'clara', 'estilo': 'urbano'}, 'nick': 'Prueba'},
              'tutorial': True, 'tutoModo': {'avanzado': True, 'eventos': True, 'retos': True}, 'ajustes': {'anim': False},
              'sonido': {'musica': 0, 'efectos': 0, 'voz': 0, 'mudo': True}, 'dificultad': modo,
              'juego': juego or {'pct': {}, 'pts': {}}, 'evento': evento, 'reto': reto}
        await self.pg.goto('about:blank')
        await self.pg.goto(self.url)
        await self.pg.evaluate("ls => { localStorage.clear(); for (const k in ls) localStorage.setItem('gmp.' + k, JSON.stringify(ls[k])); }", ls)
        await self.pg.goto('about:blank')
        await self.pg.goto(self.url + '#resumen')
        await self.pg.wait_for_function('window.__prueba && document.querySelector("[data-hud=def]")', timeout=20000)
        self.modo = modo

    async def poner(self, pct=None, pts=None):
        await self.pg.evaluate('([a, b]) => window.__prueba.poner(a, b)', [pct or {}, pts or {}])

    async def ver(self, ruta):
        r = await self.pg.evaluate('h => window.__prueba.ir(h)', ruta)
        d = await self.pg.evaluate(LEER)
        d['pedida'] = ruta
        return d

    def familia(self, pid):
        """La partida, sus madres y todas sus hijas."""
        out, x = {pid}, self.P[pid]['id_padre']
        while x:
            out.add(x); x = self.P[x]['id_padre']
        pend = [pid]
        while pend:
            for h in self.hijos.get(pend.pop(), []):
                out.add(h); pend.append(h)
        return out

    # ---------- comprobaciones de una pantalla ----------
    def textos(self, d, caso):
        malos = MALOS.findall(d['texto'])
        self.inf.check('Textos sin NaN, undefined ni «−0»', not malos, caso, f'{d["ruta"]}: {malos[:3]}')

    def rango(self, d, caso):
        m = d['m']
        vals = [m['I'], m['G'], m['saldo'], m['def'], m['deuda'], m['apoyo'], m['efEco']] + m['d5'] + [g['sat'] for g in m['prin']] + [g['eur'] for g in m['prin']]
        if m['eco']:
            vals += [m['eco']['dPIBpct'], m['eco']['empleos'], m['eco']['ipc']]
        fin = all(isinstance(v, (int, float)) and v == v and abs(v) < 1e12 for v in vals)
        self.inf.check('Cifras finitas (sin NaN ni infinitos)', fin, caso, str(vals)[:200])
        self.inf.check('Apoyo entre 0 y 100', 0 <= m['apoyo'] <= 100 and all(0 <= g['sat'] <= 100 for g in m['prin']), caso, f"{m['apoyo']}")

    def balanza_modelo(self, d, caso):
        m = d['m']
        self.inf.cerca('Balanza (modelo): ingresos − gastos + efecto en la economía = saldo', m['I'] - m['G'] + m['efEco'], m['saldo'], 1e-6, caso)
        pib = m['pib'] if not m['eco'] else (m['pib'] + m['eco']['dPIB1']) * (1 + m['eco']['ipcDem'] / 100)
        self.inf.cerca('Déficit (% del PIB) = −saldo ÷ PIB', m['def'], -m['saldo'] / pib * 100, 1e-9, caso)
        self.inf.cerca('Deuda en 5 años = último año de la proyección', m['deuda'], m['d5'][-1], 1e-9, caso)

    def hud(self, d, caso):
        h, m = d['hud'], d['m']
        self.inf.cerca('Barra de arriba = modelo (déficit)', h['def'], abs(m['def']), 1e-9, caso, d['ruta'])
        self.inf.check('Barra de arriba: «Déficit» o «Superávit» bien puesto', h['defEt'] == ('Superávit' if m['def'] < 0 else 'Déficit'), caso, f"{h['defEt']} con {m['def']}")
        self.inf.cerca('Barra de arriba = modelo (deuda)', h['deu'], m['deuda'], 1e-9, caso, d['ruta'])
        self.inf.cerca('Barra de arriba = modelo (apoyo)', h['apo'], m['apoyo'], 1e-9, caso, d['ruta'])
        self.inf.check('Barra de arriba: texto del déficit', h['defTxt'] == fmt(abs(m['def']), 1) + ' %', caso, f"{h['defTxt']} vs {m['def']}")
        self.inf.check('Barra de arriba: texto de la deuda', h['deuTxt'] == fmt(m['deuda'], 1) + ' %', caso, f"{h['deuTxt']} vs {m['deuda']}")
        self.inf.check('Barra de arriba: texto del apoyo', h['apoTxt'] == fmt(m['apoyo'], 0), caso, f"{h['apoTxt']} vs {m['apoyo']}")
        b = d['base']
        def flecha(v, dec):
            return '' if abs(v) < 10 ** (-dec) / 2 else ('▲' if v > 0 else '▼') + fmt(abs(v), dec)
        self.inf.check('Barra de arriba: flechas de cambio respecto al presupuesto real',
                       (h['defD'], h['deuD'], h['apoD']) == (flecha(m['def'] - b['def'], 1), flecha(m['deuda'] - b['deuda'], 1), flecha(m['apoyo'] - b['apoyo'], 0)),
                       caso, f"{(h['defD'], h['deuD'], h['apoD'])}")
        if m['eco'] and h['pib'] is not None:
            e = m['eco']
            self.inf.check('Fila de economía = modelo (PIB, empleo, IPC)',
                           h['pib'] == ('+' if e['dPIBpct'] >= 0 else '−') + fmt(abs(e['dPIBpct']), 2) + ' %' and
                           h['emp'] == ('+' if e['empleos'] >= 0 else '−') + fmt(abs(e['empleos']), 0) and
                           h['ipc'] == ('+' if e['ipc'] >= 0 else '−') + fmt(abs(e['ipc']), 1), caso, f"{h['pib']} {h['emp']} {h['ipc']}")

    def resumen(self, d, caso):
        m = d['m']
        self.inf.cerca('Resumen: «Lo que entra» = ingresos', d['vi'], m['I'], 1e-6, caso)
        self.inf.cerca('Resumen: «Lo que sale» = gastos', d['vg'], m['G'], 1e-6, caso)
        self.inf.cerca('Resumen: hueco = saldo', d['vs'], m['saldo'], 1e-6, caso)
        vi, vg, vs = millones(d['viTxt']), millones(d['vgTxt']), millones(d['vsTxt'])
        ef = millones(d['efeco'].split(' por ')[0].replace('Más', '+').replace('Menos', '-')) if d['efeco'] else 0
        self.inf.cerca('Resumen (lo que se lee): entra − sale + efecto = hueco', vi - vg + ef, vs,
                       tol_millones(vi) + tol_millones(vg) + (tol_millones(ef) if ef else 0) + tol_millones(vs), caso)
        if m['eco']:
            self.inf.check('Resumen: nota del efecto en la economía cuando lo hay', (d['efeco'] is not None) == (abs(m['efEco']) >= 0.5), caso, f"efEco {m['efEco']}")

    def panel(self, d, caso):
        m = d['m']
        self.inf.cerca('Gastos: total = gastos', d['vg'], m['G'], 1e-6, caso)
        vals = [millones(c['imp']) for c in d['cards']]
        tol = sum(tol_millones(v) for v in vals) + tol_millones(m['G'])
        self.inf.cerca('Gastos: las tarjetas suman el total', sum(vals), millones(d['vgTxt']), tol, caso)
        for c in d['cards']:
            self.inf.check('Gastos: cada tarjeta = modelo', c['imp'] == millones_js(m['efReal'][c['id']]), caso, f"{c['id']}: {c['imp']} vs {m['efReal'][c['id']]}")

    def ficha(self, d, caso, pid):
        m = d['m']
        v = m['efReal'][pid]
        self.inf.cerca('Ficha: importe = modelo', d['imp'], v, 1e-6, caso)
        hijos = self.hijos.get(pid, [])
        if hijos and d['subs']:
            sv = [millones(s['v']) for s in d['subs']]
            self.inf.cerca('Ficha: las subpartidas suman la partida', sum(sv), v, sum(tol_millones(x) for x in sv), caso, pid)
            for s in d['subs']:
                self.inf.check('Ficha: cada subpartida = modelo', s['v'] == millones_js(m['efReal'][s['id']]), caso, f"{s['id']}: {s['v']}")
        if d['efd'] is not None:
            self.inf.cerca('Ficha: «Déficit» del cuadro = barra de arriba', d['efd'], m['def'], 1e-9, caso)
            self.inf.cerca('Ficha: «Apoyo» del cuadro = barra de arriba', d['efa'], m['apoyo'], 1e-9, caso)
        for t in d['tipos']:
            dd = m['deltas'].get(t['id'], 0)
            esperado = millones_js(dd, True) if abs(dd) >= 0.05 else ''
            self.inf.check('Ficha e Ingresos: lo que recauda cada tramo = modelo', t['dif'] == esperado, caso, f"{t['id']}: {t['dif']!r} vs {esperado!r}")

    def ingresos(self, d, caso):
        m = d['m']
        self.inf.cerca('Ingresos: total = ingresos', d['ti'], m['I'], 1e-6, caso)
        for pid, t in d['rec'].items():
            self.inf.check('Ingresos: lo que recauda cada impuesto = modelo', t == millones_js(m['efReal'][pid]), caso, f'{pid}: {t}')
        for s in d['subs']:
            self.inf.check('Ingresos: cada «otro impuesto» = modelo', s['v'] == millones_js(m['efReal'][s['id']]), caso, f"{s['id']}: {s['v']}")
        for c in d['tarjetas']:
            pid = c['rec']
            if not pid or not c['tipos']:
                continue
            # Los tramos explican solo lo que cambia por sus puntos: si la partida, su madre o una hija tiene un % o una noticia, no
            fam = self.familia(pid)
            if any(k in fam for k in list(m['pct']) + list(m['abs'])):
                continue
            base = self.P[pid]['imp']
            total = m['efReal'][pid] - base
            suma = sum(m['deltas'].get(t['id'], 0) for t in c['tipos'])
            self.inf.cerca('Ingresos: los tramos suman el cambio del impuesto (modelo)', suma, total, 1e-6, caso, pid)
            leidos = [millones(t['dif']) or 0 for t in c['tipos']]
            recd = d['recd'].get(pid) or ''
            leido_total = millones(recd.strip('()')) if recd else 0
            tol = 0.05 * len(leidos) + sum(tol_millones(x) for x in leidos if x) + (tol_millones(leido_total) if leido_total else 0.05)
            self.inf.cerca('Ingresos (lo que se lee): los tramos suman el cambio del impuesto', sum(leidos), leido_total, tol, caso, pid)
        for t in [t for c in d['tarjetas'] for t in c['tipos']]:
            dd = m['deltas'].get(t['id'], 0)
            esperado = millones_js(dd, True) if abs(dd) >= 0.05 else ''
            self.inf.check('Ficha e Ingresos: lo que recauda cada tramo = modelo', t['dif'] == esperado, caso, f"{t['id']}: {t['dif']!r} vs {esperado!r}")

    def pensiones(self, d, caso, ids_pens):
        m = d['m']
        total = sum(m['efReal'][i] for i in ids_pens)
        self.inf.check('Pensiones: gasto total = modelo', d['pg'] == millones_js(total), caso, f"{d['pg']} vs {total}")
        for c in d['cards']:
            self.inf.check('Pensiones: cada tarjeta = modelo', c['g'] == millones_js(m['efReal'][c['id']]), caso, f"{c['id']}: {c['g']}")

    def resultados(self, d, caso, res=None):
        m = d['m']
        comp = {c['t']: c for c in d['comp']}
        g = lambda t: millones(comp[t]['ahora']) if t in comp else None
        sal = 'Déficit' if m['saldo'] < 0 else 'Superávit'
        self.inf.check('Resultados: filas de ingresos, gastos y saldo', all(t in comp for t in ['Ingresos', 'Gastos', sal]), caso, list(comp))
        if all(t in comp for t in ['Ingresos', 'Gastos', sal]):
            I, G, S = g('Ingresos'), g('Gastos'), g(sal)
            E = g('Efecto en la economía') if 'Efecto en la economía' in comp else 0
            self.inf.cerca('Resultados (lo que se lee): ingresos − gastos + efecto = saldo', I - G + E, S,
                           tol_millones(I) + tol_millones(G) + (tol_millones(E) if E else 0) + tol_millones(S), caso)
            self.inf.check('Resultados: ingresos = modelo', comp['Ingresos']['ahora'] == millones_js(m['I']), caso, comp['Ingresos']['ahora'])
            self.inf.check('Resultados: gastos = modelo', comp['Gastos']['ahora'] == millones_js(m['G']), caso, comp['Gastos']['ahora'])
            self.inf.check('Resultados: saldo = modelo', comp[sal]['ahora'] == millones_js(m['saldo'], True), caso, comp[sal]['ahora'])
            self.inf.check('Resultados: fila del efecto en la economía cuando lo hay', ('Efecto en la economía' in comp) == (m['eco'] is not None and abs(m['efEco']) >= 0.5), caso, f"{m['efEco']}")
        dk = next((t for t in comp if t.startswith('Déficit') and '%' in t), None)
        if dk:
            esp = ('superávit ' + fmt(-m['def'], 1) if m['def'] < 0 else fmt(m['def'], 1)) + ' %'
            self.inf.check('Resultados: déficit (% PIB) = barra de arriba', comp[dk]['ahora'] == esp, caso, f"{comp[dk]['ahora']} vs {esp}")
        if 'Deuda en 5 años' in comp:
            self.inf.check('Resultados: deuda = barra de arriba', comp['Deuda en 5 años']['ahora'] == fmt(m['deuda'], 1) + ' %', caso, f"{comp['Deuda en 5 años']['ahora']} vs {m['deuda']}")
        if 'Apoyo' in comp:
            self.inf.check('Resultados: apoyo = modelo', comp['Apoyo']['ahora'] == fmt(m['apoyo'], 1), caso, comp['Apoyo']['ahora'])
        prin = {p['nombre']: p for p in m['prin']}
        for gr in d['grupos']:
            p = prin.get(gr['nombre'])
            if not self.inf.check('Resultados: cada grupo existe en el modelo', p is not None, caso, gr['nombre']):
                continue
            esp = '±0 €' if abs(p['eur']) < 0.5 else ('+' if p['eur'] > 0 else '−') + fmt(abs(p['eur']), 0) + ' €'
            self.inf.check('Resultados: € por persona de cada grupo = modelo', gr['eur'] == esp, caso, f"{gr['nombre']}: {gr['eur']} vs {esp}")
            self.inf.check('Resultados: apoyo de cada grupo = modelo', gr['apoyo'] == 'apoyo ' + fmt(p['sat'], 0), caso, f"{gr['nombre']}: {gr['apoyo']}")
        b = d['base']
        hay = bool(m['pct'] or m['pts'])
        esp = [hay and m['def'] <= b['def'] + 1e-6, hay and m['def'] <= 3, hay and m['apoyo'] >= 50 - 1e-9]
        self.inf.check('Resultados: los tres objetivos (estrellas) = cifras', d['criterios'] == esp, caso, f"{d['criterios']} vs {esp}")
        tot = sum(p['personas'] for p in m['prin'])
        media = sum(p['sat'] * p['personas'] for p in m['prin']) / tot
        self.inf.check('Apoyo total ≤ media de los grupos (el castigo por déficit solo resta)', m['apoyo'] <= media + 1e-6, caso, f"{m['apoyo']} vs {media}")
        if m['eco']:
            e = m['eco']
            esp = [('+' if e['dPIBpct'] >= 0 else '−') + fmt(abs(e['dPIBpct']), 2) + ' %', ('+' if e['empleos'] >= 0 else '−') + fmt(abs(e['empleos']), 0),
                   ('+' if e['ipc'] >= 0 else '−') + fmt(abs(e['ipc']), 1)]
            self.inf.check('Resultados: efectos en la economía = barra de arriba', d['eco'][:3] == esp, caso, f"{d['eco'][:3]} vs {esp}")
        return comp

    # ---------- el PDF ----------
    async def pdf(self, caso, d_res):
        r = await self.pg.evaluate('() => window.__prueba.pdf()')
        with tempfile.NamedTemporaryFile(suffix='.pdf', delete=False) as f:
            f.write(base64.b64decode(r['b64'])); ruta = f.name
        txt = subprocess.run(['pdftotext', '-layout', ruta, '-'], capture_output=True, text=True).stdout
        os.unlink(ruta)
        x, m = r['datos'], d_res['m']
        malos = MALOS.findall(txt)
        self.inf.check('PDF: sin NaN, undefined ni «−0»', not malos, caso, str(malos[:3]))
        comp = {c['t']: c for c in d_res['comp']}
        # Tabla «Resultado»: cada fila con lo mismo que la pantalla (el PDF escribe «-» donde la pantalla «−»)
        pantalla = {'Ingresos': 'Ingresos', 'Gastos': 'Gastos', 'Apoyo ciudadano': 'Apoyo', 'Deuda dentro de 5 años (% del PIB)': 'Deuda en 5 años'}
        for fila in x['resumen']:
            n = fila['nombre']
            if n in pantalla and pantalla[n] in comp:
                self.inf.check('PDF = pantalla (tabla de resultados)', fila['ahora'].replace('-', '−') == comp[pantalla[n]]['ahora'], caso, f"{n}: {fila['ahora']} vs {comp[pantalla[n]]['ahora']}")
            if n.startswith('Efecto'):
                self.inf.check('PDF = pantalla (efecto en la economía)', fila['ahora'] == millones_js(m['efEco']).replace('−', '-') or fila['ahora'].replace('-', '−') == millones_js(m['efEco']), caso, f"{fila['ahora']} vs {m['efEco']}")
            if n.startswith('Saldo'):
                self.inf.check('PDF = pantalla (saldo)', millones(fila['ahora']) is not None and abs(millones(fila['ahora']) - m['saldo']) <= tol_millones(m['saldo']), caso, f"{fila['ahora']} vs {m['saldo']}")
            if n.startswith('Déficit'):
                esp = ('superávit ' + fmt(-m['def'], 1) if m['def'] < 0 else fmt(m['def'], 1)) + ' %'
                self.inf.check('PDF = pantalla (déficit)', fila['ahora'].replace('-', '−') == esp, caso, f"{fila['ahora']} vs {esp}")
            plano = re.sub(r'\s+', ' ', txt.replace('\u2212', '-'))
            self.inf.check('PDF: cada fila sale impresa', fila['ahora'].replace('\u2212', '-') in plano, caso, f"{n}: {fila['ahora']}")
        # Ingresos − gastos + efecto = saldo, leído del PDF
        filas = {f['nombre'].split(' (')[0]: millones(f['ahora']) for f in x['resumen']}
        if 'Ingresos' in filas and 'Gastos' in filas and 'Saldo' in filas:
            E = next((v for k, v in filas.items() if k.startswith('Efecto')), 0) or 0
            self.inf.cerca('PDF: ingresos − gastos + efecto = saldo', filas['Ingresos'] - filas['Gastos'] + E, filas['Saldo'],
                           tol_millones(filas['Ingresos']) + tol_millones(filas['Gastos']) + (tol_millones(E) if E else 0) + tol_millones(filas['Saldo']), caso)
        self.inf.check('PDF = pantalla (medallas)', sorted(x.get('medallas', [])) == sorted(d_res.get('medallas', [])), caso, f"{x.get('medallas')} vs {d_res.get('medallas')}")
        # Grupos
        prin = {p['nombre']: p for p in m['prin']}
        for g in x['grupos']:
            p = prin.get(g['nombre'])
            if p:
                esp = '0 €' if abs(p['eur']) < 0.5 else ('+' if p['eur'] > 0 else '−') + fmt(abs(p['eur']), 0) + ' €'
                self.inf.check('PDF = pantalla (€ y apoyo de cada grupo)', g['eur'] == esp and g['apoyo'] == fmt(p['sat'], 0), caso, f"{g['nombre']}: {g['eur']} {g['apoyo']} vs {esp} {fmt(p['sat'], 0)}")
        # Cambios en partidas e impuestos
        for c in x['cambios']:
            pid = next((k for k, v in self.P.items() if v['nombre'] == c['nombre']), None)
            if pid:
                self.inf.check('PDF: cada partida cambiada = modelo', c['ahora'] == millones_js(m['efReal'][pid]) and c['dif'] == millones_js(m['efReal'][pid] - self.P[pid]['imp'], True), caso, f"{pid}: {c['ahora']} {c['dif']}")
        for t in x['impuestos']:
            self.inf.check('PDF: cada impuesto cambiado sale con su recaudación', t['dif'] in txt.replace('-', '−') or t['dif'].replace('−', '-') in txt, caso, f"{t['nombre']}: {t['dif']}")
        if m['eco'] and x.get('eco'):
            e = m['eco']
            self.inf.check('PDF = pantalla (PIB, empleo y precios)', x['eco']['pib'].replace('-', '−') == ('+' if e['dPIBpct'] >= 0 else '−') + fmt(abs(e['dPIBpct']), 2) + ' %'
                           and x['eco']['empleos'].replace('-', '−') == ('+' if e['empleos'] >= 0 else '−') + fmt(abs(e['empleos']), 0), caso, f"{x['eco']}")
        # Anexo del profesor
        a = x.get('anexo') or {}
        cod = a.get('codigo', '')
        self.inf.check('PDF: el código de la partida lleva el modo', f';m={self.modo};' in cod + ';', caso, cod)
        for k, v in m['pct'].items():
            self.inf.check('PDF: el código de la partida lleva cada cambio', f'{k}:{float(v):g}' in cod or f'{k}:{v}' in cod, caso, f'{k} {v} en {cod}')
        if m['eco'] and m['eco']['anios']:
            an = m['eco']['anios']
            self.inf.cerca('Anexo: la deuda del último año = deuda en 5 años', m['d5'][-1], m['deuda'], 1e-9, caso)
            # El año 1 de la proyección ya lleva el crecimiento previsto: su empleo no debería cambiar por eso
            self.inf.cerca('Anexo: empleos del año 1 = empleos del «primer año»', an[0]['empleos'], m['eco']['empleos'], 0.5, caso)
            self.inf.cerca('Anexo: PIB del año 1 = PIB del «primer año»', an[0]['dPIBpct'], m['eco']['dPIBpct'], 0.02 + abs(m['eco']['dPIBpct']) * 0.001, caso)
        return txt


# ---------------------------------------------------------------------------------------------
#  Casos
# ---------------------------------------------------------------------------------------------
def factor_padres(P, pid, pct):
    f, x = 1.0, P[pid]['id_padre']
    while x:
        f *= 1 + pct.get(x, 0) / 100
        x = P[x]['id_padre']
    return f


def cuentas_basico(P, hijos, tramos, tipos, pct, pts):
    """Las cuentas de Básico calculadas aparte (sin el juego): partidas con su % y tipos con sus puntos."""
    def ef(i):
        if hijos.get(i):
            v = sum(ef(c) for c in hijos[i]) * (1 + pct.get(i, 0) / 100)
        else:
            v = P[i]['imp'] * (1 + pct.get(i, 0) / 100)
            for tid, (pid, base, tipo) in tramos.items():
                if pid == i:
                    v += base * pts.get(tid, 0) / 100
            if i in tipos and pts.get(i):
                v += P[i]['imp'] / tipos[i] * 100 * pts[i] / 100
        return v
    return ef('INGRESO'), ef('GASTO')


def datos_fijos(inf):
    """Comprobaciones de los datos (sin abrir el juego)."""
    P, hijos, pib, tramos, des = datos_csv()
    for pid, hs in hijos.items():
        s = sum(P[h]['imp'] for h in hs)
        inf.cerca('Datos: cada partida = suma de sus subpartidas', s, P[pid]['imp'], 0.5, pid)
    for r in P.values():
        inf.check('Datos: cada partida cuelga de una que existe', not r['id_padre'] or r['id_padre'] in P, r['id'], r['id_padre'])
        calculada = r['fuente'].startswith('Diferencia calculada') or 'suma calculada' in r['fuente']   # «Otros» (lo que queda al restar) o sumas de varias fuentes: sin enlace único
        inf.check('Datos: cada partida tiene fuente y enlace', bool(r['fuente'].strip()) and (calculada or r['enlace'].startswith('http')), r['id'], '')
        inf.check('Datos: cada partida explica qué es', bool(r['que_es'].strip()), r['id'], '')
    gen = {r['id']: r for r in leer_csv('General.csv')}
    inf.cerca('Datos: gasto − ingresos = déficit del Banco de España', P['INGRESO']['imp'] - P['GASTO']['imp'], float(gen['G_SALDO']['2024']), 0.5, 'General.csv')
    inf.cerca('Datos: gasto total = el de la IGAE', P['GASTO']['imp'], float(gen['G_GASTO']['2024']), 0.5, 'General.csv')
    for d in des:
        inf.check('Datos: cada desglose es de una partida que existe', d['id_partida'] in P, d['id'], d['id_partida'])
    G = leer_csv('Grupos.csv')
    prin = sum(float(g['personas']) for g in G if g['tipo'] == 'principal')
    tot = next(float(g['personas']) for g in G if g['tipo'] == 'total')
    inf.cerca('Datos: los grupos suman toda la población de 16 años o más', prin, tot, 1, 'Grupos.csv')
    edades = sum(float(g['personas']) for g in G if g['id'] in ('jovenes', 'adultos', 'mayores'))
    inf.cerca('Datos: jóvenes + adultos + mayores = toda la población de 16 años o más', edades, tot, tot * 1e-5, 'Grupos.csv')
    for e in leer_csv('Eventos.csv'):
        for g in ('leve', 'medio', 'fuerte'):
            v = e[f'impacto_{g}_pct_pib']
            inf.check('Datos: el impacto de cada noticia es un número', v == '' or num(v) is not None, e['id'], v)
        for k in (1, 2, 3):
            if e[f'opcion_{k}']:
                inf.check('Datos: cada respuesta de una noticia tiene su efecto', bool(e[f'efecto_{k}'].strip()), e['id'], f'opción {k}')
    for r in leer_csv('Parametros.csv'):
        inf.check('Datos: cada parámetro es un número', num(r['valor']) is not None, r['id'], r['valor'])


async def principal():
    from playwright.async_api import async_playwright
    inf = Informe()
    httpd, url = servidor()
    url += '?prueba'
    t0 = time.time()
    datos_fijos(inf)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': 390, 'height': 844})
            pg = await ctx.new_page()
            errores = []
            pg.on('pageerror', lambda e: errores.append(str(e)))
            pg.on('console', lambda m: m.type == 'error' and errores.append(m.text))
            pr = Prueba(pg, url, inf)
            await pr.cargar('basico')
            info = await pg.evaluate("""() => { const P = window.__prueba, J = P.J(), D = P.D();
              return { ids: Object.keys(D.P).filter(i => i !== 'GASTO' && i !== 'INGRESO'), bloq: Object.keys(D.P).filter(i => P.bloqueada(i)),
                       tramos: D.tramos.map(t => t.id), tipos: J.tiposPartida, conTipos: Object.keys(D.P).filter(i => J.esIngreso(i) && (J.tramosDe(i).length || J.tiposPartida[i] != null)),
                       pens: P.idsPens(), eventos: D.eventos.map(e => ({ id: e.id, ops: [1, 2, 3].filter(k => e['opcion_' + k]), grav: ['leve', 'medio', 'fuerte'].filter(g => e['impacto_' + g + '_pct_pib'] !== '').map(g => [g, e['impacto_' + g + '_pct_pib']]) })),
                       pib: D.pib, retos: [] }; }""")
            ids, bloq, tramos_ids, tipos, con_tipos = info['ids'], set(info['bloq']), info['tramos'], info['tipos'], set(info['conTipos'])
            P, hijos, tramos = pr.P, pr.hijos, pr.tramos
            rnd = random.Random(2026)

            async def caso_completo(modo, nombre, pct, pts, rutas, pdf=False, fid=None):
                pr.casos += 1
                await pr.poner(pct, pts)
                caso = f'[{NOMBRE[modo]}] {nombre}'
                hud0 = None
                d_res = None
                for ruta in rutas:
                    d = await pr.ver(ruta)
                    pr.textos(d, caso)
                    if d['hud']['defTxt'] is not None:      # Resultados no lleva la barra de arriba
                        pr.hud(d, caso)
                    if hud0 is None:
                        hud0 = d['hud'] if d['hud']['defTxt'] is not None else None
                        pr.rango(d, caso); pr.balanza_modelo(d, caso)
                    elif d['hud']['defTxt'] is not None:
                        inf.check('La barra de arriba dice lo mismo en todas las pantallas',
                                  (d['hud']['defTxt'], d['hud']['deuTxt'], d['hud']['apoTxt'], d['hud']['pib']) == (hud0['defTxt'], hud0['deuTxt'], hud0['apoTxt'], hud0['pib']), caso, ruta)
                    r = d['r']
                    if r == 'resumen': pr.resumen(d, caso)
                    elif r == 'panel': pr.panel(d, caso)
                    elif r == 'ficha': pr.ficha(d, caso, fid or ruta.split('/')[1])
                    elif r == 'ingresos': pr.ingresos(d, caso)
                    elif r == 'pensiones': pr.pensiones(d, caso, info['pens'])
                    elif r == 'resultados': pr.resultados(d, caso); d_res = d
                if pdf and d_res:
                    await pr.pdf(caso, d_res)
                return d_res

            pr_def0, I_base = {}, {}
            for modo in MODOS:
                await pr.cargar(modo)
                print(f'· {NOMBRE[modo]}…', flush=True)
                # 1) Sin cambios: el presupuesto real (674.194 − 725.001 = −50.807 M€)
                d = await caso_completo(modo, 'sin cambios', {}, {}, ['#resumen', '#panel', '#ingresos', '#pensiones', '#ficha/F07', '#resultados'], pdf=True)
                m = d['m']
                pr_def0[modo], I_base[modo] = m['def'], m['I']
                I0, G0 = cuentas_basico(P, hijos, tramos, tipos, {}, {})
                inf.cerca('Sin cambios: ingresos, gastos y saldo del presupuesto real', m['I'] - m['G'], I0 - G0, 1e-6, f'[{NOMBRE[modo]}] sin cambios')
                inf.cerca('Sin cambios: el saldo es el del Banco de España (−50.807 M€)', m['saldo'], -50807, 0.5, f'[{NOMBRE[modo]}] sin cambios')
                inf.check('Sin cambios: nadie gana ni pierde', all(abs(g['eur']) < 0.5 for g in m['prin']), f'[{NOMBRE[modo]}] sin cambios', str([g['eur'] for g in m['prin']]))
                inf.check('Sin cambios: efecto en la economía cero', abs(m['efEco']) < 1e-6 and (not m['eco'] or abs(m['eco']['dPIBpct']) < 1e-9), f'[{NOMBRE[modo]}] sin cambios', str(m['efEco']))

                # 2) Cada partida que se puede cambiar con el deslizador: +10 % (y en Básico, cuentas exactas)
                lista = [i for i in ids if i not in bloq and i not in con_tipos]
                if RAPIDA:
                    lista = rnd.sample(lista, 12)
                for n, pid in enumerate(lista):
                    pct = {pid: 10}
                    ing = P[pid]['id'].startswith('I')
                    rutas = [f'#ficha/{pid}', '#resumen', '#ingresos' if ing else '#panel', '#resultados']
                    if pid.startswith('F10'):
                        rutas.append('#pensiones')
                    d = await caso_completo(modo, f'{pid} +10 %', pct, {}, rutas, fid=pid)
                    m = d['m']
                    # El importe nuevo es el real × 1,10 (también si es una partida madre: sus hijas suman lo mismo)
                    if modo != 'basico' and pid in ('I03.PATR', 'I02.ESP'):
                        # En Economista una parte se escapa (patrimonio) o se consume menos (especiales): sube, pero menos del 10 %
                        inf.check('Ficha: +10 % en patrimonio o especiales recauda algo menos del 10 % (se escapa)', P[pid]['imp'] < m['efReal'][pid] < P[pid]['imp'] * 1.1, f'[{NOMBRE[modo]}] {pid}', f"{m['efReal'][pid]}")
                    else:
                        inf.cerca('Ficha: +10 % da el importe real × 1,10', m['efReal'][pid], P[pid]['imp'] * 1.1, 1e-6, f'[{NOMBRE[modo]}] {pid}')
                    if modo == 'basico':
                        I, G = cuentas_basico(P, hijos, tramos, tipos, pct, {})
                        inf.cerca('Básico: ingresos exactos (calculados aparte)', m['I'], I, 1e-6, f'{pid} +10 %')
                        inf.cerca('Básico: gastos exactos (calculados aparte)', m['G'], G, 1e-6, f'{pid} +10 %')
                        inf.cerca('Básico: déficit exacto (calculado aparte)', m['def'], -(I - G) / pr.pib * 100, 1e-9, f'{pid} +10 %')
                    else:
                        # Más gasto anima la economía y sube el déficit; más impuestos la frenan y lo bajan
                        e = m['eco']
                        if not ing:
                            inf.check('Economía: más gasto no baja el PIB', e['dPIBpct'] >= -1e-9, f'[{NOMBRE[modo]}] {pid} +10 %', f"{e['dPIBpct']}")
                            inf.check('Economía: más gasto sube el déficit', m['def'] >= pr_def0[modo] - 1e-9, f'[{NOMBRE[modo]}] {pid} +10 %', f"{m['def']}")
                        else:
                            inf.check('Economía: más impuestos no suben el PIB', e['dPIBpct'] <= 1e-9 or pid.startswith('I05'), f'[{NOMBRE[modo]}] {pid} +10 %', f"{e['dPIBpct']}")
                            inf.check('Economía: más impuestos bajan el déficit', m['def'] <= pr_def0[modo] + 1e-9, f'[{NOMBRE[modo]}] {pid} +10 %', f"{m['def']}")
                    # «Si la eliminaras»: lo que dice la ficha = lo que pasa al eliminarla de verdad
                    f0 = await pr.ver(f'#ficha/{pid}')
                    if f0.get('elimD'):
                        await pr.poner({pid: -100}, {})
                        f1 = await pr.ver(f'#ficha/{pid}')
                        m1 = f1['m']
                        esp = ('Superávit ' + fmt(-m1['def'], 1) if m1['def'] < 0 else fmt(m1['def'], 1)) + ' %'
                        inf.check('«Si la eliminaras» = lo que pasa al eliminarla', f0['elimD'] == esp and f0['elimA'] == fmt(m1['apoyo'], 1), f'[{NOMBRE[modo]}] {pid}', f"dice {f0['elimD']} / {f0['elimA']}, pasa {esp} / {fmt(m1['apoyo'], 1)}")
                    if n % 25 == 24:
                        print(f'   {n + 1}/{len(lista)} partidas', flush=True)

                # 3) Cada tramo y cada tipo: +1 y −1 punto, y +5 en los más altos
                tlist = tramos_ids + list(tipos)
                for tid in (rnd.sample(tlist, 4) if RAPIDA else tlist):
                    for v in ([1, -1, 5] if not RAPIDA else [1]):
                        pts = {tid: v}
                        pid = tramos[tid][0] if tid in tramos else tid
                        d = await caso_completo(modo, f'{tid} {v:+} puntos', {}, pts, ['#ingresos', f'#ficha/{pid}', '#resumen', '#resultados'], fid=pid)
                        m = d['m']
                        if modo == 'basico':
                            I, G = cuentas_basico(P, hijos, tramos, tipos, {}, pts)
                            inf.cerca('Básico: ingresos exactos (calculados aparte)', m['I'], I, 1e-6, f'{tid} {v:+}')
                        else:
                            inf.check('Economía: subir un tipo no sube el PIB', (v < 0) or m['eco']['dPIBpct'] <= 1e-9, f'[{NOMBRE[modo]}] {tid} {v:+}', f"{m['eco']['dPIBpct']}")
                            inf.check('Economía: subir un tipo recauda más (sin pasarse de la curva de Laffer)', (v < 0) or m['I'] >= I_base[modo] - 1e-6, f'[{NOMBRE[modo]}] {tid} {v:+}', f"{m['I'] - I_base[modo]:.1f}")

                # 4) Pensiones: todas a la vez y una sola
                for nombre, pct in [('todas las pensiones +2,8 %', {i: 2.8 for i in info['pens']}), ('jubilación −5 %', {'F10.2.JUB': -5})]:
                    await caso_completo(modo, nombre, pct, {}, ['#pensiones', '#panel', '#resumen', '#resultados'], pdf=True)

                # 5) Combinaciones al azar (varias partidas e impuestos a la vez), con su PDF
                n_mix = 4 if RAPIDA else 25
                for k in range(n_mix):
                    ps = rnd.sample(lista if not RAPIDA else [i for i in ids if i not in bloq and i not in con_tipos], rnd.randint(2, 8))
                    pct = {i: rnd.choice([-50, -20, -10, -5, 5, 10, 20, 50]) for i in ps}
                    pts = {t: rnd.choice([-3, -1, 1, 2, 4]) for t in rnd.sample(tlist, rnd.randint(0, 4))}
                    await caso_completo(modo, f'combinación {k + 1}: {json.dumps(pct)} {json.dumps(pts)}', pct, pts,
                                        ['#resumen', '#panel', '#ingresos', '#pensiones', '#resultados'], pdf=True)

                # 6) Cambios grandes (todo −100 % o +100 %, tipos al máximo): nada se rompe
                for nombre, pct, pts in [('todo el gasto −50 %', {'GASTO': -50}, {}), ('todo el gasto +100 %', {'GASTO': 100}, {}),
                                         ('todos los ingresos +50 %', {'INGRESO': 50}, {}), ('IRPF y sociedades al máximo', {}, {t: 15 for t in tlist if t.startswith('I01')}),
                                         ('tipos a cero', {}, {t: -100 for t in tlist})]:
                    await caso_completo(modo, nombre, pct, pts, ['#resumen', '#ingresos', '#resultados'], pdf=True)


            # 7) Imprevistos: cada noticia, cada respuesta y cada gravedad
            await pr.cargar('eventos')
            print('· Noticias de Imprevistos…', flush=True)
            for ev in info['eventos']:
                gravs = ev['grav'][:1] if RAPIDA else ev['grav']
                for op in ev['ops']:
                    for gi, (g, pc) in enumerate(gravs):
                        pct_pib = float(str(pc).replace(',', '.'))
                        evento = {'id': ev['id'], 'grav': g, 'pct': pct_pib, 'impacto': pct_pib / 100 * info['pib'], 'opcion': op}
                        await pg.evaluate('ev => window.__prueba.ponerEvento(ev)', evento)
                        await caso_completo('eventos', f"{ev['id']} respuesta {op}, gravedad {g}", {'F07': 3}, {},
                                            ['#resumen', '#panel', '#ingresos', '#resultados'], pdf=(gi == 0))
                        dr = await pr.ver('#resultados')
                        inf.check('Imprevistos: Resultados enseña la noticia', 'Evento del año' in dr['texto'], f"{ev['id']} {op} {g}", '')
            await pg.evaluate('() => window.__prueba.ponerEvento(null)')

            # 8) Retos: cada reto al empezar (con sus cambios) y con un cambio más, en Básico y en Economista
            print('· Retos…', flush=True)
            await pr.cargar('basico')
            retos = await pg.evaluate('() => window.__prueba.retos()')
            for r in (retos[:3] if RAPIDA else retos):
                for modo in (['avanzado'] if r['avanzado'] else ['basico', 'avanzado']):
                    pct = {c['id']: c['v'] for c in r['cambios'] if not c['pts']}
                    pts = {c['id']: c['v'] for c in r['cambios'] if c['pts']}
                    reto = {'id': r['id'], 'vistas': [], 'acierto': None, 'libre': {'pct': {}, 'pts': {}}, 'receta': None}
                    await pr.cargar(modo, {'pct': pct, 'pts': pts}, reto=reto)
                    inf.check('Retos: el reto se carga', await pg.evaluate('() => window.__prueba.reto()') == r['id'], r['id'], '')
                    for extra in ({}, {'F07': 5}):
                        await caso_completo(modo, f"reto {r['orden']} {r['nombre']}" + (' + Sanidad +5 %' if extra else ''), {**pct, **extra}, pts,
                                            ['#resumen', '#panel', '#ingresos', '#resultados'], pdf=not extra)

            # 9) Cambiar de modo en mitad de la partida da lo mismo que empezar en ese modo
            print('· Cambio de modo en marcha…', flush=True)
            muestra = [({'F07': 10, 'F09': -5}, {'I01.T6': 2}), ({'F10.2.JUB': 3}, {'I02.T21': 1}), ({'F02': 50}, {})]
            for pct, pts in muestra:
                for desde in MODOS:
                    for hacia in MODOS:
                        if desde == hacia:
                            continue
                        await pr.cargar(desde, {'pct': pct, 'pts': pts})
                        await pg.evaluate('m => window.__prueba.modo(m)', hacia)
                        a = (await pr.ver('#resultados'))['m']
                        await pr.cargar(hacia, {'pct': pct, 'pts': pts})
                        b_ = (await pr.ver('#resultados'))['m']
                        same = all(abs(a[k] - b_[k]) < 1e-6 for k in ['I', 'G', 'saldo', 'def', 'deuda', 'apoyo', 'efEco'])
                        inf.check('Cambiar de modo en marcha = empezar en ese modo', same, f'{NOMBRE[desde]} → {NOMBRE[hacia]} {pct} {pts}',
                                  str({k: (round(a[k], 3), round(b_[k], 3)) for k in ['def', 'deuda', 'apoyo']}))

            # 10) Cazabulos: cada mito con sus cifras
            print('· Cazabulos…', flush=True)
            await pr.cargar('basico')
            mitos = leer_csv('Mitos.csv')
            for mi in mitos:
                await pr.ver('#mitos')
                await pg.evaluate('h => window.__prueba.ir(h)', '#mito/' + mi['id'])
                txt_m = await pg.evaluate("() => document.querySelector('#app').lastElementChild.innerText")
                caso = f"mito {mi['id']} {mi['tema']}"
                inf.check('Cazabulos: textos sin NaN, undefined ni «−0»', not MALOS.findall(txt_m), caso, str(MALOS.findall(txt_m)[:3]))
                ids_m = [x.strip() for x in mi['partidas_relacionadas'].split(';') if x.strip() in P]
                for i in ids_m:
                    inf.check('Cazabulos: cada partida relacionada con su importe real', millones_js(P[i]['imp']) in txt_m, caso, f"{i} {millones_js(P[i]['imp'])}")
                if mi['cifra_millones']:
                    cifra = float(mi['cifra_millones'].replace(',', '.'))
                    inf.check('Cazabulos: la cifra del mito', millones_js(cifra) in txt_m, caso, millones_js(cifra))
                    G0 = P['GASTO']['imp']
                    m1000 = cifra / G0 * 1000
                    esp = (fmt(m1000, 2 if m1000 < 10 else 0) + ' €') if m1000 >= 1 else (fmt(round(m1000 * 100), 0) + (' céntimo' if round(m1000 * 100) == 1 else ' céntimos')) if m1000 * 100 >= 1 else 'menos de 1 céntimo'
                    inf.check('Cazabulos: «de cada 1.000 €» bien calculado', esp in txt_m, caso, esp)
                    if ids_m and all(i.startswith('F') or i == 'INT' for i in ids_m):
                        dfin = (50807 + 0 - cifra) / pr.pib * 100
                        inf.check('Cazabulos: «si se eliminara» = déficit sin esa cifra', fmt(dfin, 1) + ' %' in txt_m, caso, fmt(dfin, 1))
                    suma = sum(P[i]['imp'] for i in ids_m)
                    if ids_m and abs(suma - cifra) > 0.5:
                        inf.aviso('Cazabulos: la cifra no es la suma de las partidas relacionadas (puede ser a propósito)', caso, f'cifra {cifra} · partidas {suma:.1f}')

            # 11) Con toques de verdad, como un alumno: cambiar, aplicar, deshacer, salir sin aplicar y volver al presupuesto real
            print('· Con toques, como un alumno…', flush=True)
            for modo in (['basico'] if RAPIDA else MODOS):
                await toques(pr, modo, inf)

            if errores:
                for e in errores[:20]:
                    inf.check('Sin errores en la consola del navegador', False, 'página', e)
            else:
                inf.check('Sin errores en la consola del navegador', True, 'página')
            await b.close()
    finally:
        httpd.shutdown()
    txt = inf.texto(time.time() - t0, pr.casos)
    print(); print(txt)
    with open(os.path.join(RAIZ, 'herramientas', 'prueba_cuadra.txt'), 'w', encoding='utf-8') as f:
        f.write(txt + '\n')
    return 1 if inf.mal else 0


async def toques(pr, modo, inf):
    """El mismo recorrido que haría un alumno, con clics en los botones (sin tocar el estado por dentro)."""
    pg = pr.pg
    await pr.cargar(modo)
    caso = f'[{NOMBRE[modo]}] toques'
    base = (await pr.ver('#resumen'))['hud']
    hash_ = lambda: pg.evaluate('location.hash')
    async def ir(h):            # como un enlace: cambia la dirección y espera a que se pinte la pantalla
        await pg.evaluate('h => { location.hash = h; }', h)
        await pg.wait_for_function('h => location.hash === h && document.querySelector("#app").lastElementChild.className.includes(h.slice(1).split("/")[0])', arg=h)
        await pg.wait_for_timeout(250)
    async def leer():
        return await pg.evaluate(LEER)
    async def noticia():        # en Imprevistos, tras tres cambios llega la noticia: se responde la primera opción y se cierra
        await pg.wait_for_timeout(1300)
        if await pg.locator('.hoja [data-opev]').count():
            inf.check('Toques: en Imprevistos llega la noticia tras tres cambios', modo == 'eventos', caso, '')
            await pg.click('.hoja [data-opev="1"]'); await pg.wait_for_timeout(600)
            await pg.evaluate("() => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))")
            await pg.wait_for_timeout(300)
            if await pg.locator('.hoja').count():
                await pg.evaluate("() => document.querySelectorAll('.velo,.hoja').forEach(x => x.remove())")
    async def comprobar(nombre):
        d = await leer()
        pr.textos(d, f'{caso}: {nombre}'); pr.balanza_modelo(d, f'{caso}: {nombre}')
        if d['hud']['defTxt'] is not None:
            pr.hud(d, f'{caso}: {nombre}')
        if d['r'] == 'resumen':
            pr.resumen(d, f'{caso}: {nombre}')
        return d
    # Sanidad +3 % con el botón y «Aplicar cambio»
    await ir('#ficha/F07')
    for _ in range(3):
        await pg.click('[data-paso="1"]')
    d = await comprobar('Sanidad +3 % sin aplicar')
    inf.check('Toques: el cambio pendiente ya se ve en la barra de arriba', d['hud']['defTxt'] != base['defTxt'] or d['hud']['apoTxt'] != base['apoTxt'], caso, '')
    inf.check('Toques: sale el botón «Aplicar cambio»', await pg.locator('#aplicar').count() == 1, caso, '')
    await pg.click('#aplicar'); await pg.wait_for_timeout(500)
    inf.check('Toques: al aplicar se va al Resumen', await hash_() == '#resumen', caso, await hash_())
    toast = await pg.locator('.toast').inner_text() if await pg.locator('.toast').count() else ''
    inf.check('Toques: el aviso dice qué se ha aplicado', 'Sanidad' in toast and '+3 %' in toast and 'Seguir cambiando' in toast, caso, toast)
    d = await comprobar('tras aplicar')
    inf.check('Toques: queda guardado Sanidad +3 %', d['m']['pct'] == {'F07': 3}, caso, str(d['m']['pct']))
    # «Seguir cambiando» vuelve a la ficha; el deslizador hasta +20 % y aplicar
    await pg.click('.toast-btn'); await pg.wait_for_timeout(400)
    inf.check('Toques: «Seguir cambiando» vuelve a la ficha', await hash_() == '#ficha/F07', caso, await hash_())
    await pg.evaluate("""() => { const r = document.querySelector('#app').lastElementChild.querySelector('[data-k=rango]');
      for (const v of [8, 14, 20]) { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); } r.dispatchEvent(new Event('change', { bubbles: true })); }""")
    await pg.click('#aplicar'); await pg.wait_for_timeout(400)
    d = await comprobar('deslizador a +20 %')
    inf.check('Toques: el deslizador deja Sanidad en +20 %', d['m']['pct'] == {'F07': 20}, caso, str(d['m']['pct']))
    # Deshacer quita el cambio entero (vuelve a +3 %), y otra vez al presupuesto real
    await pg.click('[data-acc="deshacer"]'); await pg.wait_for_timeout(200)
    d = await comprobar('deshacer una vez')
    inf.check('Toques: deshacer quita el último cambio entero', d['m']['pct'] == {'F07': 3}, caso, str(d['m']['pct']))
    await pg.click('[data-acc="deshacer"]'); await pg.wait_for_timeout(200)
    d = await comprobar('deshacer dos veces')
    inf.check('Toques: deshaciendo todo se vuelve al presupuesto real', d['m']['pct'] == {} and d['hud']['defTxt'] == base['defTxt'] and d['hud']['apoTxt'] == base['apoTxt'], caso, str(d['m']['pct']))
    # Ingresos: IVA general +1 punto y aplicar
    await ir('#ingresos')
    await pg.click('[data-tp="I02.T21"][data-d="1"]')
    await pg.click('#aplicar'); await pg.wait_for_timeout(400)
    d = await comprobar('IVA +1 punto')
    inf.check('Toques: IVA general +1 punto aplicado', d['m']['pts'] == {'I02.T21': 1}, caso, str(d['m']['pts']))
    # Pensiones: todas +1 % y aplicar
    await ir('#pensiones')
    await pg.click('[data-todas="1"]')
    await pg.click('#aplicar'); await pg.wait_for_timeout(400)
    await noticia()
    d = await comprobar('pensiones +1 % (y la noticia en Imprevistos)')
    if modo == 'eventos':
        ev = await pg.evaluate('() => window.__prueba.evento()')
        inf.check('Toques: en Imprevistos la noticia queda respondida', bool(ev and ev.get('opcion')), caso, str(ev))
        await ir('#resultados')
        d2 = await comprobar('Resultados con la noticia')
        pr.resultados(d2, f'{caso}: Resultados con la noticia')
        inf.check('Toques: Resultados enseña la noticia respondida', 'Evento del año' in d2['texto'], caso, '')
    inf.check('Toques: todas las pensiones +1 %', all(abs(d['m']['pct'].get(i, 0) - 1) < 1e-9 for i in ['F10.2.JUB', 'F10.3.VIUD']), caso, str(d['m']['pct']))
    # Salir sin aplicar: Descartar deja todo como estaba; Aplicar lo guarda y sigue a donde ibas
    antes = dict(d['m']['pct'])
    await ir('#ficha/F09')
    await pg.click('[data-paso="-1"]')
    await pg.click('[data-nav="resultados"]'); await pg.wait_for_timeout(400)
    inf.check('Toques: al salir sin aplicar pregunta', await pg.locator('.hoja h2').count() == 1 and 'sin aplicar' in await pg.locator('.hoja h2').inner_text(), caso, '')
    await pg.click('.hoja [data-c="no"]'); await pg.wait_for_timeout(500)
    d = await comprobar('salir y descartar')
    inf.check('Toques: «Descartar» deja todo como estaba y va a donde ibas', d['m']['pct'] == antes and await hash_() == '#resultados', caso, f"{d['m']['pct']} {await hash_()}")
    await ir('#ficha/F09')
    await pg.click('[data-paso="-1"]')
    await pg.click('[data-nav="ingresos"]'); await pg.wait_for_timeout(400)
    await pg.click('.hoja [data-c="si"]'); await pg.wait_for_timeout(500)
    d = await comprobar('salir y aplicar')
    inf.check('Toques: «Aplicar» lo guarda y va a donde ibas', d['m']['pct'].get('F09') == -1 and await hash_() == '#ingresos', caso, f"{d['m']['pct']} {await hash_()}")
    # Volver al presupuesto real (con confirmación)
    await pg.click('[data-acc="reiniciar"]'); await pg.wait_for_timeout(300)
    await pg.click('.hoja [data-c="si"]'); await pg.wait_for_timeout(400)
    d = await comprobar('volver al presupuesto real')
    inf.check('Toques: «Volver al presupuesto real» lo deja todo como al principio', d['m']['pct'] == {} and d['m']['pts'] == {} and d['hud']['defTxt'] == base['defTxt'], caso, str(d['m']['pct']))


def servidor():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); puerto = s.getsockname()[1]; s.close()
    class Callado(SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = ThreadingHTTPServer(('127.0.0.1', puerto), partial(Callado, directory=RAIZ))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f'http://127.0.0.1:{puerto}/index.html'


if __name__ == '__main__':
    sys.exit(asyncio.run(principal()))
