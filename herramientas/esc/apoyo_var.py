import asyncio, json
from playwright.async_api import async_playwright
exec(open('/tmp/esc/apoyo.py').read().split('JS =')[0].split('from playwright.async_api import async_playwright')[1])
VAR=[("Ahora",{}),("B: umbral 0,1 · castigo crece (1 %)",{"P_APOYO_PERDIDA_GRANDE":1}),("C: umbral 0,25 · castigo crece (1 %)",{"P_APOYO_UMBRAL":.25,"P_APOYO_PERDIDA_GRANDE":1}),("D: umbral 0,25 · castigo crece (1,5 %)",{"P_APOYO_UMBRAL":.25,"P_APOYO_PERDIDA_GRANDE":1.5}),("Lineal (como al principio)",{"P_APOYO_UMBRAL":0,"P_APOYO_TOPE":0,"P_APOYO_IMPUESTOS":1,"P_APOYO_RECORTES":1})]
JS=r"""async ([esc,vars]) => { const d=await Motor.cargar('datos/'); const base={...d.par}; const out={};
 for (const [vn,vp] of vars) { d.par={...base,...vp}; out[vn]=esc.map(([n,s])=>{ const J=Motor.nuevo(d,{pct:s.pct||{},pts:s.pts||{}}); const ap=J.apoyo();
   const mn=Math.min(...ap.prin.map(g=>g.sat)); return [ap.total, mn, Math.max(...ap.prin.map(g=>g.relI)), Math.min(...ap.prin.map(g=>g.relI))]; }); }
 return out; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        o=await pg.evaluate(JS,[ESC,VAR])
        print(f"{'':30s}"+"".join(f"{v[0][:6]:>8s}" for v in VAR))
        for i,(n,_) in enumerate(ESC):
            print(f"{n:30s}"+"".join(f"{o[v[0]][i][0]:8.1f}" for v in VAR), f"   impuestos por grupo {o['Ahora'][i][3]:.2f}…{o['Ahora'][i][2]:.2f} % ingreso")
        await b.close()
asyncio.run(main())
