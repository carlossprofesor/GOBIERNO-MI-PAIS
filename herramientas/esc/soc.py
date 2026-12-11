import asyncio
from playwright.async_api import async_playwright
JS=r"""async () => { const d=await Motor.cargar('datos/'); const o=[];
 for (const pts of [5,-5,-10]) { const J=Motor.nuevo(d,{pct:{},pts:{'I01.IS':pts}}); J.st.avanzado=true; const J0=Motor.nuevo(d);
   const r=Economia.calcular(J,d,{d5:J0.deuda5()},{}); o.push([pts, J.socPendiente(), r.anios.map(a=>Math.round(a.soc))]); }
 const Jb=Motor.nuevo(d,{pct:{},pts:{'I01.IS':5}}); o.push(['basico',Jb.socPendiente()]); return o; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        for r in await pg.evaluate(JS): print(r)
        await b.close()
asyncio.run(main())
