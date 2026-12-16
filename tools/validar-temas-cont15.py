"""Valida temas e proteções CSS no Chromium, sem dados reais ou acesso ao cofre.
O HTML anterior é opcional para confrontar os tokens semânticos.
"""
from pathlib import Path
import json
import sys
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
html=(root/'dist/EvoluForce-F20-r50-cont15-TESTE.html').read_text()
antigo=Path(sys.argv[1]).read_text() if len(sys.argv)>1 else None
chaves=['fundo','superficie','texto','muted','borda','controle-borda','realce','realce-texto','acento','acento-texto','acento-suave','selecionado','ativo','verde','vermelho','foco','sombra','aviso','aviso-fundo','sombra-elevada','suave']
resultados=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for sistema,tema,campo in [('light','sistema','interno'),('dark','sistema','interno'),('light','escuro','interno'),('dark','claro','interno'),('dark','escuro','externo'),('light','claro','externo')]:
        def conferir(conteudo):
            page=browser.new_page(viewport={'width':390,'height':844},color_scheme=sistema,reduced_motion='reduce')
            erros=[];page.on('pageerror',lambda e:erros.append(str(e)))
            page.set_content(conteudo,wait_until='domcontentloaded')
            page.evaluate('([tema,campo])=>{document.documentElement.dataset.tema=tema;document.documentElement.dataset.campo=campo}',[tema,campo])
            tokens=page.evaluate('(chaves)=>Object.fromEntries(chaves.map(c=>[c,getComputedStyle(document.documentElement).getPropertyValue("--"+c).trim()]))',chaves)
            expect(page.locator('#av-perfil')).to_be_hidden()
            page.locator('#menu-compacto').click();expect(page.locator('#menu')).to_be_visible()
            page.locator('#menu a[href="#configuracoes"]').click();expect(page.locator('#titulo')).to_have_text('Configurações')
            expect(page.locator('#menu-compacto')).to_have_css('transition-duration','0s')
            expect(page.locator('#profissional input[type=color]')).to_have_css('width','56px')
            page.emulate_media(media='print');expect(page.locator('.lateral')).to_be_hidden();expect(page.locator('#menu-compacto')).to_be_hidden()
            expect(page.locator('body')).to_have_css('background-color','rgb(255, 255, 255)');expect(page.locator('body')).to_have_css('color','rgb(0, 0, 0)')
            page.emulate_media(media='screen',forced_colors='active');expect(page.locator('#titulo')).to_be_visible();expect(page.locator('#menu-compacto')).to_be_visible()
            assert not erros,erros
            page.close();return tokens
        atual=conferir(html)
        if antigo is not None:assert atual==conferir(antigo),(sistema,tema,campo)
        esperado='#fff' if campo=='externo' else '#0a121c' if tema=='escuro' or (tema=='sistema' and sistema=='dark') else '#f4f6f8'
        assert atual['fundo']==esperado,(atual['fundo'],esperado)
        resultados.append({'sistema':sistema,'tema':tema,'campo':campo,'tokens':len(atual),'equivalencia_anterior':antigo is not None,'status':'PASS'})
        print('PASS',sistema,tema,campo,flush=True)
    browser.close()
(root/'evidencias/temas-cont15.json').write_text(json.dumps(resultados,ensure_ascii=False,indent=2))
