import asyncio
from playwright.async_api import async_playwright
JS=r"""async () => { const d=await Motor.cargar('datos/'); const I0=Motor.nuevo(d).cuentas().I; const o={};
 for (const [n,pts] of [['IVA+1',{'I02.T21':1}],['IVA+2',{'I02.T21':2}],['IRPF13+1',{'I01.T1':1,'I01.T2':1,'I01.T3':1}],['IRPF13+2',{'I01.T1':2,'I01.T2':2,'I01.T3':2}],['TRAB+1',{'I04.TRAB':1}],['EMP+1',{'I04.EMP':1}]]) o[n]=Motor.nuevo(d,{pct:{},pts}).cuentas().I-I0; return o; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1000)
        print(await pg.evaluate(JS)); await b.close()
asyncio.run(main())
