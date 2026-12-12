import asyncio, json, sys
from playwright.async_api import async_playwright
JS = open('/home/claude/scr/opt5.js').read()
PENS_IPC = 2.8
PENS = ['F10.2.JUB','F10.2.CLPAS','F10.2.MIN','F10.2.NOCONT','F10.3.VIUD','F10.3.ORF','F10.3.FAM','F10.1.IP','F10.1.NOCONT']
PENS_IPC = 2.8
PENS = ['F10.2.JUB','F10.2.CLPAS','F10.2.MIN','F10.2.NOCONT','F10.3.VIUD','F10.3.ORF','F10.3.FAM','F10.1.IP','F10.1.NOCONT']
R = {
 'N02 Educación ★★': dict(pct={'F09':10}, fijas=['F09'], objetivo='inicial', fase2=True),
 'N02 Educación ★★★ (sin subir impuestos)': dict(pct={'F09':10}, fijas=['F09'], objetivo='inicial', fase2=True, sinImpuestos=True),
 'N03 Sanidad ★★': dict(pct={'F07':10}, fijas=['F07'], objetivo='inicial', fase2=True),
 'N03 Sanidad ★★★': dict(pct={'F07':10}, fijas=['F07'], objetivo='inicial', fase2=True, sinImpuestos=True),
 'N05 Pensiones IPC ★★': dict(pct={p:PENS_IPC for p in PENS}, fijas=['PENSIONES'], objetivo='inicial', fase2=True),
 'N05 Pensiones IPC ★★★': dict(pct={p:PENS_IPC for p in PENS}, fijas=['PENSIONES'], objetivo='inicial', fase2=True, sinImpuestos=True),
 'N07 Bajar IRPF ★★': dict(pts={f'I01.T{i}':-1 for i in range(1,7)}, fijas=[f'I01.T{i}' for i in range(1,7)], objetivo='inicial', fase2=True),
 'N07 Bajar IRPF ★★★ (sin tocar lo básico)': dict(pts={f'I01.T{i}':-1 for i in range(1,7)}, fijas=[f'I01.T{i}' for i in range(1,7)], objetivo='inicial', fase2=True, noBajar=['F07','F09','PENSIONES']),
 'N08 Bajar IVA ★★': dict(pts={'I02.T21':-2}, fijas=['I02.T21'], objetivo='inicial', fase2=True),
 'N08 Bajar IVA ★★★': dict(pts={'I02.T21':-2}, fijas=['I02.T21'], objetivo='inicial', fase2=True, noBajar=['F07','F09','PENSIONES']),
 'N09 Déficit 1 % sin subir impuestos': dict(objetivo=-1, fase2=True, sinImpuestos=True),
 'N10 Déficit 1 % sin tocar lo básico': dict(objetivo=-1, fase2=True, noBajar=['F07','F09','PENSIONES']),
 'N11 Media UE (39,6 %, gastar sin subir déficit)': dict(metrica='presion', objetivo=37.012601+2.6, fase2=True),
 'N13 Superávit': dict(metrica='saldo', objetivo=0.0001, fase2=True),
 'N14 Deuda 90 %': dict(metrica='deuda5', objetivo=-90, apoyoMin=True, fase2=True),
 'N14 Deuda 85 %': dict(metrica='deuda5', objetivo=-85, apoyoMin=True, fase2=True),
}
async def main(port, out):
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.goto(f"http://localhost:{port}/index.html"); await pg.wait_for_timeout(1500)
        for n, cfg in R.items():
            if len(sys.argv)>3 and sys.argv[3] not in n: continue
            res[n] = {}
            for modo in (sys.argv[4].split(',') if len(sys.argv)>4 else ['basico','economista']):
                r = await pg.evaluate(JS, [modo, cfg]); res[n][modo] = r
                print(f"{n:45s} {modo:10s} ok={r['ok']!s:5s} apoyo={r['r']['apoyo']:5.1f} min={r['r']['apoyoMin']:5.1f} def={r['r']['def']:5.2f} pasos={r['pasos']}", flush=True)
        await b.close()
    json.dump(res, open(out, 'w'), ensure_ascii=False)
asyncio.run(main(sys.argv[1], sys.argv[2]))
