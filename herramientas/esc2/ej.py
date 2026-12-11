import asyncio, json
from playwright.async_api import async_playwright
JS=r"""async (casos) => { const out=[];
 for (const k of [0,1,2,3]) { const d = await Motor.cargar('datos/'); d.par.P_FUNC_MULT=k; d.par.P_FUNC_UMBRAL=.25;
   for (const [n,pct] of casos) { const J=Motor.nuevo(d,{pct,pts:{}}); out.push([k,n,+J.apoyo().total.toFixed(1)]); } }
 return out; }"""
P=['F10.2.JUB','F10.2.CLPAS','F10.2.MIN','F10.2.NOCONT','F10.3.VIUD','F10.3.ORF','F10.3.FAM','F10.1.IP','F10.1.NOCONT']
casos=[('sin cambios',{}),('Ministerios -20%',{'F01.1.OTROS':-20}),('Ministerios -50%',{'F01.1.OTROS':-50}),('Ministerios -90%',{'F01.1.OTROS':-90}),
('Servicios comunes -90%',{'F01.3':-90}),('Ejército -60%',{'F02.1':-60}),('Basuras -50%',{'F05.1':-50}),('Policía -50%',{'F03.1':-50}),
('Pensiones -30%',{p:-30 for p in P}),('Senado, TCU, CGPJ -100%',{'F01.1.CORTES.SENADO':-100,'F01.1.TCU':-100,'F03.3.CGPJ':-100}),
('Truco: minist -90, serv.com -90 y colegios+centros salud +40%',{'F01.1.OTROS':-90,'F01.3':-90,'F09.1':40,'F07.2':40})]
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8766/index.html"); await pg.wait_for_timeout(1200)
    r=await pg.evaluate(JS,casos); await b.close()
  t={}
  for k,n,a in r: t.setdefault(n,{})[k]=a
  for n,v in t.items(): print(f"{n:62s}", ' '.join(f"k{k}={v[k]:5.1f}" for k in v))
asyncio.run(main())
