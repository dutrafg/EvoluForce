"""Atualização real R92→R93 na mesma origem isolada; histórico muscular e rascunho reais."""
import pathlib,tempfile,shutil,threading,http.server,hashlib,json,subprocess,time
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1];out=root/'evidence-r93/pwa-muscular';out.mkdir(parents=True,exist_ok=True)
r={'base':hashlib.sha256((root/'evidence-r93/base-r92-dist/app.js').read_bytes()).hexdigest(),'candidate':hashlib.sha256((root/'dist/app.js').read_bytes()).hexdigest(),'checks':[],'errors':[]}
class S(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()
with tempfile.TemporaryDirectory() as td:
 dest=pathlib.Path(td);shutil.copytree(root/'evidence-r93/base-r92-dist',dest,dirs_exist_ok=True);srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(S,directory=td));threading.Thread(target=srv.serve_forever,daemon=True).start()
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':390,'height':844},accept_downloads=True);q=ctx.new_page();q.set_default_timeout(15000);q.on('pageerror',lambda e:r['errors'].append(str(e)))
  def esperar(expr,seconds=30):
   limite=time.monotonic()+seconds
   while time.monotonic()<limite:
    if q.evaluate(expr):return
    q.wait_for_timeout(200)
   raise AssertionError('Condição do Service Worker não atingida: '+expr)
  def nav(n):q.locator('.menu-superior').get_by_role('button',name=n,exact=True).click()
  def iniciar():
   q.get_by_role('button',name='Nova avaliação').first.click();q.locator('select[name=modelo]').select_option('muscular');q.get_by_role('button',name='Adicionar preensão direita').click()
  def concluir():
   q.get_by_role('button',name='Concluir avaliação').click();q.get_by_role('dialog').get_by_role('button',name='Confirmar e concluir').click();expect(q.get_by_text('Avaliação concluída e salva.')).to_be_visible()
  def pdfs(prefix):
   rs=[];bs=q.get_by_role('button',name='PDF',exact=True)
   for i in range(bs.count()):
    with q.expect_download() as d:bs.nth(i).click()
    fp=out/(prefix+'-'+str(i)+'.pdf');d.value.save_as(fp);rs.append(subprocess.check_output(['pdftotext','-layout',str(fp),'-']).decode())
   return rs
  try:
   q.goto(f'http://127.0.0.1:{srv.server_port}/');expect(q.locator('.versao-app')).to_have_text('beta.2-r92')
   nav('Avaliados');q.get_by_role('button',name='Cadastrar avaliado').click();q.get_by_label('Nome',exact=True).fill('QA migração R92');q.get_by_label('Nascimento').fill('1980-01-01');q.get_by_role('button',name='Salvar cadastro').click();expect(q.get_by_text('Cadastro salvo.')).to_be_visible()
   iniciar();q.get_by_label('Posição de coleta').fill('Sentada');q.get_by_label('Tentativa 1 — direito (kg no visor)').fill('31');concluir()
   old=pdfs('r92')[0];assert '31,0 kg' in old
   iniciar();q.get_by_label('Tentativa 1 — direito (kg no visor)').fill('38');q.get_by_role('button',name='Salvar rascunho').click();expect(q.get_by_text('Rascunho salvo.',exact=True)).to_be_visible();r['checks'].append('R92 histórico e rascunho reais')
   esperar("async()=>Boolean((await navigator.serviceWorker.getRegistration())?.active)")
   q.reload();expect(q.get_by_role('heading',name='Início',exact=True)).to_be_visible();esperar('()=>navigator.serviceWorker.controller!==null')
   shutil.copytree(root/'dist',dest,dirs_exist_ok=True);q.evaluate('async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update()}');esperar('async()=>Boolean((await navigator.serviceWorker.getRegistration()).waiting)',20)
   expect(q.locator('.versao-app')).to_have_text('beta.2-r92');nav('Ajustes');q.get_by_role('button',name='Todos os ajustes',exact=True).click();q.get_by_role('button',name='Aplicar atualização').click();q.get_by_role('dialog',name='Aplicar atualização').get_by_role('button',name='Aplicar agora').click();expect(q.get_by_role('heading',name='Início',exact=True)).to_be_visible(timeout=20000);expect(q.locator('.versao-app')).to_have_text('beta.2-r93')
   q.get_by_role('button',name='Retomar',exact=True).first.click();expect(q.get_by_label('Tentativa 1 — direito (kg no visor)')).to_have_value('38');expect(q.get_by_label('Posição de coleta')).to_have_value('');concluir()
   result=pdfs('r93');old_new=next(x for x in result if '31,0 kg' in x);n=next(x for x in result if '38,0 kg' in x);assert 'Sentada' in old_new and 'Posição: Não informado' in n
   # Rastreabilidade: ID da sessão antiga permanece idêntico.
   import re
   oldid=re.search(r'Sessão: ([0-9a-f-]{36})',old).group(1);assert oldid in old_new
   r['checks']+=['Atualização explícita R92→R93','Rascunho restaurado e concluído sem posição','ID, leitura e contexto antigos preservados']
   ctx.set_offline(True);q.reload();expect(q.locator('.menu-superior')).to_be_visible();expect(q.locator('.versao-app')).to_have_text('beta.2-r93');r['checks'].append('Reabertura offline na R93')
   assert not r['errors'],r['errors'];print(r)
  except Exception as e:r['failure']=repr(e);q.screenshot(path=str(out/'failure.png'));print(r)
  finally:b.close()
 srv.shutdown()
(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)
