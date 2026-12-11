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
    casos += [
      ('solo bono x2', {'F10.6.BAJ':100}, eco),
      ('bono x2 + carreteras -200', {'F10.6.BAJ':100, 'F04.5.INV': -200/10763*100}, eco),
      ('bono x4 (+600)', {'F10.6.BAJ':300}, eco),
      ('bono x4 + carreteras -600', {'F10.6.BAJ':300, 'F04.5.INV': -600/10763*100}, eco),
      ('bono x2 + todas ayudas vivienda x2 (+657)', {'F10.6':100}, eco),
    ]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1500)
        for r in await pg.evaluate(JS, casos): print(r)
        await b.close()
asyncio.run(main())
