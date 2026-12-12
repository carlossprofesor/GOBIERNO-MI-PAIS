#!/usr/bin/env python3
# © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md)
"""Partidas simuladas de «Gobierno mi país», como las jugaría un alumno, solo con toques.

Uso:  python3 herramientas/prueba_partidas.py [--sin-capturas]

Juega varias partidas completas (portada, personaje, tutorial, cambios en gastos, impuestos y pensiones,
«Aplicar cambio», buscador, Resultados, PDF, copia de la partida, nueva partida y cargar la copia, Cazabulos,
noticias de Imprevistos, retos) en un móvil pequeño, un móvil normal, una tableta y un ordenador.
En cada pantalla y en cada hoja comprueba la interfaz (nada se sale por los lados, imágenes cargadas, botones con
nombre, nada tapado por la barra de abajo, textos sin NaN) y las cuentas (las mismas comprobaciones que
herramientas/prueba_cuadra.py). Guarda capturas en /tmp/partidas/ y el informe en herramientas/prueba_partidas.txt.
"""
import asyncio, json, os, re, subprocess, sys, tempfile, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from prueba_cuadra import Informe, Prueba, LEER, MALOS, servidor, millones, millones_js, fmt, RAIZ  # noqa: E402

CAPTURAS = '--sin-capturas' not in sys.argv
DIR = '/tmp/partidas'
UNICOS = {}   # cada fallo de interfaz distinto, con la primera pantalla donde sale
VISTAS = {'movil-pequeno': (360, 640), 'movil': (390, 844), 'tableta': (768, 1024), 'ordenador': (1366, 768)}

# Lo que se mira de la interfaz en cada pantalla (dentro de la página)
INTERFAZ = r"""() => {
  const W = innerWidth, H = innerHeight, out = { errores: [], avisos: [] };
  const visible = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity !== 0; };
  const nombre = el => (el.innerText || '').trim() || el.getAttribute('aria-label') || el.getAttribute('title') || '';
  const desc = el => (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : el.tagName) + ' «' + (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40) + '»';
  // 1) Nada se sale por los lados
  const sobra = document.documentElement.scrollWidth - W;
  if (sobra > 1) out.errores.push('la página se sale ' + sobra + ' px por la derecha');
  // 2) Imágenes que no cargan
  document.querySelectorAll('img').forEach(im => { if (im.loading !== 'lazy' && im.complete && im.naturalWidth === 0 && visible(im)) out.errores.push('imagen sin cargar: ' + im.getAttribute('src')); });
  // 3) Botones sin nombre o demasiado pequeños para el dedo
  document.querySelectorAll('button, a[href], [role=button]').forEach(b => {
    if (!visible(b)) return;
    if (!nombre(b)) out.errores.push('botón sin nombre: ' + b.outerHTML.slice(0, 80));
    const r = b.getBoundingClientRect();
    if ((r.height < 32 || r.width < 32) && !b.closest('#proto') && !b.closest('.miga')) out.avisos.push('botón pequeño (' + Math.round(r.width) + '×' + Math.round(r.height) + '): ' + desc(b));
  });
  // 4) Textos cortados (se salen de su caja sin «…»)
  document.querySelectorAll('h1,h2,h3,h4,p,b,small,span,button,label').forEach(el => {
    if (!visible(el) || !el.childNodes.length || el.closest('svg')) return;
    const s = getComputedStyle(el);
    if ((s.overflow === 'hidden' || s.overflowX === 'hidden') && s.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && (el.innerText || '').trim())
      out.errores.push('texto cortado: ' + desc(el) + ' (' + el.scrollWidth + ' > ' + el.clientWidth + ')');
  });
  // 4 bis) Contenido que se sale de su caja y pisa lo de al lado (texto sin partir dentro de una casilla, botón cortado)
  document.querySelectorAll('#app *, .hoja *, .toast *, .tuto *').forEach(el => {
    if (el.closest('svg') || !visible(el) || !el.clientWidth) return;
    const s = getComputedStyle(el);
    if (/(auto|scroll|hidden|clip)/.test(s.overflowX) || s.display === 'inline' || s.position === 'absolute') return;
    if (el.scrollWidth > el.clientWidth + 2 && (el.innerText || '').trim()) {
      // solo si lo que sobresale es texto del propio elemento (no una etiqueta o un dibujo colocados aposta)
      const r = el.getBoundingClientRect();
      const fuera = [...el.querySelectorAll('*')].concat([el]).some(h => { if (getComputedStyle(h).position === 'absolute' && h !== el) return false;
        return [...h.childNodes].some(n => { if (n.nodeType !== 3 || !n.textContent.trim()) return false; const rg = document.createRange(); rg.selectNodeContents(n); const q = rg.getBoundingClientRect(); return q.right > r.right + 2 || q.left < r.left - 2; }); });
      if (fuera) out.errores.push('texto que se sale de su caja: ' + desc(el) + ' (' + el.scrollWidth + ' > ' + el.clientWidth + ')');
    }
  });
  // 5) Textos que se salen de la pantalla por los lados
  document.querySelectorAll('#app h1,#app h2,#app h3,#app h4,#app p,#app b,#app small,#app button,.hoja h2,.hoja p,.hoja button,.toast').forEach(el => {
    if (!visible(el) || !(el.innerText || '').trim()) return;
    let p = el.parentElement, scroll = false;
    while (p) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX)) { scroll = true; break; } p = p.parentElement; }
    if (scroll) return;
    const r = el.getBoundingClientRect();
    if (r.right > W + 1 || r.left < -1) out.errores.push('texto fuera de la pantalla: ' + desc(el) + ` (${Math.round(r.left)}–${Math.round(r.right)} de ${W})`);
  });
  // 6) Textos raros
  const t = (document.querySelector('#app').innerText || '') + ' ' + [...document.querySelectorAll('.hoja,.toast,.tuto')].map(x => x.innerText).join(' ');
  const malos = t.match(/NaN|undefined|Infinity|\[object|\bnull\b/g);
  if (malos) out.errores.push('texto raro: ' + [...new Set(malos)].join(', '));
  // 7) Al final de la página, nada importante tapado por la barra de abajo o por «Aplicar cambio»
  const nav = document.querySelector('#nav:not(.oculto)');
  out.nav = nav ? nav.getBoundingClientRect().top : null;
  out.alto = document.documentElement.scrollHeight; out.ancho = W;
  return out;
}"""

