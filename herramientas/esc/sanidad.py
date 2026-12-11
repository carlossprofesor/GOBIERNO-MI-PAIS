import asyncio, json
from playwright.async_api import async_playwright
JS=r"""async () => { const d=await Motor.cargar('datos/'); const J0=Motor.nuevo(d); const c0=J0.cuentas(); const base={c:c0,d5:J0.deuda5(c0)};
 const run=(s,opc,av=true)=>{ const J=Motor.nuevo(d,s); J.st.avanzado=av; const e=Economia.calcular(J,d,base,opc||{}); const ap=J.apoyo(e.def1);
   const bad=JSON.stringify(e,(k,v)=>typeof v==='number'&&!isFinite(v)?'NOFINITO':v).includes('NOFINITO');
   return {pib:+e.dPIBpct.toFixed(3), def1:+e.def1.toFixed(3), def5:+e.def5.toFixed(3), deuda:+e.d5[5].pct.toFixed(2), emp:Math.round(e.empleos), emp5:Math.round(e.anios[4].empleos), pib5:+e.anios[4].dPIBpct.toFixed(3), ap:+ap.total.toFixed(2), ipc:+e.ipc.toFixed(3), bad}; };
 const o={};
 o.cero=run({pct:{},pts:{}}); o.ceroAp=J0.apoyo().total;
 o.g5=run({pct:{GASTO:5},pts:{}}); o.gm5=run({pct:{GASTO:-5},pts:{}});
 o.neutro=run({pct:{F07:3.58},pts:{'I02.T21':1}});
 o.idi=run({pct:{'F01.4':100},pts:{}});
 o.extremo1=run({pct:{GASTO:-100},pts:{}}); o.extremo2=run({pct:{GASTO:100,INGRESO:-100},pts:{}});
 o.tramos=run({pct:{},pts:{'I01.T6':40,'I01.TAH':40,'I01.IS':40,'I02.T21':30}});
 o.bajadas=run({pct:{},pts:{'I01.T1':-19,'I01.IS':-25,'I02.T21':-21}});
 o.crisisNada=run({pct:{},pts:{}},{recesion:true,shock:-0.03*d.pib});
 o.basicoTramos=run({pct:{},pts:{'I01.T6':40}},{},false);
 return o; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1000)
        for k,v in (await pg.evaluate(JS)).items(): print(k, v)
        await b.close()
asyncio.run(main())
