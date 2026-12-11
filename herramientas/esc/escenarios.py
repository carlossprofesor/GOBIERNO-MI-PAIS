import asyncio, json, sys
from playwright.async_api import async_playwright
ESC = [
 ("Sanidad +10 %", {"pct":{"F07":10}}),
 ("Educación +10 %", {"pct":{"F09":10}}),
 ("Pensiones +5 %", {"pct":{"F10.2":5}}),
 ("Paro +20 %", {"pct":{"F10.5":20}}),
 ("Obras de transporte +50 %", {"pct":{"F04.5.INV":50}}),
 ("Investigación básica +50 %", {"pct":{"F01.4":50}}),
 ("Defensa +50 %", {"pct":{"F02":50}}),
 ("IVA general +2 puntos", {"pts":{"I02.T21":2}}),
 ("IRPF tramo más alto +5 puntos", {"pts":{"I01.T6":5}}),
 ("Sociedades +5 puntos", {"pts":{"I01.IS":5}}),
 ("Todo el gasto −5 %", {"pct":{"GASTO":-5}}),
 ("Todo el gasto +10 %", {"pct":{"GASTO":10}}),
 ("Todo el gasto +20 %", {"pct":{"GASTO":20}}),
]
JS = r"""async (esc) => {
  const d = await Motor.cargar('datos/');
  const J0 = Motor.nuevo(d); J0.st.avanzado = true;
  const base = { d5: J0.deuda5(), c: J0.cuentas(), ap: J0.apoyo() };
  const out = [];
  for (const [nom, s] of esc) {
    const r = {};
    for (const modo of ['basico','avanzado']) {
      const J = Motor.nuevo(d, { pct: s.pct || {}, pts: s.pts || {} }); J.st.avanzado = modo !== 'basico';
      const c = J.cuentas(), d5 = J.deuda5(c), ap = J.apoyo();
      if (modo === 'basico') r.basico = { def: c.def, deuda: d5[d5.length-1].pct, apoyo: ap.total, saldo: c.saldo };
      else {
        const eco = Economia.calcular(J, d, base, {});
        const pen = eco.pen.length ? eco.pen[eco.pen.length-1] : 0;
        r.eco = { def: eco.def1, deuda: eco.d5[eco.d5.length-1].pct, apoyo: J.apoyo(eco.def1).total - pen, pib: eco.dPIBpct, empleos: eco.empleos, ipc: eco.ipc, cambio: c.saldo - base.c.saldo };
      }
    }
    out.push([nom, r]);
  }
  return out;
}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page()
        await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1500)
        res = await pg.evaluate(JS, ESC)
        json.dump(res, open(sys.argv[1],'w'), ensure_ascii=False, indent=1)
        for nom, r in res:
            e=r['eco']; print(f"{nom:32s} PIB {e['pib']:+.2f}%  empleo {e['empleos']:+9.0f}  IPC {e['ipc']:+.2f}  déficit {e['def']:.2f}  deuda5 {e['deuda']:.1f}  apoyo {e['apoyo']:.1f} | básico déf {r['basico']['def']:.2f} apoyo {r['basico']['apoyo']:.1f}")
        await b.close()
asyncio.run(main())
