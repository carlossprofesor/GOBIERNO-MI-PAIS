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
        'Tu partida se guarda sola en este dispositivo: si cierras y vuelves, sigue donde la dejaste. Para seguirla en otro ordenador o entregarla, en Resultados tienes «Guardar copia de la partida», «Cargar una copia» y el informe en PDF.',
        'Toca cualquier partida para verla y cambiarla con los botones o la barra. Abajo tienes los ingresos, los retos y tus resultados. ¡A gobernar!',
    ]
    for i, t in enumerate(tuto, 1):
        add(f'tutorial-{i:02d}', f'Tutorial, paso {i} de {len(tuto)}', t)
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
