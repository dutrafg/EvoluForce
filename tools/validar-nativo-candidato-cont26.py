"""Verificação do candidato real em HTTP. Se o ambiente bloquear a origem, registra BLOCKED."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import json,sys
root=Path(__file__).resolve().parents[1]
servidor=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'dist-candidato')))
Thread(target=servidor.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{servidor.server_port}/pwa/index.html'
r=[]
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
        ctx=browser.new_context(accept_downloads=True,viewport={'width':390,'height':844});page=ctx.new_page();page.set_default_timeout(10000)
        page.goto(url,wait_until='load',timeout=15000)
        assert page.evaluate('isSecureContext && !!indexedDB && !!crypto.subtle')
        page.wait_for_function('!!navigator.serviceWorker.controller',timeout=20000)
        page.locator('#menu-compacto').click();page.locator('#menu a[href="#avaliados"]').click()
        page.locator('#av-novo').click();page.locator('#av-nome').fill('Pessoa sintética persistente');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
        page.reload(wait_until='load');expect(page.locator('#av-lista')).to_contain_text('Pessoa sintética persistente')
        r.append({'teste':'IndexedDB nativo, gravação e reabertura do candidato','status':'PASS'})
        ctx.set_offline(True);page.reload(wait_until='load');expect(page.locator('#av-lista')).to_contain_text('Pessoa sintética persistente');ctx.set_offline(False)
        r.append({'teste':'Cache PWA e recarga offline do candidato','status':'PASS'})
        ctx.close();browser.close()
except Exception as e:
    r.append({'teste':'IndexedDB/PWA do candidato','status':'BLOCKED' if 'ERR_BLOCKED_BY_ADMINISTRATOR' in str(e) else 'FAIL','erro':str(e)[:1500]})
finally:
    servidor.shutdown();servidor.server_close()
    (root/'evidencias/nativo-candidato-cont26.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps(r,ensure_ascii=False,indent=2))
if any(x['status']=='FAIL' for x in r):sys.exit(1)
if any(x['status']=='BLOCKED' for x in r):sys.exit(2)
