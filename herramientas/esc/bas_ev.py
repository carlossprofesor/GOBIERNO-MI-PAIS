import asyncio
from playwright.async_api import async_playwright
JS=r"""async () => { const d=await Motor.cargar('datos/'); const imp=0.09*d.pib; const o={};
 for (const pers of [false,true]) { const J=Motor.nuevo(d,{pct:{},pts:{}}); J.st.abs={INGRESO:-0.4*imp,'F10.5':0.35*imp,'F04.1':0.15*imp,F07:0.1*imp}; J.st.absPersiste=pers;
   const c=J.cuentas(); o[pers?'crisis':'un_anio']=[c.def.toFixed(1), J.deuda5(c).map(x=>x.pct.toFixed(1)).join(' ')]; }
 return o; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1000)
        print(await pg.evaluate(JS)); await b.close()
asyncio.run(main())
