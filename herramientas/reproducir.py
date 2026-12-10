#!/usr/bin/env python3
"""Repite una partida de «Gobierno mi país» a partir del código del anexo para el profesor.

Uso:  python3 herramientas/reproducir.py "GMP1;m=avanzado;pct=F07:10;pts=I01.T6:5" [salida.pdf]

Abre el juego en un navegador sin ventana (Playwright), pone los mismos cambios, el mismo modo,
el mismo evento y el mismo reto, descarga el informe en PDF y escribe en pantalla el texto del
anexo para el profesor. Sirve para que Claude (o cualquiera) explique a fondo los resultados.
Necesita: pip install playwright && playwright install chromium; y pdftotext (poppler-utils).
"""
import asyncio, json, os, socket, subprocess, sys, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def leer_codigo(codigo):
    partes = [p.strip() for p in codigo.strip().split(';') if p.strip()]
    if not partes or partes[0] != 'GMP1':
        raise SystemExit('El código debe empezar por GMP1')
    out = {'m': 'basico', 'pct': {}, 'pts': {}, 'ev': None, 'reto': None}
    for p in partes[1:]:
        k, _, v = p.partition('=')
        if k in ('pct', 'pts'):
            for par in filter(None, v.split(',')):
                i, _, n = par.rpartition(':')
                out[k][i] = float(n)
        elif k == 'm':
            out['m'] = v
        elif k == 'ev':
            i, op, grav, pct = v.split(',')
            out['ev'] = {'id': i, 'opcion': int(op), 'grav': grav, 'pct': float(pct)}
        elif k == 'reto':
            i, _, receta = v.partition(',')
            out['reto'] = {'id': i, 'vistas': [], 'acierto': None, 'libre': False, 'receta': receta or None}
    return out


def servidor():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); puerto = s.getsockname()[1]; s.close()
    class Callado(SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass
    httpd = ThreadingHTTPServer(('127.0.0.1', puerto), partial(Callado, directory=RAIZ))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd, f'http://127.0.0.1:{puerto}/index.html'


async def main(codigo, salida):
    from playwright.async_api import async_playwright
    c = leer_codigo(codigo)
    httpd, url = servidor()
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            ctx = await b.new_context(viewport={'width': 390, 'height': 844}, accept_downloads=True)
            pg = await ctx.new_page()
            errores = []
            pg.on('pageerror', lambda e: errores.append(str(e)))
            await pg.goto(url)
            pib = await pg.evaluate("Motor.cargar('datos/').then(d => d.pib)")
            ev = None
            if c['ev']:
                ev = dict(c['ev'], impacto=c['ev']['pct'] / 100 * pib)
            ls = {
                'perfil': {'pj': {'sexo': 'mujer', 'edad': 18, 'piel': 'clara', 'estilo': 'urbano'}, 'nick': 'Reproduccion'},
                'tutorial': True, 'tutoModo': {'avanzado': True, 'eventos': True}, 'dificultad': c['m'],
                'juego': {'pct': c['pct'], 'pts': c['pts']}, 'evento': ev, 'reto': c['reto'],
            }
            await pg.evaluate("ls => { localStorage.clear(); for (const k in ls) localStorage.setItem('gmp.' + k, JSON.stringify(ls[k])); }", ls)
            await pg.goto('about:blank'); await pg.goto(url + '#resultados'); await pg.wait_for_timeout(1500)
            boton = await pg.query_selector('[data-acc="pdf"]')
            if not boton:
                raise SystemExit('No se encontró el botón del PDF en ' + await pg.evaluate('location.hash') + ' ' + str(errores))
            await boton.click()
            await pg.wait_for_timeout(500)
            await pg.fill('[data-c="just"]', ' '.join(['reproducción'] * 55))
            async with pg.expect_download() as dl:
                await pg.click('[data-c="pdf"]')
            await (await dl.value).save_as(salida)
            await b.close()
            if errores:
                print('Errores en la página:', errores, file=sys.stderr)
    finally:
        httpd.shutdown()
    texto = subprocess.run(['pdftotext', '-layout', salida, '-'], capture_output=True, text=True).stdout
    i = texto.find('Anexo para el profesor')
    print(texto[i:] if i >= 0 else texto)


if __name__ == '__main__':
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    asyncio.run(main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else '/tmp/partida_reproducida.pdf'))
