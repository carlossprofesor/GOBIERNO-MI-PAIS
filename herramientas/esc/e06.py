import asyncio
from playwright.async_api import async_playwright
JS=r"""async () => { const d=await Motor.cargar('datos/'); const J0=Motor.nuevo(d); const c0=J0.cuentas(); const base={c:c0,d5:J0.deuda5(c0)}; const o=[];
 for (const pct of [0.5,1,2,3]) { const imp=pct/100*d.pib; const shock=-0.4*imp/d.par.P_T;
   const J=Motor.nuevo(d,{pct:{},pts:{}}); J.st.avanzado=true; const e=Economia.calcular(J,d,base,{shock});
   o.push([pct, Math.round(imp), Math.round(-e.paro1), Math.round(0.1*imp), Math.round(e.empleos1)]); }
 return o; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1000)
        for r in await pg.evaluate(JS): print('impacto %PIB',r[0],'impacto M',r[1],'paro automático del modelo M',r[2],'gasto F10.5 del evento M',r[3],'empleos',r[4])
        await b.close()
asyncio.run(main())
