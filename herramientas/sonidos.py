# © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md)
"""Sonido de «Gobierno mi país».

Uso:  python3 herramientas/sonidos.py

1. Escribe el guion de la voz en assets/sonido/voz/guion.csv (archivo, momento, texto).
   Los textos de los eventos y de los retos salen de datos/2024 (pestañas Eventos y Niveles);
   los del tutorial, el personaje y los resultados están aquí abajo y deben coincidir con js/app.js.
2. Escribe assets/sonido/sonidos.json con la música y las voces que ya existen.
   El juego solo pide los archivos que están en esa lista, así que hay que volver a
   ejecutar este programa cada vez que se añade o se quita un audio.

Carpetas:
  assets/sonido/musica/NOMBRE.mp3  → inicio, gobierno, reto, evento, resultados
  assets/sonido/voz/ARCHIVO.mp3    → los del guion
"""
import csv, json, os, re

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SON = os.path.join(RAIZ, 'assets', 'sonido')
DATOS = os.path.join(RAIZ, 'datos', '2024')
MUSICA = ['inicio', 'gobierno', 'reto', 'evento', 'resultados']


def para_voz(t):
    """Ajusta el texto para que la voz lo lea bien."""
    t = re.sub(r'(\d)\s*%', r'\1 por ciento', t)
    t = re.sub(r'(\d)\s*€', r'\1 euros', t)
    t = re.sub(r'\b([Ll])a UE\b', r'\1a Unión Europea', t)
    t = t.replace('(', ', ').replace(')', ',')
    t = re.sub(r'\s+', ' ', t).replace(' ,', ',')
    t = re.sub(r',+', ',', t)
    t = re.sub(r',\s*([.?!:;])', r'\1', t)
    return t.strip()


