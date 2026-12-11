import asyncio, sys
from playwright.async_api import async_playwright
JS=r"""async () => { const d=await Motor.cargar('datos/'); const J0=Motor.nuevo(d); J0.st.avanzado=true; const c0=J0.cuentas(); const base={c:c0,d5:J0.deuda5(c0)}; const cr=[];
 for (const [n,g] of [['nada',0],['recorte -5',-5],['recorte -3',-3],['estimulo +3',3],['estimulo +5',5]]) { const J=Motor.nuevo(d,{pct:g?{GASTO:g}:{},pts:{}}); J.st.avanzado=true;
   const e=Economia.calcular(J,d,base,{recesion:true,shock:-0.03*d.pib}); const ap=J.apoyo(); const pen=e.pen[e.pen.length-1]||0;
   cr.push([n, +e.def5.toFixed(2), +e.d5[e.d5.length-1].pct.toFixed(1), Math.round(e.anios[4].empleos), +e.anios[4].dPIBpct.toFixed(2), +(ap.total-pen).toFixed(1)]); }
 const r={crisis:cr};
 const J=Motor.nuevo(d,{pct:{'F10.6.BAJ':100},pts:{}}); r.n04=[J.apoyo().total, J.cuentas().def-c0.def, d.P['F10.6.BAJ'].imp];
 return r; }"""
async def main(port):
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto(f"http://localhost:{port}/index.html"); await pg.wait_for_timeout(1200)
        print(await pg.evaluate(JS)); await b.close()
asyncio.run(main(sys.argv[1]))