# Con la página al final: el último texto o botón de la pantalla no puede quedar debajo de la barra de abajo
TAPADO = r"""() => {
  const nav = document.querySelector('#nav:not(.oculto)'); if (!nav) return null;
  const tapas = [nav.getBoundingClientRect().top]; const ap = document.querySelector('#aplicar'); if (ap) tapas.push(ap.getBoundingClientRect().top);
  const so = document.querySelector('.son-flota'); if (so && so.getBoundingClientRect().height) tapas.push(so.getBoundingClientRect().top);
  const tope = Math.min(...tapas);
  const els = [...document.querySelectorAll('#app > :last-child button, #app > :last-child p, #app > :last-child h3, #app > :last-child h4')].filter(e => { const r = e.getBoundingClientRect(); return r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
  if (!els.length) return null;
  const ult = els.reduce((a, e) => e.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? e : a);
  const r = ult.getBoundingClientRect();
  return r.bottom > tope + 1 ? `«${(ult.innerText || '').trim().slice(0, 40)}» acaba en ${Math.round(r.bottom)} y la barra empieza en ${Math.round(tope)}` : null;
}"""


class Partida:
    def __init__(self, pg, url, inf, vista, pr, ancho):
        self.pg, self.url, self.inf, self.vista, self.pr, self.ancho = pg, url, inf, vista, pr, ancho
        self.n = 0
        self.errores_consola = []
        pg.on('pageerror', lambda e: self.errores_consola.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and self.errores_consola.append(m.text))
        pg.on('response', lambda r: r.status >= 400 and self.errores_consola.append(f'{r.status} {r.url}'))

    async def esperar(self, ms=350):
        await self.pg.wait_for_timeout(ms)

    async def toque(self, sel, nombre=None, esperar=380):
        loc = self.pg.locator(sel).first
        await loc.scroll_into_view_if_needed(timeout=5000)
        await loc.click(timeout=8000)
        await self.esperar(esperar)

    async def ruta(self):
        return await self.pg.evaluate('location.hash')

    async def mirar(self, nombre):
        """Revisa la interfaz de lo que hay en pantalla y hace la captura."""
        self.n += 1
        caso = f'[{self.vista}] {nombre}'
        r = await self.pg.evaluate(INTERFAZ)
        if r.get('ancho') != self.ancho:
            r['errores'].append(f"el móvil hace zoom: la página mide {r.get('ancho')} px y la pantalla {self.ancho}")
        for e in r['errores']:
            self.inf.check('Interfaz: sin fallos', False, caso, e)
            UNICOS.setdefault(re.sub(r'\(\d+ > \d+\)|\(\d+–\d+ de \d+\)', '', e).strip(), caso)
        if not r['errores']:
            self.inf.check('Interfaz: sin fallos', True, caso)
        for a in r['avisos'][:5]:
            self.inf.aviso('Interfaz: botones pequeños para el dedo', caso, a)
        # Lo de abajo del todo no queda tapado por la barra
        if not await self.pg.locator('.hoja').count():
            await self.pg.evaluate('() => window.scrollTo(0, document.documentElement.scrollHeight)')
            await self.esperar(250)
            tap = await self.pg.evaluate(TAPADO)
            self.inf.check('Interfaz: nada tapado por la barra de abajo', tap is None, caso, str(tap))
        if CAPTURAS:
            os.makedirs(os.path.join(DIR, self.vista), exist_ok=True)
            await self.pg.screenshot(path=os.path.join(DIR, self.vista, f'{self.n:02d} {nombre}.png'), full_page=not await self.pg.locator('.hoja').count())
        await self.pg.evaluate('() => window.scrollTo(0, 0)')

    async def cuentas(self, nombre):
        """Las comprobaciones de las cuentas en la pantalla que se ve (las de prueba_cuadra)."""
        await self.esperar(800)          # los números de la barra de arriba cuentan hasta la cifra nueva (0,65 s)
        d = await self.pg.evaluate(LEER)
        caso = f'[{self.vista}] {nombre}'
        ancho = await self.pg.evaluate('() => [innerWidth, document.documentElement.scrollWidth]')
        self.inf.check('Interfaz: la página no se ensancha (móvil sin zoom)', ancho[0] == self.ancho and ancho[1] <= self.ancho, caso, f'ventana {ancho[0]}, página {ancho[1]}, móvil {self.ancho}')
        pr = self.pr
        pr.textos(d, caso); pr.rango(d, caso); pr.balanza_modelo(d, caso)
        if d['hud']['defTxt'] is not None:
            pr.hud(d, caso)
        r = d['r']
        if r == 'resumen': pr.resumen(d, caso)
        elif r == 'panel': pr.panel(d, caso)
        elif r == 'ficha': pr.ficha(d, caso, d['ruta'].split('/')[1])
        elif r == 'ingresos': pr.ingresos(d, caso)
        elif r == 'pensiones': pr.pensiones(d, caso, await self.pg.evaluate('() => window.__prueba.idsPens()'))
        elif r == 'resultados': pr.resultados(d, caso)
        return d

    async def pantalla(self, nombre):
        await self.mirar(nombre)
        return await self.cuentas(nombre)

    async def hoja(self, nombre):
        await self.esperar(300)
        self.inf.check('Interfaz: se abre la hoja', await self.pg.locator('.hoja').count() == 1, f'[{self.vista}] {nombre}', '')
        await self.mirar(nombre)

    async def cerrar_hoja(self):
        if await self.pg.locator('.hoja .cerrar-hoja').count():
            await self.pg.locator('.hoja .cerrar-hoja').click()
        else:
            await self.pg.keyboard.press('Escape')
        await self.esperar(300)

    async def noticia_si_hay(self, opcion=1):
        await self.esperar(1300)
        if await self.pg.locator('.hoja [data-opev]').count():
            await self.hoja('noticia de última hora')
            await self.toque(f'.hoja [data-opev="{opcion}"]', esperar=800)
            await self.hoja('esto pasó de verdad')
            await self.cerrar_hoja()
            return True
        return False

    async def aplicar(self, nombre):
        self.inf.check('Partida: sale «Aplicar cambio»', await self.pg.locator('#aplicar').count() == 1, f'[{self.vista}] {nombre}', '')
        await self.mirar(nombre + ' (sin aplicar)')
        await self.toque('#aplicar', esperar=600)
        self.inf.check('Partida: al aplicar se va al Resumen', await self.ruta() == '#resumen', f'[{self.vista}] {nombre}', await self.ruta())


