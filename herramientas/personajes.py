# © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md)
"""Prepara los personajes de «Gobierno mi país» a partir de las imágenes de Flow.

Uso:  python3 herramientas/personajes.py CARPETA_ORIGEN
  CARPETA_ORIGEN tiene un JPG por personaje llamado
  [estilo]-[sexo]-[piel]-[edad].jpg (por ejemplo, casual-mujer-clara-18.jpg),
  con fondo magenta y tres figuras: contento, normal y preocupado (de izquierda a derecha).

Crea en assets/personajes/ una imagen por personaje, [id].webp, con las tres figuras
en tres casillas iguales de 360 × 600 px (fondo transparente, figura centrada y apoyada abajo).
Escribe js/personajes.js con los personajes que existen y, para cada figura, el cuadrado
de la cabeza (x, y, lado en px dentro de su casilla), que el juego usa para las caras.
"""
import json
import os
import re
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(RAIZ, 'assets', 'personajes')
EXPR = ['contento', 'normal', 'preocupado']
ALTO, ANCHO = 600, 360
# Grupos de población («¿Quién gana y quién pierde?»): grupo-[nombre].jpg → id del grupo en Grupos.csv
GRUPOS = {'pensionistas': 'pensionistas', 'trabajadores': 'trabajadores_privado', 'empleados-publicos': 'empleados_publicos',
          'autonomos': 'autonomos', 'parados': 'parados', 'estudiantes': 'estudiantes', 'otros': 'otros'}
PATRON_G = re.compile(r'^grupo-(' + '|'.join(GRUPOS) + r')$')
PATRON = re.compile(r'^(clasico|casual|deportista|creativo|urbano|elegante)-(hombre|mujer)-(clara|morena|negra)-(18|40|70)$')


def alfa(im):
    """Transparencia a partir del tono magenta (también quita la sombra del suelo)."""
    R, G, B = (im[..., i].astype(np.float32) for i in range(3))
    d = np.minimum(R, B) - G                      # cuánto «magenta» hay
    tono = np.abs(R - B) < 60                     # rojo y azul parecidos
    a = np.clip((90 - d) / (90 - 35), 0, 1)       # d ≥ 90 → fondo; d ≤ 35 → figura
    a = np.where(tono, a, 1.0)
    return a


def quita_halo(im, a, fondo):
    """Quita el tinte magenta de los bordes semitransparentes."""
    out = im.astype(np.float32)
    m = (a > 0.02) & (a < 0.98)
    aa = a[m][:, None]
    out[m] = np.clip((out[m] - (1 - aa) * fondo) / aa, 0, 255)
    return out


def figuras(a):
    solido = ndimage.binary_opening(a > 0.5, iterations=2)
    lab, n = ndimage.label(solido)
    tam = ndimage.sum(solido, lab, range(1, n + 1))
    grandes = [i + 1 for i, t in enumerate(tam) if t > 5000]
    cajas = ndimage.find_objects(lab)
    figs = sorted((cajas[i - 1][1].start, i) for i in grandes)
    if len(figs) != 3:
        raise ValueError(f'{len(figs)} figuras en vez de 3')
    return lab, [i for _, i in figs]


def centro_cabeza(alf, alto, de=0.10, a=0.30):
    """Columna central de la cabeza: el tramo más ancho entre el 10 % y el 30 % de la altura (cabezón)."""
    filas = alf[int(alto * de):int(alto * a)] > 0.5
    col = filas.mean(0) > 0.25
    lab, n = ndimage.label(col)
    if n == 0:
        return alf.shape[1] / 2
    tramos = ndimage.find_objects(lab)
    t = max(tramos, key=lambda s: s[0].stop - s[0].start)[0]
    return (t.start + t.stop) / 2


