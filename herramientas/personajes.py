"""Prepara los personajes de «Gobierno mi país» a partir de las imágenes de Flow.

Uso:  python3 herramientas/personajes.py CARPETA_ORIGEN
  CARPETA_ORIGEN tiene un JPG por personaje llamado
  [estilo]-[sexo]-[piel]-[edad].jpg (por ejemplo, casual-mujer-clara-18.jpg),
  con fondo magenta y tres figuras: contento, normal y preocupado (de izquierda a derecha).

Crea en assets/personajes/:
  [id]-[expr].webp       figura entera, 600 px de alto, fondo transparente
  [id]-cara-[expr].webp  cabeza, 160 × 160 px
  [id]-mini.webp         figura «normal», 240 px de alto (para elegir el estilo)
y escribe js/personajes.js con la lista de personajes que existen.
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
ALTO, ALTO_MINI, CARA = 600, 240, 160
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


def centro_cabeza(alf, alto):
    """Columna central de la cabeza: el tramo más ancho entre el 10 % y el 30 % de la altura."""
    filas = alf[int(alto * 0.10):int(alto * 0.30)] > 0.5
    col = filas.mean(0) > 0.25
    lab, n = ndimage.label(col)
    if n == 0:
        return alf.shape[1] / 2
    tramos = ndimage.find_objects(lab)
    t = max(tramos, key=lambda s: s[0].stop - s[0].start)[0]
    return (t.start + t.stop) / 2


def procesa(ruta, pid):
    src = Image.open(ruta).convert('RGB')
    src = src.resize((src.width // 2, src.height // 2), Image.LANCZOS)   # 1376 × 768: figuras de ~650 px
    im = np.asarray(src)
    a = alfa(im)
    esquinas = np.concatenate([im[:30, :30].reshape(-1, 3), im[:30, -30:].reshape(-1, 3)])
    fondo = np.median(esquinas, 0)
    rgb = quita_halo(im, a, fondo)
    lab, ids = figuras(a)
    for expr, i in zip(EXPR, ids):
        mascara = ndimage.binary_dilation(lab == i, iterations=3)
        ys, xs = np.where(mascara)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        alf = (a * mascara)[y0:y1, x0:x1]
        alf[alf < 0.03] = 0
        rgba = np.dstack([rgb[y0:y1, x0:x1], alf * 255]).round().astype(np.uint8)
        fig = Image.fromarray(rgba, 'RGBA')
        h = y1 - y0
        # figura entera, con un pequeño margen
        m = int(h * 0.02)
        lienzo = Image.new('RGBA', (fig.width + 2 * m, h + 2 * m), (0, 0, 0, 0))
        lienzo.paste(fig, (m, m))
        esc = ALTO / lienzo.height
        grande = lienzo.resize((round(lienzo.width * esc), ALTO), Image.LANCZOS)
        grande.save(os.path.join(DEST, f'{pid}-{expr}.webp'), 'WEBP', quality=82, method=4)
        if expr == 'normal':
            esc2 = ALTO_MINI / lienzo.height
            lienzo.resize((round(lienzo.width * esc2), ALTO_MINI), Image.LANCZOS).save(
                os.path.join(DEST, f'{pid}-mini.webp'), 'WEBP', quality=80, method=4)
        # cabeza
        cx = centro_cabeza(alf, h)
        lado = int(h * 0.47)
        cy0 = -int(h * 0.005)
        cara = Image.new('RGBA', (lado, lado), (0, 0, 0, 0))
        cara.paste(fig, (int(lado / 2 - cx), -cy0))
        cara.resize((CARA, CARA), Image.LANCZOS).save(
            os.path.join(DEST, f'{pid}-cara-{expr}.webp'), 'WEBP', quality=82, method=4)


def main():
    origen = sys.argv[1]
    os.makedirs(DEST, exist_ok=True)
    lista = []
    for nombre in sorted(os.listdir(origen)):
        base, ext = os.path.splitext(nombre)
        if ext.lower() not in ('.jpg', '.jpeg', '.png') or not PATRON.match(base):
            continue
        procesa(os.path.join(origen, nombre), base)
        lista.append(base)
        print('ok', base)
    # lista de personajes que existen (los que no están no se enseñan)
    todos = sorted(set(lista) | {os.path.basename(f)[:-len('-mini.webp')] for f in os.listdir(DEST) if f.endswith('-mini.webp')})
    with open(os.path.join(RAIZ, 'js', 'personajes.js'), 'w', encoding='utf-8') as f:
        f.write('/* Generado por herramientas/personajes.py: personajes que existen en assets/personajes/. */\n')
        f.write('window.PERSONAJES = ' + json.dumps(todos) + ';\n')
    print(len(todos), 'personajes en js/personajes.js')


if __name__ == '__main__':
    main()
