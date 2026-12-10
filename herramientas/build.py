# © 2026 Carlos Sánchez Criado · Gobierno mi país · Licencia PolyForm Noncommercial 1.0.0 (ver LICENCIA.md)
import csv, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from fuentes import SRC
from partidas import P
from desgloses import D
from resto import GENERAL_HEAD, GENERAL, GRUPOS_HEAD, GRUPOS, GRUPOS_FUENTE, PARAM_HEAD, PARAM
from mitos import MITOS_HEAD, MITOS
from niveles import NIVELES_HEAD, NIVELES
from eventos import EVENTOS_HEAD, EVENTOS

OUT = os.path.join(os.path.dirname(__file__), "..", "datos", "2024")

def src(s):
    if isinstance(s, tuple):
        return s
    return SRC[s]

def num(x):
    if x is None:
        return ""
    if isinstance(x, float):
        return ("%.6f" % x).rstrip("0").rstrip(".")
    return str(x)

def write(name, head, rows):
    with open(os.path.join(OUT, name), "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, quoting=csv.QUOTE_MINIMAL)
        w.writerow(head)
        for r in rows:
            w.writerow(["" if v is None else v for v in r])

# Partidas
ph = ["id","id_padre","nombre","importe","año","fuente","enlace","que_es","beneficiarios","sinonimos","grupos_afectados","provisional","nombre_oficial"]
prow = []
ids = set()
for (i, pa, n, imp, an, s, q, b, syn, g, prov, of) in P:
    assert i not in ids, i
    ids.add(i)
    f, e = src(s)
    prow.append([i, pa or "", n, num(imp), an, f, e or "", q, b or "", syn, g, prov, of])
write("Partidas.csv", ph, prow)

# Comprobación de que las hijas suman la madre
by = {r[0]: float(r[3]) for r in prow}
kids = {}
for r in prow:
    if r[1]:
        kids.setdefault(r[1], []).append(r[0])
bad = []
for m, ks in kids.items():
    s = sum(by[k] for k in ks)
    if abs(s - by[m]) > 0.01:
        bad.append((m, by[m], round(s, 3)))
print("Partidas:", len(prow), "filas. Sumas que no cuadran:", bad or "ninguna")

# Desgloses
dh = ["id","id_partida","tipo","nombre","importe","año","fuente","enlace","que_es","beneficiarios","nombre_oficial","tipo_impositivo"]
drow = []
for (i, pa, t, n, imp, an, s, q, b, of, ti) in D:
    f, e = src(s)
    drow.append([i, pa, t, n, num(imp), an, f, e or "", q or "", b or "", of, num(ti)])
    assert pa in ids, ("padre desconocido", i, pa)
write("Desgloses.csv", dh, drow)
print("Desgloses:", len(drow), "filas")

# General
grow = []
for (i, n, u, vals, (f, e)) in GENERAL:
    grow.append([i, n, u] + [num(v) for v in vals] + [f, e])
write("General.csv", GENERAL_HEAD, grow)

# Grupos
write("Grupos.csv", GRUPOS_HEAD + ["fuente","enlace"], [list(g) + list(GRUPOS_FUENTE) for g in GRUPOS])

# Parámetros
write("Parametros.csv", PARAM_HEAD, [[r[0], r[1], num(r[2]), r[3], r[4], r[5], r[6]] for r in PARAM])

# Mitos
mrow = []
for (i, t, o, rea, c, dk, pr, bu, an, (f, e)) in MITOS:
    for p in pr.split(";"):
        assert p.strip() in ids, ("mito con partida desconocida", i, p)
    mrow.append([i, t, o, rea, num(c), dk, pr, bu, an, f, e])
write("Mitos.csv", MITOS_HEAD, mrow)

# Niveles: comprobar que las partidas que se nombran existen
import re
grupos_esp = {"TODO", "INGRESO", "GASTO", "PENSIONES"}
tram = {r[0] for r in D}
for n in NIVELES:
    for campo in (n[6], n[7], n[8], n[9], n[10]):
        for m in re.findall(r"\b([FI][0-9]{2}(?:\.[A-Z0-9]+)*|INT)\b", campo or ""):
            assert m in ids or m in tram or m in grupos_esp, ("nivel con partida desconocida", n[0], m)
for e in EVENTOS:
    for campo in e[16:23]:
        for m in re.findall(r"\b(?:gasto|ingreso) ([A-Z][A-Z0-9.]*)", campo or ""):
            assert m in ids, ("evento con partida desconocida", e[0], m)
# la columna «imagen» no está en la hoja: el nombre de la ilustración se pone en la app
write("Eventos.csv", EVENTOS_HEAD[:-1], [[num(v) if isinstance(v, float) else ("" if v is None else v) for v in e[:-1]] for e in EVENTOS])
write("Niveles.csv", NIVELES_HEAD, [[num(v) if isinstance(v, float) else v for v in n] for n in NIVELES])

with open(os.path.join(OUT, "..", "indice.json"), "w", encoding="utf-8") as f:
    json.dump({"años": [2024], "por_defecto": 2024,
               "archivos": ["Partidas", "Desgloses", "General", "Grupos", "Parametros", "Mitos", "Niveles", "Eventos"]},
              f, ensure_ascii=False, indent=1)
print("Listo")