async def personaje(p, nick, eleccion):
    """Crear el personaje tocando: sexo, edad, piel, estilo y nick."""
    pg = p.pg
    await p.mirar('crea tu personaje')
    for paso, valor in eleccion:
        await p.toque(f'[data-set="{paso}={valor}"]')
        await p.toque('[data-c="sig"]')
    await pg.fill('[data-c="nick"]', nick)
    await p.esperar(200)
    await p.mirar('nick')
    await p.toque('[data-c="sig"]', esperar=1200)


async def tutorial(p):
    """Recorre el tutorial paso a paso, con «Siguiente», mirando cada burbuja."""
    k = 0
    while await p.pg.locator('.tuto').count() and k < 25:
        k += 1
        await p.mirar(f'tutorial paso {k}')
        if await p.pg.locator('[data-tuto="sig"]').count():
            await p.pg.locator('[data-tuto="sig"]').click()
        else:
            await p.pg.locator('[data-tuto="fin"]').click()
        await p.esperar(700)
    return k


async def partida_basico(p):
    """Lucía, modo Básico: la partida completa de un alumno."""
    pg, inf, V = p.pg, p.inf, p.vista
    await pg.goto(p.url)
    await pg.evaluate("() => { localStorage.clear(); localStorage.setItem('gmp.sonido', JSON.stringify({ musica: 0, efectos: 0, voz: 0, mudo: true })); }")
    await pg.goto('about:blank'); await pg.goto(p.url); await p.esperar(1500)
    await p.mirar('portada')
    await p.toque('[data-dif-ini="basico"]'); await p.hoja('tarjeta del modo Básico')
    await p.toque('.hoja [data-c="si"], .hoja [data-c="no"]', esperar=500)
    await p.toque('[data-ir="#avatar"]', esperar=800)
    await personaje(p, 'Lince Fiscal', [('sexo', 'mujer'), ('edad', '18'), ('piel', 'morena'), ('estilo', 'deportista')])
    inf.check('Partida: tras el personaje se va al Resumen', await p.ruta() == '#resumen', f'[{V}] personaje', await p.ruta())
    await p.esperar(1200)
    pasos = await tutorial(p)
    inf.check('Partida: el tutorial tiene sus 9 pasos', pasos == 9, f'[{V}] tutorial', str(pasos))
    base = await p.pantalla('resumen sin cambios')
    # Lo que sale → Gastos → Sanidad +5 % con el botón
    await p.toque('[data-bal="gastos"]', esperar=700)
    await p.pantalla('gastos')
    await p.toque('[data-ir="#ficha/F07"]', esperar=700)
    await p.pantalla('ficha de Sanidad')
    for _ in range(5):
        await p.toque('[data-paso="1"]', esperar=120)
    await p.cuentas('Sanidad +5 % sin aplicar')
    await p.aplicar('Sanidad +5 %')
    await p.pantalla('resumen tras Sanidad +5 %')
    # Seguir cambiando: Educación desde la barra de Gastos, con el deslizador
    await p.toque('[data-nav="gastos"]', esperar=700)
    await p.toque('[data-ir="#ficha/F09"]', esperar=700)
    await pg.evaluate("""() => { const r = document.querySelector('#app').lastElementChild.querySelector('[data-k=rango]');
      for (const v of [3, 6, 8]) { r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); } r.dispatchEvent(new Event('change', { bubbles: true })); }""")
    await p.esperar(300)
    await p.cuentas('Educación +8 % sin aplicar')
    await p.aplicar('Educación +8 %')
    # Una subpartida: universidades (desde la ficha de Educación)
    await p.toque('[data-nav="gastos"]', esperar=600)
    await p.toque('[data-ir="#ficha/F09"]', esperar=700)
    sub = pg.locator('[data-ir^="#ficha/F09."]').first
    if await sub.count():
        await sub.scroll_into_view_if_needed(); await sub.click(); await p.esperar(700)
        await p.pantalla('subpartida de Educación')
    # Ingresos: IRPF tramo 6 +2 y sociedades +1
    await p.toque('[data-nav="ingresos"]', esperar=700)
    await p.pantalla('ingresos')
    await p.toque('[data-tp="I01.T6"][data-d="1"]', esperar=150)
    await p.toque('[data-tp="I01.T6"][data-d="1"]', esperar=150)
    await p.toque('[data-tp="I01.IS"][data-d="1"]', esperar=300)
    await p.cuentas('IRPF tramo 6 +2 y sociedades +1 sin aplicar')
    await p.aplicar('IRPF tramo 6 +2 y sociedades +1')
    # Pensiones con el IPC
    await p.toque('[data-bal="gastos"]', esperar=700)
    await p.toque('[data-fun="F10"]', esperar=700)
    await p.pantalla('pensiones')
    await p.toque('[data-todas="ipc"]', esperar=500)
    await p.cuentas('pensiones con el IPC sin aplicar')
    await p.aplicar('pensiones con el IPC')
    # Buscador: «policía»
    await p.toque('[data-acc="buscar"]', esperar=500)
    await pg.fill('.hoja input[type=search]', 'policía'); await p.esperar(500)
    await p.hoja('buscador: policía')
    await p.toque('.hoja .resultado-b', esperar=800)
    d = await p.pantalla('ficha encontrada con el buscador')
    for _ in range(3):
        await p.toque('[data-paso="-1"]', esperar=120)
    await p.aplicar('partida del buscador −3 %')
    # ¿Quién lo nota? y «Si la eliminaras» en la ficha de Sanidad
    await p.toque('[data-nav="gastos"]', esperar=600)
    await p.toque('[data-ir="#ficha/F07"]', esperar=700)
    if await pg.locator('[data-acc="quien"]').count():
        await p.toque('[data-acc="quien"]'); await p.hoja('¿quién lo nota?'); await p.cerrar_hoja()
    # Deshacer el último cambio y rehacerlo
    await p.toque('[data-nav="resumen"]', esperar=600)
    antes = (await p.cuentas('antes de deshacer'))['m']['pct']
    await p.toque('[data-acc="deshacer"]', esperar=400)
    despues = (await p.cuentas('tras deshacer'))['m']['pct']
    inf.check('Partida: deshacer quita solo el último cambio', len(despues) == len(antes) - 1, f'[{V}] deshacer', f'{antes} → {despues}')
    # Resultados, «¿Cómo se calcula?» no sale en Básico, PDF
    await p.toque('[data-nav="resultados"]', esperar=1500)
    res = await p.pantalla('resultados')
    await pdf_desde_pantalla(p, res, 'Básico')
    # Copia de la partida, nueva partida y cargar la copia
    await copia_y_carga(p, res)
    # Cazabulos desde el Resumen
    await p.toque('[data-nav="resumen"]', esperar=600)
    await p.toque('[data-ir="#mitos"]', esperar=700)
    await p.mirar('Cazabulos')
    await p.toque('[data-ir="#mito/M02"]', esperar=700)
    await p.mirar('mito de los sueldos de los políticos')
    # Créditos, menú y salir a la portada
    await p.toque('[data-nav="resumen"]', esperar=600)
    await p.toque('[data-acc="menu"]'); await p.hoja('menú tu partida')
    await p.toque('.hoja [data-m="creditos"]', esperar=600); await p.hoja('créditos y licencia'); await p.cerrar_hoja()
    await p.toque('[data-acc="menu"]'); await p.toque('.hoja [data-m="salir"]', esperar=600); await p.hoja('salir a la portada')
    await p.toque('.hoja [data-c="si"]', esperar=900)
    inf.check('Partida: salir lleva a la portada', await p.ruta() == '#inicio', f'[{V}] salir', await p.ruta())
    await p.mirar('portada con partida')


