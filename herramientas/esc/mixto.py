import asyncio
from playwright.async_api import async_playwright
JS=r"""async () => {
 const d = await Motor.cargar('datos/'); const J0=Motor.nuevo(d); J0.st.avanzado=true; const base={d5:J0.deuda5()};
 const J=Motor.nuevo(d,{pct:{'F01.OTROS':10},pts:{}}); J.st.avanzado=true; const e=Economia.calcular(J,d,base,{});
 return {tipo: Economia.tipoGasto('F01.OTROS'), efectos: e.efectos, esperado: 632.4*0.25, pib: e.dPIB1}; }"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); await pg.goto("http://localhost:8765/index.html"); await pg.wait_for_timeout(1200)
        print(await pg.evaluate(JS)); await b.close()
asyncio.run(main())
