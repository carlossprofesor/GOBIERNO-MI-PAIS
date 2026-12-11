import asyncio, json, sys
from playwright.async_api import async_playwright
JS = open('/home/claude/scr/opt3.js').read()
PENS_IPC = 2.8
PENS = ['F10.2.JUB','F10.2.CLPAS','F10.2.MIN','F10.2.NOCONT','F10.3.VIUD','F10.3.ORF','F10.3.FAM','F10.1.IP','F10.1.NOCONT']
R = {
 'N10 f2': dict(objetivo=-1, noBajar=['F07','F09','PENSIONES'], fase2=True),
 'N13 f2': dict(metrica='saldo', objetivo=0.0001, fase2=True),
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
