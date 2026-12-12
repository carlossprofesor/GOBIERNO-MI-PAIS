import asyncio
from playwright.async_api import async_playwright
JS=r"""async ([casos, ks]) => { const out=[]; for (const k of ks) { const d = await Motor.cargar('datos/'); if (k!==null) d.par.P_SOLID=k;
 for (const [n,pct] of casos) { const J=Motor.nuevo(d,{pct,pts:{}}); out.push([n,k,+J.apoyo().total.toFixed(1)]); } } return out; }"""
casos=[('No contributivas −50 %',{'F10.2.NOCONT':-50,'F10.1.NOCONT':-50}),('No contributivas +20 %',{'F10.2.NOCONT':20,'F10.1.NOCONT':20}),
('Ingreso Mínimo Vital −50 %',{'F10.7.IMV':-50}),('Ingreso Mínimo Vital +20 %',{'F10.7.IMV':20}),
('Dependencia −20 %',{'F10.1.OTROS':-20}),('Dependencia +20 %',{'F10.1.OTROS':20}),
('Bono Alquiler Joven ×2',{'F10.6.BAJ':100}),('Permisos por nacimiento +20 %',{'F10.4.NAC':20}),('Orfandad −50 %',{'F10.3.ORF':-50}),
('Ministerios −50 %',{'F01.1.OTROS':-50}),('Truco',{'F01.1.OTROS':-90,'F01.3':-90,'F09.1':40,'F07.2':40}),('Educación +10 %',{'F09':10})]
async def run(port, ks):
  async with async_playwright() as p:
    b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto(f"http://localhost:{port}/index.html"); await pg.wait_for_timeout(1500)
    r=await pg.evaluate(JS,[casos,ks]); await b.close(); return r
async def main():
  a=await run(8765,[None]); b=await run(8766,[.5,1])
  t={}
  for n,k,v in a+b: t.setdefault(n,[]).append(v)
  for n,v in t.items(): print(f"{n:32s}", v)
asyncio.run(main())