async def pdf_desde_pantalla(p, res, modo):
    """Descarga el PDF con los botones y comprueba que dice lo mismo que Resultados."""
    pg, inf, V = p.pg, p.inf, p.vista
    await p.toque('[data-acc="pdf"]', esperar=500)
    await p.hoja('hoja del informe PDF')
    await pg.fill('.hoja [data-c="nombres"]', 'Alumna de prueba')
    await pg.fill('.hoja [data-c="just"]', ' '.join(['Subo sanidad y educación porque son servicios básicos y lo pago con impuestos a quien más gana.'] * 4))
    await p.esperar(200)
    async with pg.expect_download(timeout=20000) as dl:
        await pg.click('.hoja [data-c="pdf"]')
    ruta = tempfile.mktemp(suffix='.pdf')
    await (await dl.value).save_as(ruta)
    txt = subprocess.run(['pdftotext', '-layout', ruta, '-'], capture_output=True, text=True).stdout
    plano = re.sub(r'\s+', ' ', txt.replace('−', '-'))
    caso = f'[{V}] PDF {modo}'
    inf.check('PDF: lleva el nombre real escrito', 'Alumna de prueba' in txt, caso, '')
    inf.check('PDF: lleva el modo', f'Modo: {modo}' in txt, caso, '')
    for c in res['comp']:
        inf.check('PDF = pantalla (cada fila de Resultados)', c['ahora'].replace('−', '-') in plano, caso, f"{c['t']}: {c['ahora']}")
    for g in res['grupos']:
        e = g['eur'].replace('±0 €', '0 €').replace('−', '-')
        inf.check('PDF = pantalla (cada grupo)', e in plano, caso, f"{g['nombre']}: {g['eur']}")
    inf.check('PDF: sin NaN ni textos raros', not MALOS.findall(txt), caso, str(MALOS.findall(txt)[:3]))
    inf.check('PDF: lleva el anexo del profesor sin nombres', 'Anexo para el profesor' in txt and 'Alumna de prueba' not in txt[txt.find('Anexo para el profesor'):], caso, '')
    os.unlink(ruta)
    await p.esperar(400)


