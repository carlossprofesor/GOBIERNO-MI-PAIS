import asyncio
from playwright.async_api import async_playwright
JS=r"""async () => {
 const d = await Motor.cargar('datos/'); const J0=Motor.nuevo(d); J0.st.avanzado=true; const base={d5:J0.deuda5()}; const o={};
 for (const [n,pct] of [['crisis sin hacer nada',{}],['crisis gasto +5%',{GASTO:5}],['crisis gasto -5%',{GASTO:-5}]]) {
  const J=Motor.nuevo(d,{pct,pts:{}}); J.st.avanzado=true; const e=Economia.calcular(J,d,base,{recesion:true, shock:-0.03*d.pib});
  o[n]={pib:+e.dPIBpct.toFixed(2), empleos:Math.round(e.empleos), paro1:Math.round(e.paro1), def1:+e.def1.toFixed(2), deuda5:+e.d5[5].pct.toFixed(1), ipc:+e.ipc.toFixed(2)}; }
 return o; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        for k,v in (await pg.evaluate(JS)).items(): print(k, v)
        await b.close()
asyncio.run(main())
