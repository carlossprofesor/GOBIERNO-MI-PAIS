import asyncio, sys
from playwright.async_api import async_playwright
JS=r"""async () => { const d=await Motor.cargar('datos/'); const o={};
 for (const av of [false,true]) { const res=[];
   for (const [a,b] of [[1,1],[2,0],[0,2],[2,2],[3,3],[5,5],[0,5],[0,3]]) { const J=Motor.nuevo(d,{pct:{},pts:{'I01.T6':a,'I01.TAH':b}}); J.st.avanzado=av; res.push([a,b,Math.round(J.efReal('INGRESO')-d.P.INGRESO.imp)]); }
   o[av?'eco':'bas']=res; }
 // crisis
 const J0=Motor.nuevo(d); J0.st.avanzado=true; const c0=J0.cuentas(); const base={c:c0,d5:J0.deuda5(c0)}; const cr=[];
 for (const [n,g] of [['nada',0],['recorte -5',-5],['estimulo +5',5],['recorte -10',-10]]) { const J=Motor.nuevo(d,{pct:g?{GASTO:g}:{},pts:{}}); J.st.avanzado=true;
   const e=Economia.calcular(J,d,base,{recesion:true,shock:-0.03*d.pib}); cr.push([n, +e.def1.toFixed(2), +e.def5.toFixed(2), +e.d5[e.d5.length-1].pct.toFixed(1)]); }
 o.crisis=cr; return o; }"""
async def main(port):
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto(f"http://localhost:{port}/index.html"); await pg.wait_for_timeout(1200)
        print(await pg.evaluate(JS)); await b.close()
asyncio.run(main(sys.argv[1]))