def procesa(ruta, pid, grupo=False):
    # Los personajes son cabezones (cabeza ≈ 1/3 del cuerpo); los grupos tienen proporciones normales
    lado_cara, de, hasta = (0.24, 0.04, 0.13) if grupo else (0.47, 0.10, 0.30)
    src = Image.open(ruta).convert('RGB')
    src = src.resize((src.width // 2, src.height // 2), Image.LANCZOS)   # 1376 × 768: figuras de ~650 px
    im = np.asarray(src)
    a = alfa(im)
    esquinas = np.concatenate([im[:30, :30].reshape(-1, 3), im[:30, -30:].reshape(-1, 3)])
    fondo = np.median(esquinas, 0)
    rgb = quita_halo(im, a, fondo)
    lab, ids = figuras(a)
    hoja = Image.new('RGBA', (ANCHO * 3, ALTO), (0, 0, 0, 0))
    caras = []
    for n, i in enumerate(ids):
        mascara = ndimage.binary_dilation(lab == i, iterations=3)
        ys, xs = np.where(mascara)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        alf = (a * mascara)[y0:y1, x0:x1]
        alf[alf < 0.03] = 0
        rgba = np.dstack([rgb[y0:y1, x0:x1], alf * 255]).round().astype(np.uint8)
        fig = Image.fromarray(rgba, 'RGBA')
        h = y1 - y0
        m = int(h * 0.02)                                   # pequeño margen arriba y abajo
        esc = ALTO / (h + 2 * m)
        w2, h2 = round(fig.width * esc), round(h * esc)
        if w2 > ANCHO:                                      # figura muy ancha: se reduce un poco
            esc *= ANCHO / w2; w2, h2 = ANCHO, round(h * esc)
        fig2 = fig.resize((w2, h2), Image.LANCZOS)
        ox, oy = n * ANCHO + (ANCHO - w2) // 2, ALTO - round(m * esc) - h2
        hoja.alpha_composite(fig2, (ox, oy))
        # cabeza: cuadrado del 47 % de la altura de la figura, centrado en la cabeza
        cx = centro_cabeza(alf, h, de, hasta) * esc + (ANCHO - w2) // 2
        lado = h * lado_cara * esc
        caras.append([round(cx - lado / 2), round(oy - h * 0.005 * esc), round(lado)])
    hoja.save(os.path.join(DEST, f'{pid}.webp'), 'WEBP', quality=82, method=4)
    return caras


def main():
    origen = sys.argv[1] if len(sys.argv) > 1 else None
    os.makedirs(DEST, exist_ok=True)
    datos_js = os.path.join(RAIZ, 'js', 'personajes.js')
    datos, grupos = {}, {}
    if os.path.exists(datos_js):                      # conserva los que ya estaban
        txt = open(datos_js, encoding='utf-8').read()
        viejo = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
        datos, grupos = viejo['caras'], viejo.get('grupos', {})
    if origen:
        for nombre in sorted(os.listdir(origen)):
            base, ext = os.path.splitext(nombre)
            if ext.lower() not in ('.jpg', '.jpeg', '.png'):
                continue
            g = PATRON_G.match(base)
            if g:
                grupos[GRUPOS[g.group(1)]] = {'f': base, 'c': procesa(os.path.join(origen, nombre), base, True)}
                print('ok', base)
                continue
            if not PATRON.match(base):
                continue
            datos[base] = procesa(os.path.join(origen, nombre), base)
            print('ok', base)
    datos = {k: v for k, v in sorted(datos.items()) if os.path.exists(os.path.join(DEST, k + '.webp'))}
    grupos = {k: v for k, v in sorted(grupos.items()) if os.path.exists(os.path.join(DEST, v['f'] + '.webp'))}
    with open(datos_js, 'w', encoding='utf-8') as f:
        f.write('/* © 2026 Carlos Sánchez Criado · Gobierno mi país. Generado por herramientas/personajes.py. Personajes que existen en assets/personajes/\n'
                '   y, para cada figura (contento, normal, preocupado), el cuadrado de la cabeza: [x, y, lado] en px\n'
                '   dentro de su casilla de ' + f'{ANCHO} × {ALTO}' + ' px. */\n')
        f.write('window.PERSONAJES = ' + json.dumps({'ancho': ANCHO, 'alto': ALTO, 'caras': datos, 'grupos': grupos}, separators=(',', ':')) + ';\n')
    print(len(datos), 'personajes y', len(grupos), 'grupos en js/personajes.js')


if __name__ == '__main__':
    main()