async def copia_y_carga(p, res):
    """Guardar copia, empezar otra partida y cargar la copia: todo tiene que volver igual."""
    pg, inf, V = p.pg, p.inf, p.vista
    antes = (await pg.evaluate(LEER))['m']
    await p.toque('[data-nav="resumen"]', esperar=600)
    await p.toque('[data-acc="menu"]')
    async with pg.expect_download(timeout=15000) as dl:
        await p.toque('.hoja [data-m="exportar"]', esperar=900)
    copia = tempfile.mktemp(suffix='.json')
    await (await dl.value).save_as(copia)
    datos = json.load(open(copia, encoding='utf-8'))
    inf.check('Copia: el archivo es una partida con los cambios', datos.get('app') == 'gobierno-mi-pais' and datos['juego']['pct'] == antes['pct'], f'[{V}] copia', str(datos.get('juego')))
    # Nueva partida (borra todo) y personaje rápido
    await p.toque('[data-acc="menu"]'); await p.toque('.hoja [data-m="nueva"]', esperar=600)
    await p.hoja('¿empezar una partida nueva?')
    await pg.click('.hoja [data-c="si"]'); await pg.wait_for_load_state(); await p.esperar(1800)
    inf.check('Nueva partida: vuelve a crear el personaje', await p.ruta() == '#avatar', f'[{V}] nueva partida', await p.ruta())
    await pg.click('[data-c="azar"]'); await p.esperar(300)
    await pg.fill('[data-c="nick"]', 'Otro'); await p.toque('[data-c="sig"]', esperar=1500)
    if await pg.locator('.tuto').count():
        await pg.locator('[data-tuto="fin"]').click(); await p.esperar(400)
    limpio = (await pg.evaluate(LEER))['m']
    inf.check('Nueva partida: empieza sin cambios', limpio['pct'] == {} and limpio['pts'] == {}, f'[{V}] nueva partida', str(limpio['pct']))
    # Cargar la copia
    await p.toque('[data-acc="menu"]')
    await p.toque('.hoja [data-m="importar"]', esperar=500)
    await p.hoja('¿cambiar de partida?')
    async with pg.expect_file_chooser() as fc:
        await pg.click('.hoja [data-c="si"]')
    await (await fc.value).set_files(copia)
    await p.esperar(1200)
    tras = (await pg.evaluate(LEER))['m']
    caso = f'[{V}] cargar copia'
    inf.check('Cargar copia: vuelven los mismos cambios', tras['pct'] == antes['pct'] and tras['pts'] == antes['pts'], caso, f"{tras['pct']} vs {antes['pct']}")
    inf.check('Cargar copia: vuelven las mismas cuentas', all(abs(tras[k] - antes[k]) < 1e-6 for k in ['I', 'G', 'saldo', 'def', 'deuda', 'apoyo']), caso,
              str({k: (round(antes[k], 3), round(tras[k], 3)) for k in ['def', 'deuda', 'apoyo']}))
    nick = await pg.evaluate("() => JSON.parse(localStorage.getItem('gmp.perfil')).nick")
    inf.check('Cargar copia: vuelve el personaje', nick == datos['perfil']['nick'], caso, nick)
    await p.pantalla('resumen tras cargar la copia')
    os.unlink(copia)


