"""R93: fluxos reais em Chromium e IndexedDB com dados fictícios, sem usar dados do proprietário."""
import http.server,threading,pathlib,json,os,subprocess,hashlib
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1];out=root/'evidence-r93/focused';out.mkdir(parents=True,exist_ok=True)
class Servidor(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')));threading.Thread(target=srv.serve_forever,daemon=True).start()
r={'sha256':hashlib.sha256((root/'dist/app.js').read_bytes()).hexdigest(),'checks':[],'errors':[]}
def ok(n,**o):r['checks'].append({'name':n,'observed':o});print('PASS',n,flush=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox'])
 ctx=browser.new_context(viewport={'width':390,'height':844},accept_downloads=True);q=ctx.new_page();q.set_default_timeout(12000)
 q.on('pageerror',lambda e:r['errors'].append(str(e)))
 q.goto(f'http://127.0.0.1:{srv.server_port}/')
 def nav(n):q.locator('.menu-superior').get_by_role('button',name=n,exact=True).click()
 def novo(nome):
  nav('Avaliados');q.get_by_role('button',name='Cadastrar avaliado').click();q.get_by_label('Nome',exact=True).fill(nome);q.get_by_label('Nascimento').fill('1980-01-01');q.get_by_role('button',name='Salvar cadastro').click();expect(q.get_by_text('Cadastro salvo.')).to_be_visible()
 def inic(modelo='muscular'):
  q.get_by_role('button',name='Nova avaliação').first.click();q.locator('select[name=modelo]').select_option(modelo)
 def concluir():
  q.get_by_role('button',name='Concluir avaliação').click()
  dlg=q.get_by_role('dialog');expect(dlg).to_be_visible();txt=dlg.inner_text();dlg.get_by_role('button',name='Confirmar e concluir').click();expect(q.get_by_text('Avaliação concluída e salva.')).to_be_visible();return txt
 def baixarpdf(nome,token=None):
  botoes=q.get_by_role('button',name='PDF',exact=True)
  for i in range(botoes.count()):
   with q.expect_download() as d:botoes.nth(i).click()
   destino=out/(nome+f'-{i}.pdf');d.value.save_as(destino);texto=subprocess.check_output(['pdftotext','-layout',str(destino),'-']).decode()
   if token is None or token in texto:
    destino.rename(out/(nome+'.pdf'));return texto
  raise AssertionError('Nenhum PDF vigente contém o marcador: '+str(token))
 def bloco(i):return q.locator('section[data-teste-id]').nth(i)
 def foco(inp):expect(inp).to_be_focused()
 def salvar_rascunho():
  q.get_by_role('button',name='Salvar rascunho').click();expect(q.get_by_text('Rascunho salvo.',exact=True)).to_be_visible();q.reload();expect(q.get_by_role('heading',name='Início',exact=True)).to_be_visible();q.get_by_role('button',name='Retomar',exact=True).first.click()
 def check_axe(nome):
  q.evaluate((root/'node_modules/axe-core/axe.min.js').read_text());a=q.evaluate("""async()=>await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})""");assert not a['violations'],[(v['id'],[n['target'] for n in v['nodes']]) for v in a['violations']];ok(nome,violations=0)
 try:
  novo('QA manual');inic();q.get_by_role('button',name='Adicionar preensão direita').click();q.get_by_role('button',name='Adicionar força inferior — esquerdo').click()
  expect(bloco(0).locator('select[name$="-eq"]')).to_have_value('sem-equipamento')
  bloco(0).get_by_label('Tentativa 1 — direito (kg no visor)').fill('34')
  q.screenshot(path=str(out/'manual-parcial.png'),full_page=True)
  txt=concluir();assert 'não realizados: 1' in txt,txt
  expect(q.locator('.linha-registro').first).to_contain_text('Muscular parcial');pdf=baixarpdf('manual-parcial');assert '34,0 kg' in pdf and 'Não realizado' in pdf and 'Avaliação muscular parcial' in pdf and 'Classificação:' not in pdf,pdf
  ok('manual sem cadastro ou posição + teste vazio concluído como não realizado',pico=34,ausencias=1,pdf='manual-parcial.pdf')
  # editar a avaliação parcial preservando a revisão original e sem motivo obrigatório no rascunho.
  q.get_by_role('button',name='Editar dados').first.click()
  expect(bloco(1).get_by_label('Não realizado — registrar ausência do teste')).to_be_checked()
  bloco(1).get_by_label('Não realizado — registrar ausência do teste').uncheck();bloco(1).get_by_label('Tentativa 1 — esquerdo (kg no visor)').fill('55')
  salvar_rascunho();expect(bloco(1).get_by_label('Tentativa 1 — esquerdo (kg no visor)')).to_have_value('55')
  expect(q.get_by_label('Motivo da revisão')).to_have_value('')
  q.get_by_role('button',name='Concluir avaliação').click();expect(q.get_by_label('Motivo da revisão')).to_have_attribute('aria-invalid','true');foco(q.get_by_label('Motivo da revisão'))
  q.get_by_label('Motivo da revisão').fill('Completar teste omitido');concluir()
  expect(q.locator('.linha-registro').filter(has=q.get_by_role('button',name='PDF histórico',exact=True))).to_contain_text('Superada')
  pdf=baixarpdf('revisada');assert '55,0 kg' in pdf and 'Completar teste omitido' in pdf
  ok('revisão parcial reabriu rascunho sem motivo, conclusão exige motivo e preserva original',pico_inferior=55)
  nav('Ajustes');q.get_by_role('button',name='Todos os ajustes',exact=True).click()
  for tipo,nome,modelo in [('dinamometro','EH QA','EH101'),('suspensao','Balança QA','QA 200')]:
   q.get_by_role('button',name='Cadastrar equipamento').click();q.locator('select[name=tipo]').select_option(tipo);q.get_by_label('Nome',exact=True).fill(nome);q.get_by_label('Modelo',exact=True).fill(modelo);q.get_by_label('Edição / identificação').fill('QA');q.get_by_role('button',name='Salvar equipamento').click();expect(q.get_by_text('Equipamento salvo.',exact=False)).to_be_visible()
  novo('QA protocolo');inic();q.get_by_role('button',name='Adicionar preensão direita').click();q.get_by_role('button',name='Adicionar força inferior — direito').click()
  expect(bloco(0).locator('select[name$="-eq"]')).to_have_value('sem-equipamento');expect(bloco(1).locator('select[name$="-eq"]')).to_have_value('sem-equipamento')
  bloco(0).locator('select[name$="-eq"]').select_option(label='EH QA · QA');bloco(0).get_by_label('Tentativa 1 — direito (kg no visor)').fill('92')
  bloco(1).locator('select[name$="-eq"]').select_option(label='Balança QA · QA');bloco(1).get_by_label('Indicação declarada: 200 kg / 0,1 kg').check();bloco(1).get_by_label('Tentativa 1 — direito (kg no visor)').fill('120')
  q.get_by_role('button',name='Concluir avaliação').click()
  for i,labels in [(0,['Ajuste da empunhadura','Posição de coleta','Tentativa 1 — direito (kg no visor)']),(1,['Movimento','Grupo muscular','Configuração registrada','Posição de coleta'])]:
   for label in labels:expect(bloco(i).get_by_label(label,exact=True)).to_have_attribute('aria-invalid','true')
  foco(bloco(0).get_by_label('Ajuste da empunhadura',exact=True))
  expect(q.get_by_text('Informe ajuste (quando houver equipamento)',exact=False)).to_have_count(0)
  # Cada erro existe uma vez por campo, sem repetição em banner.
  infos=q.evaluate("""()=>[...document.querySelectorAll('[aria-invalid=true]')].map(e=>({name:e.name,described:e.getAttribute('aria-describedby'),count:document.querySelectorAll('[id="erro-'+e.name+'"]').length,message:document.getElementById('erro-'+e.name)?.textContent}))""")
  assert len(infos)==7 and all(x['count']==1 and x['message'] for x in infos),infos
  q.screenshot(path=str(out/'campos-especificos.png'),full_page=True)
  ok('protocolos específicos: sete campos destacados com erro único e foco no primeiro',fields=infos)
  q.get_by_role('button',name='Modo guiado').click();q.get_by_role('button',name='3. Revisão').click();q.get_by_role('button',name='Concluir avaliação').click()
  expect(q.locator('form.coleta-form')).to_have_attribute('data-etapa','1')
  foco(bloco(0).get_by_label('Ajuste da empunhadura',exact=True));q.get_by_role('button',name='Formulário completo').click()
  ok('modo guiado revela automaticamente a etapa de medidas e foca primeiro campo',etapa='Medidas')
  # Valor inválido não é salvo silenciosamente: corrigir a leitura, manter contexto em branco em rascunho.
  bloco(0).get_by_label('Tentativa 1 — direito (kg no visor)').fill('42');salvar_rascunho()
  expect(bloco(0).get_by_label('Tentativa 1 — direito (kg no visor)')).to_have_value('42');expect(bloco(0).get_by_label('Ajuste da empunhadura')).to_have_value('')
  bloco(0).get_by_label('Ajuste da empunhadura').fill('A');bloco(0).get_by_label('Posição de coleta').fill('Sentada')
  bloco(1).get_by_label('Movimento').fill('Extensão');bloco(1).get_by_label('Grupo muscular').fill('Quadríceps');bloco(1).get_by_label('Configuração registrada').fill('A');bloco(1).get_by_label('Posição de coleta').fill('Sentada')
  check_axe('acessibilidade tela específica com dados completos')
  txt=concluir();assert 'realizados: 2' in txt and 'não realizados: 0' in txt
  pdf=baixarpdf('equipamentos-completa');assert '42,0 kg' in pdf and '120,0 kg' in pdf and 'Não realizado' not in pdf,pdf
  ok('dois instrumentos: contexto específico, rascunho incompleto restaurado, conclusão completa',pico_preensao=42,pico_inferior=120)
  # interrupção explícita, não apagar dados, rejeitar ausência contraditória.
  inic();q.get_by_role('button',name='Adicionar preensão direita').click();q.get_by_role('button',name='Adicionar preensão esquerda').click();bloco(0).get_by_label('Tentativa 1 — direito (kg no visor)').fill('0')
  bloco(1).get_by_label('Tentativa 1 — esquerdo (kg no visor)').fill('22')
  bloco(1).get_by_label('Não realizado — registrar ausência do teste').check()
  q.get_by_role('button',name='Concluir avaliação').click();expect(bloco(1).get_by_label('Não realizado — registrar ausência do teste')).to_have_attribute('aria-invalid','true');foco(bloco(1).get_by_label('Não realizado — registrar ausência do teste'))
  bloco(1).get_by_label('Não realizado — registrar ausência do teste').uncheck();bloco(1).get_by_text('Detalhes da tentativa 1',exact=True).click();bloco(1).get_by_label('Interrompida — excluir do cálculo').first.check()
  q.get_by_role('button',name='Concluir avaliação').click();expect(bloco(1).get_by_label('Tentativa 1 — esquerdo (kg no visor)')).to_have_attribute('aria-invalid','true')
  bloco(1).get_by_label('Não realizado — registrar ausência do teste').check();concluir()
  pdf=baixarpdf('interrompida','22,0 kg');assert '0,0 kg' in pdf and 'Não realizado' in pdf and 'interrompida' in pdf,pdf
  ok('zero válido; leitura vazia/interrompida não se transforma em pico; ausência contraditória rejeitada',zero=True,interrompida=True)
  assert not r['errors'],r['errors']
 except Exception as e:
  r['failure']=repr(e);q.screenshot(path=str(out/'failure.png'),full_page=True);print('FAIL',repr(e),flush=True)
 finally:browser.close()
srv.shutdown();(out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));raise SystemExit(2 if r.get('failure') or r['errors'] else 0)