def guion():
    filas = []
    add = lambda archivo, momento, texto: filas.append((archivo, momento, para_voz(texto)))
    add('personaje', 'Pantalla del personaje, la primera vez que se entra',
        '¡Te damos la bienvenida al Ministerio de Hacienda! Primero, elige cómo es tu personaje y ponle un apodo. Luego, a gobernar.')
    # Tutorial: mismos textos que PASOS_TUTO de js/app.js (el primero, sin el nick)
    tuto = [
        '¡Hola! Desde hoy llevas el Ministerio de Hacienda. Tienes el presupuesto real de España. Te enseño lo básico en un minuto.',
        'Lo que entra son los ingresos: impuestos y cotizaciones. Lo que sale son los gastos. Si sale más de lo que entra, hay un hueco: el déficit.',
        'El déficit es lo que falta cada año, comparado con todo lo que produce el país, el PIB. La UE pide no pasar del 3 %.',
        'La deuda es todo lo que se debe. Si cada año hay déficit, la deuda sigue alta y hay que pagar más intereses.',
        'El apoyo ciudadano dice, más o menos, cuánta gente está contenta con tus decisiones. ¡Cuidado con enfadar a todo el mundo!',
        '¿Buscas algo concreto? Toca la lupa y escribe lo que quieras: colegios, paro, IVA, Casa Real… Te lleva directo a esa partida.',
        'Si te equivocas, esta flecha deshace el último cambio. El botón de al lado vuelve al presupuesto real, y también se puede deshacer.',
        'Tu partida se guarda sola en este dispositivo. Si tocas tu personaje, abres el menú: guardar una copia para otro ordenador o para entregarla, cargar una copia, empezar de nuevo o salir.',
        'Toca «Lo que sale» para ver y cambiar los gastos, o «Lo que entra» para los impuestos. Abajo tienes también los retos y tus resultados. ¡A gobernar!',
    ]
    for i, t in enumerate(tuto, 1):
        add(f'tutorial-{i:02d}', f'Tutorial, paso {i} de {len(tuto)}', t)
    # Tutoriales de los modos: mismos textos que PASOS_ECO y PASOS_IMP de js/app.js
    eco = [
        'Estás en modo Economista. En esta fila ves cómo tus decisiones cambian el PIB, el empleo y los precios. Tócala cuando quieras para ver los detalles.',
        'Gastar más o bajar impuestos anima la economía: se crea empleo, pero los precios pueden subir. Recortar gastos o subir impuestos la frena.',
        'Ahora las cuentas se corrigen solas: si la economía crece, se recauda algo más; si se frena, algo menos. Y si subes mucho un impuesto, sobre todo a quienes más ganan, parte del dinero se escapa.',
        'Si la deuda se dispara, la gente se preocupa y baja tu apoyo. Además, en Retos se abre el reto 15: Crisis. ¡Suerte, economista!',
    ]
    for i, t in enumerate(eco, 1):
        add(f'tutorial-eco-{i:02d}', f'Tutorial del modo Economista, paso {i} de {len(eco)}', t)
    imp = [
        'Estás en modo Imprevistos. Cuando hayas hecho tres cambios, llegará una noticia de última hora: una guerra, una crisis, una DANA, unos fondos europeos…',
        'Cada noticia cambia tus cuentas y tu economía. Tú eliges cómo responder entre varias opciones: piénsalo bien, porque cada una tiene sus consecuencias.',
        'Después verás qué hizo de verdad el Gobierno y si tu respuesta se parece. Solo llega una noticia por partida. ¡A gobernar!',
    ]
    for i, t in enumerate(imp, 1):
        add(f'tutorial-imp-{i:02d}', f'Tutorial del modo Imprevistos, paso {i} de {len(imp)}', t)
    # Tarjetas de los modos (portada y «Modo: … · cambiar»): mismos textos que MODOS de js/app.js
    modos = [
        ('basico', 'Básico', 'Solo las cuentas', ['Decides cuánto se gasta y cuánto se cobra de impuestos.', 'Ves al momento el déficit, la deuda dentro de 5 años y el apoyo de la gente.', 'Las cuentas son directas: si gastas 1.000 millones más, el déficit sube 1.000 millones.']),
        ('economista', 'Economista', 'Tus decisiones mueven la economía', ['Todo lo de Básico y, además, el PIB, el empleo y los precios.', 'Gastar más o bajar impuestos anima la economía; recortar o subir impuestos la frena.', 'Las cuentas se corrigen solas y los impuestos no se pueden subir sin límite.']),
        ('imprevistos', 'Imprevistos', 'Y además, pasan cosas', ['Todo lo de Economista y, además, una noticia de última hora en cada partida.', 'Son hechos reales: guerras, crisis, pandemias, DANA, fondos europeos…', 'Tú eliges cómo responder, y eso cambia tus cuentas.']),
    ]
    for k, n, lema, ideas in modos:
        add(f'modo-{k}', f'Tarjeta del modo {n} (al tocarlo)', f'Modo {n}: {lema.lower()}. ' + ' '.join(ideas))
    # Eventos: el titular de cada uno
    with open(os.path.join(DATOS, 'Eventos.csv'), encoding='utf-8') as f:
        for ev in csv.DictReader(f):
            add(f'evento-{ev["id"]}', f'Evento «{ev["nombre"]}», al salir la noticia', ev['titular_en_el_juego'])
    add('evento-parecido', 'Evento: «Esto pasó de verdad», si tu respuesta se parece a la real',
        'Esto pasó de verdad. Tu respuesta se parece a lo que hizo el Gobierno.')
    add('evento-distinto', 'Evento: «Esto pasó de verdad», si tu respuesta no se parece a la real',
        'Esto pasó de verdad. El Gobierno eligió otra opción. Mira qué hizo y por qué.')
    # Retos: el texto de cada uno al empezar
    with open(os.path.join(DATOS, 'Niveles.csv'), encoding='utf-8') as f:
        for r in csv.DictReader(f):
            add(f'reto-{r["id"]}', f'Reto {r["orden"]} «{r["nombre"]}», al empezar', f'Reto {r["orden"]}: {r["nombre"]}. {r["texto_reto"]}')
    add('reto-final-perfecto', 'Al terminar un reto con 3 estrellas', '¡Reto perfecto! Tres estrellas. Lee lo que has aprendido y sigue con el siguiente reto.')
    add('reto-final-superado', 'Al terminar un reto con 1 o 2 estrellas', '¡Reto superado! Mira qué te falta para conseguir las tres estrellas.')
    add('reto-final-intentar', 'Al terminar un reto sin estrellas', 'Todavía no lo has conseguido. Mira qué pide cada estrella y vuelve a intentarlo.')
    # Resultados: título y frase (mismos casos que Resultados en js/app.js)
    res = [
        ('sin-cambios', 'Sin cambios todavía', 'Todavía no has gobernado. Este es el presupuesto real. Cambia algo y vuelve a ver cómo te va.'),
        ('matricula', '3 objetivos', '¡Presupuesto de matrícula! Cuentas en regla y la gente contenta. ¡Así se gobierna!'),
        ('no-cuadran', 'Ningún objetivo', 'Las cuentas no cuadran. El déficit ha subido y la gente no está contenta. Prueba otra combinación.'),
        ('falta-apoyo', '2 objetivos: el déficit no sube y cumple el 3 %', 'Buen presupuesto. Cumples la regla europea del déficit. Falta convencer a más gente.'),
        ('bajar-del-3', '2 objetivos: el déficit no sube y hay apoyo', 'Buen presupuesto. Has evitado que suba el déficit y la gente está contenta. ¿Puedes bajarlo del 3 %?'),
        ('deficit-sube-poco', '2 objetivos: cumple el 3 % y hay apoyo', 'Buen presupuesto. Cumples la regla europea y la gente está contenta, aunque el déficit ha subido un poco.'),
        ('mas-apoyo', '1 objetivo: el déficit no sube', 'Presupuesto mejorable. Has evitado que suba el déficit, pero la gente no está contenta. ¿Puedes conseguir más apoyo?'),
        ('pagarlo', '1 objetivo: hay apoyo', 'Presupuesto mejorable. La gente está contenta, pero el déficit ha subido. ¿Puedes pagarlo sin perder apoyo?'),
        ('regla-sin-apoyo', '1 objetivo: cumple el 3 %', 'Presupuesto mejorable. Cumples la regla europea, pero el déficit ha subido y la gente no está contenta.'),
    ]
    for k, m, t in res:
        add(f'resultados-{k}', f'Resultados ({m})', t)
    os.makedirs(os.path.join(SON, 'voz'), exist_ok=True)
    with open(os.path.join(SON, 'voz', 'guion.csv'), 'w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['archivo', 'momento', 'texto'])
        for a, m, t in filas:
            w.writerow([a + '.mp3', m, t])
    return filas


def lista():
    def hay(carpeta):
        d = os.path.join(SON, carpeta)
        return sorted(x[:-4] for x in os.listdir(d) if x.endswith('.mp3')) if os.path.isdir(d) else []
    j = {'musica': [m for m in hay('musica') if m in MUSICA], 'voz': hay('voz')}
    with open(os.path.join(SON, 'sonidos.json'), 'w', encoding='utf-8') as f:
        json.dump(j, f, ensure_ascii=False, indent=1)
    return j


if __name__ == '__main__':
    g = guion()
    j = lista()
    faltan_voz = [a for a, _, _ in g if a not in j['voz']]
    print(f'Guion: {len(g)} frases. Voces que ya están: {len(j["voz"])}. Faltan: {len(faltan_voz)}.')
    print(f'Música que ya está: {", ".join(j["musica"]) or "ninguna"}. Faltan: {", ".join(m for m in MUSICA if m not in j["musica"]) or "ninguna"}.')
