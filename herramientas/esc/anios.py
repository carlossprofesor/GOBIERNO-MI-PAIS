import asyncio
from playwright.async_api import async_playwright
ESC=[("Sanidad +10 %",{"F07":10}),("Obras de transporte +50 %",{"F04.5.INV":50}),("Investigación +50 %",{"F01.4":50,"F04.8":50,"F07.5":50,"F09.7":50}),("Educación +10 %",{"F09":10}),("Pensiones +5 %",{"F10.2":5})]
JS=r"""async (esc) => {
 const d = await Motor.cargar('datos/'); const J0 = Motor.nuevo(d); J0.st.avanzado=true; const base={d5:J0.deuda5()}; const out=[];
 for (const [n,pct] of esc) { const J=Motor.nuevo(d,{pct,pts:{}}); J.st.avanzado=true; const e=Economia.calcular(J,d,base,{});
   const eur = J.cuentas().G - J0.cuentas().G;
   out.push([n, eur, e.anios.map(a=>+(a.dPIB/1000).toFixed(1)), e.anios.map(a=>+a.def.toFixed(2)), +e.d5[5].pct.toFixed(1)]); }
 const b=Economia.calcular(J0,d,base,{}); out.push(['(presupuesto real)',0,b.anios.map(a=>0),b.anios.map(a=>+a.def.toFixed(2)),+b.d5[5].pct.toFixed(1)]);
 return out; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        for r in await pg.evaluate(JS, ESC): print(f"{r[0]:28s} gasto {r[1]/1000:6.1f} mil M | PIB extra (mil M) años 1-5 {r[2]} | déficit {r[3]} | deuda5 {r[4]}")
        await b.close()
asyncio.run(main())
