import asyncio, json
from playwright.async_api import async_playwright
JS = r"""async (casos) => {
  const d = await Motor.cargar('datos/'); const out = [];
  for (const [nombre, pct, eco] of casos) {
    const J0 = Motor.nuevo(d); J0.st.avanzado = eco; const c0 = J0.cuentas(); const base = { c: c0, d5: J0.deuda5(c0) };
    const J = Motor.nuevo(d, { pct, pts: {} }); J.st.avanzado = eco;
    let c = J.cuentas(), ap = J.apoyo(), def = c.def;
    if (eco) { const e = Economia.calcular(J, d, base, {}); ap = J.apoyo(e.def1); def = e.def1; }
    const jov = ap.capas ? ap.capas.find(x => x.id === 'jovenes') : null;
    out.push({ nombre, eco, apoyo: +ap.total.toFixed(2), def: +def.toFixed(3), def0: +c0.def.toFixed(3), jov: jov ? +jov.sat.toFixed(2) : null });
  }
  return out;
}"""
casos = []
for eco in (False, True):
    for pid, imp, nom in [('F04.5.INV',10763,'carreteras'),('F01.1.ALTOSCARGOS',85.429,'altos cargos'),('F10.2.JUB',None,'jubilación'),('F07',102942,'sanidad'),('F09',65862,'educación'),('F10.5',24077,'paro'),('F10.4',15294,'familias con hijos'),('F06.1',2756,'construcción viviendas')]:
        if imp is None: continue
        casos.append(('bono x2 + '+nom+' -200', {'F10.6.BAJ':100, pid: max(-100,-200/imp*100)}, eco))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1500)
        for r in await pg.evaluate(JS, casos): print(r)
        await b.close()
asyncio.run(main())
