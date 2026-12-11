import asyncio
from playwright.async_api import async_playwright
JS=r"""async () => {
 const d = await Motor.cargar('datos/'); const J0=Motor.nuevo(d); J0.st.avanzado=true; const base={d5:J0.deuda5()}; const o={};
 for (const [n,pct] of [['nada',{}],['+5%',{GASTO:5}],['-5%',{GASTO:-5}]]) {
  const J=Motor.nuevo(d,{pct,pts:{}}); J.st.avanzado=true; const e=Economia.calcular(J,d,base,{recesion:true, shock:-0.03*d.pib});
  o[n]=e.anios.map(a=>[+a.dPIBpct.toFixed(2), +(a.cicatriz/d.pib*100).toFixed(2), +a.def.toFixed(2)]).concat([e.d5.map(x=>+x.pct.toFixed(1))]); }
 return o; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        for k,v in (await pg.evaluate(JS)).items(): print(k, v)
        await b.close()
asyncio.run(main())
