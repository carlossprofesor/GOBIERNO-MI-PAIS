import asyncio
from playwright.async_api import async_playwright
# Simula la noticia con abs como la app (aprox.): pasa abs y shock a mano
CASOS=[("E06 pandemia fuerte, opción 1 (ERTE)", {"F10.5":0.35,"F04.1":0.15,"F07":0.1}, -0.4, 9),
       ("E07 DANA media, opción 1", {"F04.1":1}, 0, 0.35),
       ("E05 crisis financiera media, rescate", {"F04.1":1}, 0, 4),
       ("E10 fondos UE medio, opción 1", {"F04":0.7,"F05":0.3,"I05.UE":1}, 0, 1),
       ("E04 BCE medio", {"INT":1}, 0, 0.8)]
JS=r"""async ([casos]) => { const d=await Motor.cargar('datos/'); const J0=Motor.nuevo(d); const c0=J0.cuentas(); const base={c:c0,d5:J0.deuda5(c0)}; const o=[];
 for (const [n,abs,pibf,pct] of casos) { const imp=pct/100*d.pib; const r={n};
   for (const flag of [0,1]) { d.par.P_EVENTOS_UN_ANIO=flag;
     for (const av of [false,true]) { const J=Motor.nuevo(d,{pct:{},pts:{}}); J.st.avanzado=av; for (const k in abs) J.st.abs[k]=abs[k]*imp;
       const key=(flag?'temp':'perm')+(av?'E':'B');
       if (av) { const e=Economia.calcular(J,d,base,{shock: pibf*imp/d.par.P_T}); r[key]=[e.def1.toFixed(1), e.def5.toFixed(1), e.d5[5].pct.toFixed(1)]; }
       else { const c=J.cuentas(); const d5=J.deuda5(c); r[key]=[c.def.toFixed(1), '-', d5[5].pct.toFixed(1)]; } } }
   o.push(r); }
 return o; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1000)
        for r in await pg.evaluate(JS,[CASOS]): print(r)
        await b.close()
asyncio.run(main())