async def partida_economista(p):
    """Mario, modo Economista: tutorial del modo, cambios, «¿Cómo se calcula?», Resultados y PDF con anexo."""
    pg, inf, V = p.pg, p.inf, p.vista
    await pg.goto(p.url)
    await pg.evaluate("() => { localStorage.clear(); localStorage.setItem('gmp.sonido', JSON.stringify({ musica: 0, efectos: 0, voz: 0, mudo: true })); }")
    await pg.goto('about:blank'); await pg.goto(p.url); await p.esperar(1500)
    await p.toque('[data-dif-ini="avanzado"]'); await p.hoja('tarjeta del modo Economista')
    await p.toque('.hoja [data-c="si"]', esperar=600)
    await p.toque('[data-ir="#avatar"]', esperar=800)
    await personaje(p, 'Halcón Estratega', [('sexo', 'hombre'), ('edad', '40'), ('piel', 'negra'), ('estilo', 'elegante')])
    await p.esperar(1200)
    pasos = await tutorial(p)
    inf.check('Partida: el tutorial de Economista tiene 9 + 4 pasos', pasos == 13, f'[{V}] tutorial Economista', str(pasos))
    await p.pantalla('resumen Economista')
    await p.toque('.eco-fila'); await p.hoja('¿cómo se calcula? (Economista)')
    if await pg.locator('.hoja details, .hoja summary').count():
        await pg.locator('.hoja summary').first.click(); await p.esperar(300); await p.mirar('«ver qué afina» abierto')
    await p.cerrar_hoja()
    # Obras +30 %, I+D +50 %, IVA general +2, cotizaciones de la empresa −1
    for pid, n in [('F04.5', 3), ('F01.4', 5)]:
        await pg.evaluate('h => { location.hash = h; }', f'#ficha/{pid}'); await p.esperar(800)
        if await pg.locator('[data-k="rango"]').count():
            await pg.evaluate("""v => { const r = document.querySelector('#app').lastElementChild.querySelector('[data-k=rango]');
              r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }""", n * 10)
            await p.esperar(300)
            await p.cuentas(f'{pid} +{n * 10} % sin aplicar')
            await p.aplicar(f'{pid} +{n * 10} %')
    await p.toque('[data-nav="ingresos"]', esperar=700)
    await p.toque('[data-tp="I02.T21"][data-d="1"]', esperar=150); await p.toque('[data-tp="I02.T21"][data-d="1"]', esperar=150)
    await p.toque('[data-tp="I04.EMP"][data-d="-0.5"]', esperar=150); await p.toque('[data-tp="I04.EMP"][data-d="-0.5"]', esperar=300)
    await p.cuentas('IVA +2 y cotizaciones de empresa −1 sin aplicar')
    await p.aplicar('IVA +2 y cotizaciones de empresa −1')
    await p.toque('[data-nav="resultados"]', esperar=1500)
    res = await p.pantalla('resultados Economista')
    await p.toque('[data-acc="eco"]'); await p.hoja('¿cómo se calcula? desde Resultados'); await p.cerrar_hoja()
    await pdf_desde_pantalla(p, res, 'Economista')
    # Cambiar de modo a Básico desde Retos y volver
    await p.toque('[data-nav="retos"]', esperar=800)
    await p.esperar(900)
    p.inf.check('Retos: la primera vez sale el tutorial de los retos', await p.pg.locator('.tuto').count() == 1, f'[{p.vista}] retos', '')
    await p.mirar('mapa de retos con su tutorial (Economista)')
    if await p.pg.locator('.tuto [data-tuto="fin"]').count(): await p.toque('.tuto [data-tuto="fin"]', esperar=400)
    await p.toque('[data-acc="dif"]'); await p.hoja('elegir modo')
    await p.toque('.hoja [data-dif="basico"]', esperar=600); await p.hoja('tarjeta Básico desde Retos')
    await p.toque('.hoja [data-c="si"]', esperar=800)
    await p.toque('[data-nav="resultados"]', esperar=1200)
    await p.pantalla('resultados tras pasar a Básico')


async def partida_imprevistos(p):
    """Aya, modo Imprevistos: tres cambios, la noticia, la tarea del evento y Resultados con la noticia."""
    pg, inf, V = p.pg, p.inf, p.vista
    await pg.goto(p.url)
    await pg.evaluate("() => { localStorage.clear(); localStorage.setItem('gmp.sonido', JSON.stringify({ musica: 0, efectos: 0, voz: 0, mudo: true })); }")
    await pg.goto('about:blank'); await pg.goto(p.url); await p.esperar(1500)
    await p.toque('[data-dif-ini="eventos"]'); await p.hoja('tarjeta del modo Imprevistos')
    await p.toque('.hoja [data-c="si"]', esperar=600)
    await p.toque('[data-ir="#avatar"]', esperar=800)
    await personaje(p, 'Búho Prudente', [('sexo', 'mujer'), ('edad', '70'), ('piel', 'clara'), ('estilo', 'urbano')])
    await p.esperar(1200)
    pasos = await tutorial(p)
    inf.check('Partida: el tutorial de Imprevistos tiene 9 + 4 + 3 pasos', pasos == 16, f'[{V}] tutorial Imprevistos', str(pasos))
    hubo = False
    for pid in ['F07', 'F09', 'F03']:
        await pg.evaluate('h => { location.hash = h; }', f'#ficha/{pid}'); await p.esperar(800)
        for _ in range(2):
            await p.toque('[data-paso="1"]', esperar=120)
        await p.aplicar(f'{pid} +2 %')
        hubo = await p.noticia_si_hay(2) or hubo
    inf.check('Imprevistos: tras tres cambios llega la noticia', hubo, f'[{V}] noticia', '')
    d = await p.pantalla('resumen con la noticia')
    if await pg.locator('.tarea-ev').count():
        await p.toque('.tarea-ev'); await p.hoja('tarea del evento'); await p.cerrar_hoja()
    await p.toque('[data-nav="resultados"]', esperar=1500)
    res = await p.pantalla('resultados con la noticia')
    inf.check('Imprevistos: Resultados enseña la noticia', 'Evento del año' in res['texto'], f'[{V}] resultados', '')
    await p.toque('[data-acc="evento-ver"]'); await p.hoja('esto pasó de verdad (Resultados)'); await p.cerrar_hoja()
    await pdf_desde_pantalla(p, res, 'Imprevistos')


