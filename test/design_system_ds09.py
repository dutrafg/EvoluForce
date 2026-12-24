"""Auditoria real do Design System nas superfícies existentes; demo sintético isolado.
Cada caso registra geometria, alvos e nomes acessíveis. Não equivale à homologação física."""
import argparse,json,hashlib,re,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
p=argparse.ArgumentParser();p.add_argument('html');p.add_argument('--out',required=True);p.add_argument('--widths',nargs='+',type=int,default=[320,360,390,412,768,1024,1366,1920]);p.add_argument('--baseline',action='store_true');a=p.parse_args()
f=Path(a.html).resolve();out=Path(a.out);out.mkdir(parents=True,exist_ok=True);root=Path(__file__).resolve().parents[1]
axe=(root/'node_modules/axe-core/axe.min.js').read_text()
r={'sha256':hashlib.sha256(f.read_bytes()).hexdigest(),'cases':[],'errors':[],'axe':[]}
def observe(q):
 return q.evaluate("""()=>{const m=document.querySelector('main.principal'),n=document.querySelector('nav.menu-superior');const visible=e=>{const a=e.getBoundingClientRect();return a.width>0&&a.height>0&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden]')};const desc=e=>{const b=e.getBoundingClientRect();return {tag:e.tagName,type:e.type,name:(e.getAttribute('aria-label')||e.labels?.[0]?.textContent||e.textContent||e.placeholder||'').trim().slice(0,100),left:Math.round(b.left),right:Math.round(b.right),width:Math.round(b.width),height:Math.round(b.height)}};const controls=[...m.querySelectorAll('button,input:not([type=hidden]),select,textarea,summary,a[href]')].filter(visible);return{viewport:innerWidth,height:innerHeight,docWidth:document.documentElement.scrollWidth,theme:document.documentElement.dataset.aparencia,navCount:document.querySelectorAll('nav.menu-superior').length,active:n.querySelectorAll('[aria-current=page]').length,nav:{x:n.getBoundingClientRect().x,y:n.getBoundingClientRect().y,width:n.getBoundingClientRect().width,bottom:n.getBoundingClientRect().bottom},mainWidth:m.getBoundingClientRect().width,controls:controls.length,overflow:controls.filter(e=>e.getBoundingClientRect().right>innerWidth+2&&!e.closest('.tabela')).map(desc),small:innerWidth<768?controls.filter(e=>!e.disabled&&e.tagName!=='A'&&!['checkbox','radio'].includes(e.type)&&e.getBoundingClientRect().height<43.5).map(desc):[],unlabeled:controls.filter(e=>['INPUT','SELECT','TEXTAREA'].includes(e.tagName)&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')&&!e.labels?.length&&!e.title).map(desc)}}""")
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/tmp/chromium',args=['--no-sandbox'])
 for theme in ['light','dark']:
  for width in a.widths:
   for orient in (['retrato'] if a.baseline else ['retrato','paisagem']):
    height=round(width*1.8) if orient=='retrato' else max(320,round(width*.65))
    if width>=768 and orient=='retrato':height=min(height,1200)
    q=b.new_page(viewport={'width':width,'height':height},color_scheme=theme);q.set_default_timeout(7000);q.on('pageerror',lambda e:r['errors'].append(str(e)))
    q.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b&&document.querySelector('dialog.modal-caixa[open]').innerText.includes('alterações não salvas'))b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    def nav(name):q.locator('nav.menu-superior').get_by_role('button',name=name,exact=True).click();expect(q.locator('main.principal')).to_be_visible()
    def note(surface):
     case={'themeRequested':theme,'width':width,'height':height,'orientation':orient,'surface':surface}
     case.update(observe(q));case['layoutOK']=case['docWidth']<=width+2 and not case['overflow'] and case['navCount']==1 and case['active']==1 and case['theme']==('escuro' if theme=='dark' else 'claro')
     if (width in (390,1366) and orient==('retrato' if width==390 else 'paisagem')) or (a.baseline and width in (390,1366)) or not case['layoutOK']:
      q.screenshot(path=str(out/f'{theme}-{width}-{orient}-{surface}.png'))
     if not a.baseline and width in (390,1366) and orient==('retrato' if width==390 else 'paisagem'):
      q.evaluate(axe);viol=q.evaluate('async()=> (await axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})).violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))');r['axe'].append({'theme':theme,'width':width,'surface':surface,'violations':viol})
     r['cases'].append(case)
    try:
     q.goto(f.as_uri());expect(q.get_by_role('heading',name='Início',exact=True)).to_be_visible(timeout=15000);note('inicio')
     for label,name in [('Agenda','agenda'),('Metas','metas'),('Ferramentas','laboratorio')]:
      nav('Início');q.get_by_role('button',name=label,exact=True).first.click();note(name)
     nav('Avaliados');note('avaliados');q.get_by_role('button',name='Abrir perfil').first.click();note('perfil')
     nav('Resultados');sel=q.locator('select[name=pessoa]');expect(sel).to_be_visible();sel.select_option(index=1);note('evolucao')
     for label,name in [('Estatística','estatistica'),('Qualidade','qualidade')]:
      q.locator('.abas-resultados').get_by_role('button',name=re.compile(label)).click();note(name)
     nav('Relatórios');q.locator('select[name=pdf-pessoa]').select_option(index=1);q.locator('select[name=pdf-sessao]').select_option(index=1);note('relatorios')
     nav('Ajustes');note('ajustes')
     for label,name in [('Equipamentos','equipamentos'),('Dados e backup','backup'),('Sistema','diagnostico')]:
      q.get_by_role('button',name=label,exact=True).click();note(name)
     nav('Avaliados');q.get_by_role('button',name='Abrir perfil').first.click()
     q.get_by_role('button',name='Nova avaliação',exact=True).first.click();expect(q.locator('select[name=modelo]')).to_be_visible()
     full=q.get_by_role('button',name='Formulário completo',exact=True)
     if full.is_visible():full.click()
     q.locator('select[name=modelo]').select_option('senior-60-mais');note('coleta-senior')
     q.locator('select[name=modelo]').select_option('adulto-18-59');note('coleta-adulto')
     q.locator('select[name=modelo]').select_option('muscular');q.get_by_role('button',name='Adicionar preensão direita',exact=True).click();note('coleta-forca')
    except Exception as e:r['cases'].append({'themeRequested':theme,'width':width,'height':height,'orientation':orient,'surface':'procedimento','layoutOK':False,'failure':str(e)});q.screenshot(path=str(out/f'{theme}-{width}-{orient}-failure.png'))
    finally:q.close()
    print(theme,width,orient,'cases',len(r['cases']),'fail',sum(not x['layoutOK'] for x in r['cases']),flush=True)
    (out/'result.json').write_text(json.dumps(r,ensure_ascii=False,indent=2))
 b.close()
print('total',len(r['cases']),'layoutFail',sum(not x['layoutOK'] for x in r['cases']),'axeViolations',sum(len(x['violations']) for x in r['axe']),'errors',r['errors'])
raise SystemExit(2 if r['errors'] or any(not x['layoutOK'] for x in r['cases']) or any(x['violations'] for x in r['axe']) else 0)
