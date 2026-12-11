import asyncio
from playwright.async_api import async_playwright
JS=r"""async () => { const d=await Motor.cargar('datos/'); const J0=Motor.nuevo(d); const c0=J0.cuentas(); const base={c:c0,d5:J0.deuda5(c0)}; const o=[];
 for (const s of [{pct:{},pts:{}},{pct:{F07:10,'F04.5.INV':50,'I03.PATR':50},pts:{'I01.T6':5,'I02.T21':1,'I01.IS':3}},{pct:{F07:10},pts:{}}]) {
  const J=Motor.nuevo(d,s); J.st.avanzado=true; const e=Economia.calcular(J,d,base,{}); const Jb=Motor.nuevo(d,s);
  o.push([e.def1.toFixed(2), e.anios.map(a=>a.def.toFixed(2)).join(' '), Jb.cuentas().def.toFixed(2), Jb.deuda5(Jb.cuentas()).map(x=>x.pct.toFixed(1)).join(' ')]); }
 return o; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1000)
        for r in await pg.evaluate(JS): print(r)
        await b.close()
asyncio.run(main())