async def partida_retos(p):
    """Retos: el 1 (Cazabulos, con pregunta), el 2 (Educación +10 % sin subir el déficit) y el 15 (Crisis, en Economista)."""
    pg, inf, V = p.pg, p.inf, p.vista
    await pg.goto(p.url)
    await pg.evaluate("""() => { localStorage.clear(); localStorage.setItem('gmp.sonido', JSON.stringify({ musica: 0, efectos: 0, voz: 0, mudo: true }));
      localStorage.setItem('gmp.perfil', JSON.stringify({ pj: { sexo: 'hombre', edad: 18, piel: 'clara', estilo: 'casual' }, nick: 'Retador' }));
      localStorage.setItem('gmp.tutorial', 'true'); localStorage.setItem('gmp.tutoModo', JSON.stringify({ avanzado: true, eventos: true, retos: true })); }""")
    await pg.goto('about:blank'); await pg.goto(p.url + '#retos'); await p.esperar(1500)
    await p.mirar('mapa de retos')
    # Reto 1
    await p.toque('[data-reto="N01"]'); await p.hoja('ficha del reto 1')
    await p.toque('.hoja [data-empezar]', esperar=500); await p.hoja('pregunta del reto 1')
    await p.toque('.hoja [data-op]', esperar=1200)
    if await pg.locator('.hoja [data-op]').count():          # si falla, prueba otra hasta acertar
        for k in range(1, 4):
            b = pg.locator('.hoja [data-op]:not([disabled])').first
            if not await b.count(): break
            await b.click(); await p.esperar(1000)
    await p.esperar(800)
    r1 = await pg.evaluate('() => window.__prueba.reto()')
    inf.check('Retos: empieza el reto 1', r1 == 'N01', f'[{V}] reto 1', str(r1))
    await p.pantalla('reto 1 en marcha')
    h1 = await pg.evaluate('() => location.hash')
    inf.check('Reto 1: las 13 partidas salen en una sola pantalla', h1 == '#reto-lista' and await pg.locator('[data-lp]').count() == 13, f'[{V}] reto 1', h1)
    for k in range(13):                                        # «Eliminar» en cada una, en la misma pantalla
        await pg.locator('[data-lp-elim]').nth(k).click(); await p.esperar(200)
    for pid in ['F01.1.CASAREY', 'F01.1.ALTOSCARGOS', 'F01.1.PARTIDOS', 'F01.1.ELECT', 'F04.1.SIND', 'F04.1.SINDFP', 'F04.1.ORGCONS', 'F01.1.CORTES.CONGRESO', 'F01.1.CORTES.SENADO', 'F01.1.PARLAUT', 'F01.1.GOBAUT', 'F01.1.AYTOS', 'F01.1.DIPUT']:
        await pg.evaluate('h => { location.hash = h; }', f'#ficha/{pid}'); await p.esperar(500)   # abrir su ficha (2.ª estrella)
    await pg.evaluate('h => { location.hash = h; }', '#reto-lista'); await p.esperar(600)
    d = await p.pantalla('reto 1 con todo eliminado')
    baja = d['base']['def'] - d['m']['def']
    inf.check('Reto 1: el déficit baja, pero menos de 0,2 puntos (es el mensaje del reto)', 0 < baja < 0.2, f'[{V}] reto 1', f'{baja:.4f}')
    await p.toque('[data-acc="reto-fin"]', esperar=1800); await p.hoja('final del reto 1')
    txt = await pg.locator('.hoja').inner_text()
    inf.check('Reto 1: con todo eliminado y las fichas abiertas, al menos 2 estrellas', 'superado' in txt or 'perfecto' in txt, f'[{V}] reto 1', txt[:120])
    await p.toque('.hoja [data-f="sig"]', esperar=800)
    # Reto 2: Educación +10 % fija; se paga recortando defensa y otros gastos generales
    if await pg.locator('.hoja [data-empezar]').count():
        await p.hoja('ficha del reto 2')
        await p.toque('.hoja [data-empezar]', esperar=500)
        if await pg.locator('.hoja [data-op]').count():
            await p.toque('.hoja [data-op]', esperar=1200)
    await p.esperar(800)
    await p.pantalla('reto 2 en marcha')
    await pg.evaluate('h => { location.hash = h; }', '#ficha/F09'); await p.esperar(700)
    await p.mirar('Educación fijada por el reto')
    inf.check('Reto 2: Educación está fijada (no se puede mover)', await pg.locator('[data-k="rango"]').count() == 0, f'[{V}] reto 2', '')
    await pg.evaluate('h => { location.hash = h; }', '#ficha/F02'); await p.esperar(700)
    await pg.evaluate("""() => { const r = document.querySelector('#app').lastElementChild.querySelector('[data-k=rango]');
      r.value = -60; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }""")
    await p.esperar(250); await p.toque('#aplicar', esperar=600)
    d = await p.pantalla('reto 2 pagado con defensa')
    await p.toque('[data-acc="reto-fin"]', esperar=1800); await p.hoja('final del reto 2')
    est = await pg.locator('.hoja .estrellas-res svg').count()
    s = await pg.evaluate("() => document.querySelectorAll('.hoja .crit.ok').length")
    m = d['m']
    esp1 = m['def'] <= d['base']['def'] + 1e-6
    inf.check('Reto 2: la primera estrella = el déficit no sube', (s >= 1) == esp1, f'[{V}] reto 2', f"estrellas {s}, déficit {m['def']:.3f} vs {d['base']['def']:.3f}")
    inf.check('Reto 2: la segunda estrella = y apoyo 50 o más', (s >= 2) == (esp1 and m['apoyo'] >= 50 - 1e-9), f'[{V}] reto 2', f"estrellas {s}, apoyo {m['apoyo']:.2f}")
    await p.toque('.hoja [data-f="salir"], .hoja [data-f="repetir"], .hoja [data-f="sig"]', esperar=800)
    if await pg.locator('.hoja').count():
        await p.cerrar_hoja()
    # Reto 15 (Crisis) en Economista: receta y final
    await pg.evaluate('h => { location.hash = h; }', '#retos'); await p.esperar(800)
    await p.toque('[data-acc="dif"]'); await p.toque('.hoja [data-dif="avanzado"]', esperar=600); await p.toque('.hoja [data-c="si"]', esperar=800)
    await pg.evaluate('() => { const p = JSON.parse(localStorage.getItem("gmp.progreso") || "{}"); for (let i = 1; i <= 14; i++) p["N" + String(i).padStart(2, "0")] = 1; localStorage.setItem("gmp.progreso", JSON.stringify(p)); }')
    await pg.goto('about:blank'); await pg.goto(p.url + '#retos'); await p.esperar(1500)
    await p.toque('[data-reto="N15"]'); await p.hoja('ficha del reto Crisis')
    await p.toque('.hoja [data-empezar]', esperar=500); await p.hoja('elige tu receta')
    await p.toque('.hoja [data-receta="neokeynesiana"]', esperar=1200)
    d = await p.pantalla('reto Crisis en marcha')
    inf.check('Reto Crisis: la economía cae (PIB en negativo)', d['m']['eco'] and d['m']['eco']['dPIBpct'] < 0, f'[{V}] reto 15', str(d['m']['eco'] and d['m']['eco']['dPIBpct']))
    await pg.evaluate('h => { location.hash = h; }', '#panel'); await p.esperar(700)
    await p.toque('[data-acc="reto-fin"]', esperar=1800); await p.hoja('final del reto Crisis')
    await p.cerrar_hoja()


