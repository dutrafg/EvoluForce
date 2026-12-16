"""Compara a cascata da CONT15 e CONT16 no mesmo HTML e estado sintético.
Uso: python tools/validar-css-cont16.py caminho/CONT15-TESTE.html
Os documentos são independentes e recebem CSP correspondente aos próprios bytes.
"""
from pathlib import Path
import base64, hashlib, json, re, sys
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
atual=(root/'dist/EvoluForce-F20-r50-cont16-TESTE.html').read_text()
original=Path(sys.argv[1]).read_text()
css=lambda h: h.split('<style>',1)[1].split('</style>',1)[0]
antigo_css=css(original); novo_css=css(atual)
sha=lambda s: base64.b64encode(hashlib.sha256(s.encode()).digest()).decode()
antigo=atual.replace("style-src 'sha256-"+sha(novo_css)+"'", "style-src 'sha256-"+sha(antigo_css)+"'").replace('<style>'+novo_css+'</style>','<style>'+antigo_css+'</style>')
# Valores CSS calculados, não inferidos por inspeção textual. Ignora transições e
# propriedades de conteúdo que incorporam identificadores aleatórios.
SNAP='''()=>Array.from(document.querySelectorAll('body *')).filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden').map((e,i)=>{let s=getComputedStyle(e);return {tag:e.tagName,id:e.id,cl:e.getAttribute('class')||'',props:Object.fromEntries(Array.from(s).filter(k=>!k.startsWith('--')&&!k.startsWith('animation')&&!k.startsWith('transition')&&k!=='content').map(k=>[k,s.getPropertyValue(k)]))}})'''
rotas=['inicio','avaliados','avaliacoes','evolucao','estatistica','biblioteca','configuracoes','avaliar','fisica']
res=[]; dif=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 for w,h in [(320,700),(350,700),(360,800),(390,844),(480,850),(600,900),(760,1000),(761,1000),(768,1024),(844,390),(950,500),(951,500),(1050,800),(1051,800),(1366,768)]:
  pages=[browser.new_page(viewport={'width':w,'height':h},reduced_motion='reduce') for _ in range(2)]
  erros=[]
  for pg,html in zip(pages,[antigo,atual]):
   pg.on('pageerror',lambda e:erros.append(str(e)));pg.set_content(html,wait_until='domcontentloaded')
  def comparar(caso):
   a,b=[pg.evaluate(SNAP) for pg in pages]
   n=0
   if len(a)!=len(b):dif.append({'dim':[w,h],'caso':caso,'contagem':[len(a),len(b)]});n+=1
   for x,y in zip(a,b):
    if [x['tag'],x['id'],x['cl']]!=[y['tag'],y['id'],y['cl']]:
     dif.append({'dim':[w,h],'caso':caso,'elementos':[x['tag'],x['id'],x['cl'],y['tag'],y['id'],y['cl']]});n+=1;continue
    for k,v in x['props'].items():
     if v!=y['props'].get(k):
      dif.append({'dim':[w,h],'caso':caso,'elemento':[x['tag'],x['id'],x['cl']],'propriedade':k,'anterior':v,'atual':y['props'].get(k)});n+=1
   res.append({'dim':[w,h],'caso':caso,'elementos':len(a),'diferencas':n})
  for rota in rotas:
   for pg in pages:pg.evaluate('(r)=>location.hash=r',rota)
   for pg in pages:pg.wait_for_function('(r)=>document.body.dataset.rota===r',arg=rota)
   comparar(rota)
  for pg in pages:
   pg.evaluate("location.hash='avaliados'");expect(pg.locator('#titulo')).to_have_text('Avaliados');pg.locator('#av-novo').click();pg.locator('#av-nome').fill('Pessoa Sintética Comparação');pg.locator('#av-form button[type=submit]').click();expect(pg.locator('#av-perfil')).to_be_visible()
  comparar('perfil')
  for pg in pages:
   pg.locator('#av-perfil-fechar').click();pg.evaluate("location.hash='inicio'");expect(pg.locator('#titulo')).to_have_text('Início');pg.locator('#inicio-nova').click();pg.locator('#seletor-lista button').first.click();expect(pg.locator('#titulo')).to_have_text('Nova Avaliação');
  comparar('nova-avaliacao')
  for pg in pages:
   pg.get_by_text('Mais opções',exact=True).click();expect(pg.locator('#ses-acoes')).to_have_attribute('data-opcoes-abertas','true')
  comparar('acoes-abertas')
  for pg in pages:pg.close()
  assert not erros,erros
  print(f'{w}x{h}: {sum(r["diferencas"] for r in res if r["dim"]==[w,h])} diferenças',flush=True)
 browser.close()
(root/'evidencias/css-cont16.json').write_text(json.dumps({'casos':res,'diferencas':dif},ensure_ascii=False,indent=2))
if dif:sys.exit(1)
