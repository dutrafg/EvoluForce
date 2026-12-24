"""Reproduz o bloqueio na base R92 usando Chromium e dados sintéticos."""
import json,os,http.server,threading,pathlib
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1];out=root/'evidence-r93/before';out.mkdir(parents=True,exist_ok=True)
class S(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(S,directory=str(root/'evidence-r93/base-r92-dist')));threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);q=b.new_page(viewport={'width':390,'height':844})
 q.goto(f'http://127.0.0.1:{srv.server_port}/');q.locator('.menu-superior').get_by_role('button',name='Avaliados',exact=True).click();q.get_by_role('button',name='Cadastrar avaliado').click();q.get_by_label('Nome',exact=True).fill('QA R92');q.get_by_label('Nascimento').fill('1980-01-01');q.get_by_role('button',name='Salvar cadastro').click();expect(q.get_by_text('Cadastro salvo.')).to_be_visible()
 q.get_by_role('button',name='Nova avaliação').first.click();q.locator('select[name=modelo]').select_option('muscular');q.get_by_role('button',name='Adicionar preensão direita').click();q.get_by_label('Tentativa 1 — direito (kg no visor)').fill('34');q.get_by_role('button',name='Adicionar força inferior — esquerdo').click();q.get_by_role('button',name='Concluir avaliação').click()
 msg='Informe ajuste (quando houver equipamento), posição, contexto inferior quando aplicável e uma tentativa válida em cada teste muscular.'
 expect(q.get_by_text(msg,exact=True).first).to_be_visible()
 observed=q.evaluate('''(msg)=>({duplicate:[...document.querySelectorAll('p,div')].filter(e=>e.textContent===msg&&e.getBoundingClientRect().height).length, fields:[...document.querySelectorAll('[aria-invalid=true]')].map(e=>({name:e.name,label:e.closest('label')?.innerText,message:document.getElementById('erro-'+e.name)?.textContent})),active:document.activeElement?.name,manual:[...document.querySelectorAll('select[name$="-eq"]')].map(e=>e.value)})''',msg)
 q.screenshot(path=str(out/'bloqueio-r92.png'),full_page=True);(out/'result.json').write_text(json.dumps(observed,ensure_ascii=False,indent=2));print(json.dumps(observed,ensure_ascii=False));b.close()
srv.shutdown()
