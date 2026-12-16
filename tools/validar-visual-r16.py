"""Regressão da análise visual r12; Chromium temporário, dados fictícios."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
root=Path(__file__).resolve().parents[1]
html=(root/'dist/EvoluForce-F20-r16-TESTE.html').read_text()
resultados=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w,h in [(320,740),(390,844),(768,1024),(1024,768),(1366,820),(832,384)]:
      for tema in ['light','dark']:
        compacto=w<=760 or (w<=950 and h<=500)
        ctx=browser.new_context(offline=True,viewport={'width':w,'height':h},color_scheme=tema,reduced_motion='reduce')
        page=ctx.new_page();page.set_default_timeout(4000);erros=[];page.on('pageerror',lambda e:erros.append(str(e)))
        def check(nome,ok):
          resultados.append(dict(largura=w,altura=h,tema=tema,caso=nome,status='PASS' if ok else 'FAIL'));assert ok,nome
        def rota(nome):
          if compacto and page.locator('#menu').is_hidden():page.locator('#menu-compacto').click()
          page.locator('#menu a[href="#'+nome+'"]').click();expect(page.locator('#menu a[href="#'+nome+'"]').first).to_have_attribute('aria-current','page')
        def fit():return page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        def ids():return page.evaluate('()=>{const a=[...document.querySelectorAll("[id]")].map(e=>e.id);return a.length===new Set(a).size}')
        def captura(nome):
          if w in [390,1366]:
            page.evaluate('window.scrollTo(0,0)');page.screenshot(path=str(root/'evidencias'/f'{nome}-{w}-{tema}.png'),animations='disabled')
        try:
          page.set_content(html);expect(page.locator('.dashboard-kpi')).to_have_count(3)
          check('IDs únicos em todo o documento',ids());check('histórico de anamnese e backup separados',page.locator('#av-historico').evaluate('(e)=>e instanceof HTMLTextAreaElement') and page.locator('#av-versao-anterior').evaluate('(e)=>e instanceof HTMLSelectElement'))
          check('dashboard sem overflow',fit());check('tema respeitado',page.locator('html').evaluate('(e)=>getComputedStyle(e).colorScheme')==tema)
          check('navegação inferior responsiva',page.locator('#menu-inferior').is_visible()==compacto)
          captura('dashboard')
          page.locator('#inicio-nova').click();expect(page.locator('#selecionar-avaliado')).to_be_visible();check('seletor vazio encaminha cadastro',page.locator('#seletor-lista a[href="#avaliados"]').is_visible());page.keyboard.press('Escape');expect(page.locator('#selecionar-avaliado')).to_be_hidden()
          rota('avaliados');expect(page.locator('#av-novo')).to_be_visible()
          contraste=page.locator('#av-novo').evaluate('''e=>{const s=getComputedStyle(e), bg=s.backgroundColor, fg=s.color, superficie=getComputedStyle(e.closest('.card')).backgroundColor;const lum=c=>c.match(/\\d+(?:\\.\\d+)?/g).slice(0,3).map(Number).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);return [ratio(bg,fg),ratio(bg,superficie)]}''')
          check('contraste do botão e texto',contraste[0]>=4.5 and contraste[1]>=3)
          resultados[-1]['texto']=round(contraste[0],2);resultados[-1]['forma']=round(contraste[1],2)
          page.locator('#av-novo').click();check('nome obrigatório e legenda',page.locator('label[for="av-nome"]').inner_text().startswith('Nome *'))
          page.locator('#av-nome').fill('Pessoa Teste');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
          rota('inicio');page.locator('#inicio-nova').click();page.locator('#seletor-busca').fill('Pessoa');page.locator('#seletor-lista button').click();expect(page.locator('#ses-painel')).to_be_visible();check('abre avaliação diretamente por UUID',page.locator('#ses-nome').inner_text()=='Pessoa Teste')
          check('IDs únicos na avaliação',ids());check('sem overflow na avaliação',fit())
          if compacto:page.locator('#ses-salto').select_option(label='Senior Fitness Test')
          else:
            check('nomes das etapas visíveis',page.locator('#ses-etapas button span').evaluate_all('els=>els.every(e=>e.offsetWidth>1&&getComputedStyle(e).clipPath==="none")'));check('stepper sem corte',page.locator('#ses-etapas').evaluate('(e)=>e.scrollWidth<=e.clientWidth'))
            page.locator('#ses-etapas').get_by_role('button',name='Senior Fitness Test',exact=True).click()
          check('SFT completo preservado',page.locator('.teste-disponivel').count()==6 and fit());captura('senior')
          page.locator('.sessao-opcoes summary').click();page.locator('#ses-acoes').get_by_role('button',name='Cancelar sessão',exact=True).click();expect(page.locator('#confirmacao')).to_be_visible()
          check('diálogo foca cancelamento',page.locator('#confirmacao-nao').evaluate('(e)=>e===document.activeElement'));page.keyboard.press('Escape');expect(page.locator('#confirmacao')).to_be_hidden();check('Escape não descarta sessão',page.locator('#ses-painel').is_visible())
          if not page.locator('.sessao-opcoes').evaluate('(e)=>e.open'):page.locator('.sessao-opcoes summary').click()
          page.locator('#ses-acoes').get_by_role('button',name='Cancelar sessão',exact=True).click();page.locator('#confirmacao-sim').click();expect(page.locator('#av-perfil')).to_be_visible();check('confirmação explícita encerra sessão',page.locator('#ses-painel').is_hidden())
          rota('configuracoes');check('cinco seções de configuração',page.locator('.config-navegacao button').count()==5)
          check('campo de cor compacto',page.locator('#profissional input[type=color]').evaluate('(e)=>e.getBoundingClientRect().width<=60'))
          check('ações de relatório separadas',page.locator('#profissional .actions').evaluate('(e)=>parseFloat(getComputedStyle(e).gap)>=8'))
          captura('configuracoes');page.locator('.config-navegacao').get_by_role('button',name='Aparência',exact=True).click();page.locator('.tema-segmentado').get_by_role('button',name='Claro' if tema=='dark' else 'Escuro',exact=True).click()
          check('tema segmentado funciona',page.locator('html').evaluate('(e)=>getComputedStyle(e).colorScheme')==('light' if tema=='dark' else 'dark'))
          check('configurações sem overflow',fit());check('nenhum erro JS',not erros)
        except Exception as exc:resultados.append(dict(largura=w,altura=h,tema=tema,status='FAIL',erro=str(exc)[:1000],js=erros))
        finally:ctx.close()
    browser.close()
(root/'evidencias/interface-r16-visual.json').write_text(json.dumps(resultados,ensure_ascii=False,indent=2))
print('PASS',sum(r['status']=='PASS' for r in resultados),'FAIL',sum(r['status']=='FAIL' for r in resultados));print([r for r in resultados if r['status']=='FAIL'])
if any(r['status']=='FAIL' for r in resultados):raise SystemExit(1)