async def principal():
    from playwright.async_api import async_playwright
    inf = Informe()
    httpd, url = servidor()
    url += '?prueba'
    t0 = time.time()
    if CAPTURAS:
        subprocess.run(['rm', '-rf', DIR]); os.makedirs(DIR, exist_ok=True)
    try:
        async with async_playwright() as pw:
            b = await pw.chromium.launch()
            for vista, (w, h) in VISTAS.items():
                planes = [('Básico', partida_basico)] if vista in ('tableta', 'ordenador') else \
                         [('Básico', partida_basico), ('Economista', partida_economista), ('Imprevistos', partida_imprevistos), ('Retos', partida_retos)]
                for nombre, jugar in planes:
                    print(f'· {vista}: {nombre}…', flush=True)
                    ctx = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True, device_scale_factor=1,
                                              has_touch=vista != 'ordenador', is_mobile=vista.startswith('movil'))
                    pg = await ctx.new_page()
                    pr = Prueba(pg, url, inf)
                    p = Partida(pg, url, inf, f'{vista} {nombre}', pr, w)
                    try:
                        await jugar(p)
                    except Exception as e:  # una partida que no se puede terminar es un fallo
                        inf.check('Partida: se juega entera sin atascarse', False, f'[{vista}] {nombre}', f'{type(e).__name__}: {str(e)[:300]}')
                        if CAPTURAS:
                            await pg.screenshot(path=os.path.join(DIR, f'ATASCO {vista} {nombre}.png'))
                    else:
                        inf.check('Partida: se juega entera sin atascarse', True, f'[{vista}] {nombre}')
                    for e in p.errores_consola:
                        inf.check('Sin errores en la consola ni archivos que falten', False, f'[{vista}] {nombre}', e[:200])
                    if not p.errores_consola:
                        inf.check('Sin errores en la consola ni archivos que falten', True, f'[{vista}] {nombre}')
                    await ctx.close()
            await b.close()
    finally:
        httpd.shutdown()
    txt = inf.texto(time.time() - t0, sum(1 for _ in VISTAS))
    if UNICOS:
        txt += '\n\nFallos de interfaz distintos (' + str(len(UNICOS)) + '):\n' + '\n'.join(f'   {e}  ← {c}' for e, c in UNICOS.items())
    print(); print(txt)
    with open(os.path.join(RAIZ, 'herramientas', 'prueba_partidas.txt'), 'w', encoding='utf-8') as f:
        f.write(txt + '\n')
    return 1 if inf.mal else 0


if __name__ == '__main__':
    sys.exit(asyncio.run(principal()))
