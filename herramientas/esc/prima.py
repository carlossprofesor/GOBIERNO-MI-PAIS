import asyncio
from playwright.async_api import async_playwright
JS=r"""async () => {
 const d = await Motor.cargar('datos/'); const J0 = Motor.nuevo(d); J0.st.avanzado=true;
 const base={d5:J0.deuda5()}; const out={};
 for (const g of [0,10,20]) { const J=Motor.nuevo(d,{pct:g?{GASTO:g}:{},pts:{}}); J.st.avanzado=true; const e=Economia.calcular(J,d,base,{});
   out[g]={kEst:e.kEst, bruto:e.bruto/d.pib*100, pol:e.politica/d.pib*100, prima:e.anios.map(a=>+a.prima.toFixed(2)), interes5:e.anios[4].interes, deuda:e.d5.map(x=>+x.pct.toFixed(1))}; }
 return out; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        r=await pg.evaluate(JS)
        for k,v in r.items(): print(k, v)
        await b.close()
asyncio.run(main())
