import asyncio, json, sys
from playwright.async_api import async_playwright
ESC = [
 ("Sanidad +1 %", {"pct":{"F07":1}}),
 ("Sanidad +10 %", {"pct":{"F07":10}}),
 ("Pensiones +5 %", {"pct":{"F10.2":5}}),
 ("Pensiones −5 %", {"pct":{"F10.2":-5}}),
 ("Todo el gasto −5 %", {"pct":{"GASTO":-5}}),
 ("Todo el gasto −20 %", {"pct":{"GASTO":-20}}),
 ("Todo el gasto +10 %", {"pct":{"GASTO":10}}),
 ("Todo el gasto +20 %", {"pct":{"GASTO":20}}),
 ("IVA general +1 punto", {"pts":{"I02.T21":1}}),
 ("IVA general +2 puntos", {"pts":{"I02.T21":2}}),
 ("IVA general −2 puntos", {"pts":{"I02.T21":-2}}),
 ("IRPF tramos 1-3 +2", {"pts":{"I01.T1":2,"I01.T2":2,"I01.T3":2}}),
 ("IRPF tramos 1-3 −2", {"pts":{"I01.T1":-2,"I01.T2":-2,"I01.T3":-2}}),
 ("IRPF tramo más alto +5", {"pts":{"I01.T6":5}}),
 ("IVA +2 y sanidad +10 %", {"pct":{"F07":10},"pts":{"I02.T21":2}}),
 ("IVA +4 y todo el gasto +5 %", {"pct":{"GASTO":5},"pts":{"I02.T21":4}}),
]
JS = r"""async (esc) => {
  const d = await Motor.cargar('datos/'); const out = [];
  for (const [nom, s] of esc) { const r = {n: nom};
    for (const av of [false, true]) { const J = Motor.nuevo(d, { pct: s.pct || {}, pts: s.pts || {} }); J.st.avanzado = av;
      const ap = J.apoyo(); r[av?'eco':'bas'] = ap.total; if (!av) { r.min = Math.min(...ap.prin.map(g=>g.sat)); r.max = Math.max(...ap.prin.map(g=>g.sat)); r.pen = ap.penal; } }
    out.push(r); }
  return out; }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        res = await pg.evaluate(JS, ESC)
        for r in res: print(f"{r['n']:30s} Básico {r['bas']:5.1f}  Economista {r['eco']:5.1f}  (grupos {r['min']:5.1f}-{r['max']:5.1f}, castigo déficit {r['pen']:4.1f})")
        if len(sys.argv)>1: json.dump(res, open(sys.argv[1],'w'))
        await b.close()
asyncio.run(main())
