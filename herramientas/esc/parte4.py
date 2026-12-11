import asyncio, json
from playwright.async_api import async_playwright
ESC=[("Sanidad +10 %",{"pct":{"F07":10}}),("Paro +20 %",{"pct":{"F10.5":20}}),("IVA general +2 puntos",{"pts":{"I02.T21":2}}),("Todo el gasto −5 %",{"pct":{"GASTO":-5}}),("Todo el gasto +10 %",{"pct":{"GASTO":10}}),("(sin cambios)",{})]
JS=r"""async (esc) => {
 const d = await Motor.cargar('datos/'); const J0=Motor.nuevo(d); J0.st.avanzado=true; const base={d5:J0.deuda5()}; const out=[];
 const e0=Economia.calcular(J0,d,base,{});
 for (const [n,s] of esc) { const J=Motor.nuevo(d,{pct:s.pct||{},pts:s.pts||{}}); J.st.avanzado=true; const e=Economia.calcular(J,d,base,{});
   out.push({n, pib:d.pib, dG:J.cuentas().G-J0.cuentas().G, dPIB1:e.dPIB1, personal:e.personal, directos:e.directos, empleos:e.empleos, paro1:e.paro1, ipcDem:e.ipcDem, ipcImp:e.ipcImp, ipc:e.ipc, bce:e.tipoBCE*100, def1:e.def1, def1base:e0.def1,
     anios:e.anios.map(a=>({paro:+a.paro.toFixed(0), pens:+a.pens.toFixed(0), emp:Math.round(a.empleos), int:+(a.interes-0).toFixed(0), def:+a.def.toFixed(2)})), deuda5:e.d5[5].pct, ocupados:e.ocupados}); }
 return out; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        r=await pg.evaluate(JS, ESC); json.dump(r,open('/tmp/esc/parte4.json','w'),ensure_ascii=False,indent=1)
        for x in r:
            print(f"== {x['n']}: gasto {x['dG']:.0f} M | ΔPIB1 {x['dPIB1']:.0f} M | personal {x['personal']:.0f} M → directos {x['directos']:.0f} | empleos1 {x['empleos']:.0f} | paro1 {x['paro1']:.0f} M | IPC dem {x['ipcDem']:.3f} imp {x['ipcImp']:.3f} | BCE +{x['bce']:.3f} pp | déficit1 {x['def1']:.2f} (base {x['def1base']:.2f}) | deuda5 {x['deuda5']:.1f}")
            for i,a in enumerate(x['anios']): print(f"   año {i+1}: empleos {a['emp']:>8} paro {a['paro']:>6} M  pensiones {a['pens']:>5} M  intereses {a['int']} M  déficit {a['def']}")
        print("PIB", r[0]['pib'], "ocupados", r[0]['ocupados'])
        await b.close()
asyncio.run(main())
