import asyncio, json, sys
from playwright.async_api import async_playwright
JS = open('/tmp/esc/opt.js').read()
PENS_IPC = 2.8
PENS = ['F10.2.JUB','F10.2.CLPAS','F10.2.MIN','F10.2.NOCONT','F10.3.VIUD','F10.3.ORF','F10.3.FAM','F10.1.IP','F10.1.NOCONT']
R = {
 'N02 Educación ★★': dict(pct={'F09':10}, fijas=['F09'], objetivo='inicial'),
 'N02 Educación ★★★ (sin subir impuestos)': dict(pct={'F09':10}, fijas=['F09'], objetivo='inicial', sinImpuestos=True),
 'N03 Sanidad ★★': dict(pct={'F07':10}, fijas=['F07'], objetivo='inicial'),
 'N03 Sanidad ★★★': dict(pct={'F07':10}, fijas=['F07'], objetivo='inicial', sinImpuestos=True),
 'N04 Vivienda ★★': dict(pct={'F10.6.BAJ':100}, fijas=['F10.6.BAJ'], objetivo='inicial'),
 'N04 Vivienda ★★★': dict(pct={'F10.6.BAJ':100}, fijas=['F10.6.BAJ'], objetivo='inicial', sinImpuestos=True),
 'N05 Pensiones IPC ★★': dict(pct={p:PENS_IPC for p in PENS}, fijas=['PENSIONES'], objetivo='inicial'),
 'N05 Pensiones IPC ★★★': dict(pct={p:PENS_IPC for p in PENS}, fijas=['PENSIONES'], objetivo='inicial', sinImpuestos=True),
 'N07 Bajar IRPF ★★': dict(pts={f'I01.T{i}':-1 for i in range(1,7)}, fijas=[f'I01.T{i}' for i in range(1,7)], objetivo='inicial'),
 'N07 Bajar IRPF ★★★ (sin tocar lo básico)': dict(pts={f'I01.T{i}':-1 for i in range(1,7)}, fijas=[f'I01.T{i}' for i in range(1,7)], objetivo='inicial', noBajar=['F07','F09','PENSIONES']),
 'N08 Bajar IVA ★★': dict(pts={'I02.T21':-2}, fijas=['I02.T21'], objetivo='inicial'),
 'N08 Bajar IVA ★★★': dict(pts={'I02.T21':-2}, fijas=['I02.T21'], objetivo='inicial', noBajar=['F07','F09','PENSIONES']),
 'N09 Déficit 1 % sin subir impuestos': dict(objetivo=-1, sinImpuestos=True),
 'N10 Déficit 1 % sin tocar lo básico': dict(objetivo=-1, noBajar=['F07','F09','PENSIONES']),
 'N11 Presión UE': dict(metrica='presion', objetivo=40.4, soloImpuestos=True),
 'N13 Superávit': dict(metrica='saldo', objetivo=0.0001),
 'N14 Deuda 90 %': dict(metrica='deuda5', objetivo=-90, apoyoMin=True),
 'N14 Deuda 85 %': dict(metrica='deuda5', objetivo=-85, apoyoMin=True),
}
async def main(port, out):
    res = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.goto(f"http://localhost:{port}/index.html"); await pg.wait_for_timeout(1500)
        for n, cfg in R.items():
            if len(sys.argv)>3 and sys.argv[3] not in n: continue
            res[n] = {}
            for modo in ['basico', 'economista']:
                r = await pg.evaluate(JS, [modo, cfg]); res[n][modo] = r
                print(f"{n:45s} {modo:10s} ok={r['ok']!s:5s} apoyo={r['r']['apoyo']:5.1f} min={r['r']['apoyoMin']:5.1f} def={r['r']['def']:5.2f} pasos={r['pasos']}", flush=True)
        await b.close()
    json.dump(res, open(out, 'w'), ensure_ascii=False)
asyncio.run(main(sys.argv[1], sys.argv[2]))
