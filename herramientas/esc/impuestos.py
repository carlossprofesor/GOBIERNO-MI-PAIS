import asyncio, sys
from playwright.async_api import async_playwright
ESC=[("IRPF tramo 1 −2 pts",{},{"I01.T1":-2}),("IRPF tramo 3 +2 pts",{},{"I01.T3":2}),("IRPF tramo 5 +3 pts",{},{"I01.T5":3}),("IRPF tramo 6 +5 pts",{},{"I01.T6":5}),("IRPF ahorro +5 pts",{},{"I01.TAH":5}),
     ("Sociedades +5 pts",{},{"I01.IS":5}),("Sociedades −5 pts",{},{"I01.IS":-5}),("Sociedades −10 pts",{},{"I01.IS":-10}),("IVA general +2 pts",{},{"I02.T21":2}),("Cotiz. empresa +1 pt",{},{"I04.EMP":1}),("Cuota autónomos +1 pt",{},{"I04.AUT":1}),("Especiales +20 %",{"I02.ESP":20},{}),("Patrimonio +50 %",{"I03.PATR":50},{})]
JS=r"""async (esc) => {
 const d = await Motor.cargar('datos/'); const out=[];
 const B=Motor.nuevo(d); const I0=B.cuentas().I;
 for (const [n,pct,pts] of esc) { const r={n};
   for (const av of [false,true]) { const J=Motor.nuevo(d,{pct,pts}); J.st.avanzado=av; r[av?'eco':'bas']=J.cuentas().I-I0; if(av) r.eco5=r.eco+J.socPendiente(); }
   out.push(r); }
 return out; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        for r in await pg.evaluate(JS, ESC):
            print(f"{r['n']:24s} Básico {r['bas']:+9.0f} M | Economista {r['eco']:+9.0f} M | se escapa {100*(1-r['eco']/r['bas']):5.1f} % (año 5: {100*(1-r['eco5']/r['bas']):5.1f} %)")
        await b.close()
asyncio.run(main())
