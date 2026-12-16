"""Inspeciona os componentes novos com Chromium e dados exclusivamente fictícios."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
root=Path(__file__).resolve().parents[1]
html=(root/'dist/EvoluForce-F20-r15-TESTE.html').read_text();results=[]
with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
  for w,h in [(320,740),(390,844),(768,1024),(1024,768),(1366,820),(832,384)]:
    for tema in ['light','dark']:
      compacto=w<=760 or (w<=950 and h<=500)
      ctx=browser.new_context(offline=True,viewport={'width':w,'height':h},color_scheme=tema,reduced_motion='reduce');page=ctx.new_page();page.set_default_timeout(5000);erros=[];page.on('pageerror',lambda e:erros.append(str(e)))
      def check(nome,ok):
        results.append(dict(largura=w,altura=h,tema=tema,caso=nome,status='PASS' if ok else 'FAIL'));assert ok,nome
      def rota(nome):
        if compacto and page.locator('#menu').is_hidden():page.locator('#menu-compacto').click()
        page.locator('#menu a[href="#'+nome+'"]').click()
        expect(page.locator("#painel-"+nome)).to_be_visible()
      def fit():return page.evaluate('document.documentElement.scrollWidth <= innerWidth')
      try:
        page.set_content(html);expect(page.locator('.dashboard-kpi')).to_have_count(3)
        check('gráfico semanal em faixa própria',page.locator('#dashboard-resumo > .dashboard-semana').is_visible() and page.locator('.dashboard-semana rect').count()==7)
        check('contagem inicial verdadeira',page.locator('.dashboard-semana').inner_text()=='0 avaliações nos últimos 7 dias')
        check('indicadores de mesma altura',page.locator('.dashboard-kpi').evaluate_all('els=>Math.max(...els.map(e=>e.offsetHeight))-Math.min(...els.map(e=>e.offsetHeight))<=1'))
        check('recolher somente em tela larga',page.locator('#lateral-recolher').is_visible()!=compacto)
        if not compacto:
          page.locator('#lateral-recolher').click();check('barra compacta',page.locator('.lateral').evaluate('(e)=>e.getBoundingClientRect().width<=80'))
          check('rótulos acessíveis preservados',page.locator('#menu a').evaluate_all('els=>els.every(e=>e.getAttribute("aria-label"))'))
          rota('avaliados');check('rota com lateral recolhida',page.locator('#painel-avaliados').is_visible() and fit())
          if w==1366:page.screenshot(path=str(root/'evidencias'/f'lateral-1366-{tema}.png'))
          page.locator('#lateral-recolher').click();check('expansão restaura navegação',page.locator('#lateral-recolher').get_attribute('aria-expanded')=='true')
        else:rota('avaliados')
        page.locator('#av-novo').click();check('identificação aberta e saúde/rotina recolhidas',page.locator('.cadastro-secao').evaluate_all('els=>els.map(e=>e.open)')==[True,False,False])
        page.locator('#av-nome').fill('Pessoa Polimento');page.locator('.cadastro-secao summary').nth(1).click();page.locator('#av-restricoes').fill('Registro fictício de saúde');page.locator('.cadastro-secao summary').nth(1).click();page.locator('.cadastro-secao summary').nth(2).click();page.locator('#av-rotina').fill('Rotina fictícia');page.locator('.cadastro-secao summary').nth(2).click()
        if w==390:page.screenshot(path=str(root/'evidencias'/f'cadastro-390-{tema}.png'))
        page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible();check('dados de seções recolhidas persistem no perfil', 'Registro fictício de saúde' in page.locator('#av-perfil-dados').text_content() and 'Rotina fictícia' in page.locator('#av-perfil-dados').text_content())
        rota('configuracoes');expect(page.locator('.relatorio-previa')).to_be_visible();page.get_by_label('Nome do profissional',exact=True).fill('Profissional Teste');page.get_by_label('CREF',exact=True).fill('000000-G/PR');page.get_by_label('Estabelecimento',exact=True).fill('Academia Teste');page.locator('#profissional input[type=color]').fill('#336699');check('prévia reage às entradas', 'Profissional Teste' in page.locator('.relatorio-previa').inner_text() and '000000-G/PR' in page.locator('.relatorio-previa').inner_text() and page.locator('.relatorio-previa rect').get_attribute('fill')=='#336699')
        check('prévia sem overflow',fit());check('sem exceções JS',not erros)
        if w==390:page.locator('.relatorio-previa').screenshot(path=str(root/'evidencias'/f'previa-390-{tema}.png'))
      except Exception as exc:results.append(dict(largura=w,altura=h,tema=tema,status='FAIL',erro=str(exc)[:1200],js=erros))
      finally:ctx.close()
  browser.close()
(root/'evidencias/interface-r15-polimento.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print('PASS',sum(r['status']=='PASS' for r in results),'FAIL',sum(r['status']=='FAIL' for r in results));print([r for r in results if r['status']=='FAIL'])
if any(r['status']=='FAIL' for r in results):raise SystemExit(1)
