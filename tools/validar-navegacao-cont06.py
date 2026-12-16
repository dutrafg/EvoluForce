"""Regressão de navegação responsiva usando o HTML efetivamente distribuído."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

html = Path(__file__).resolve().parents[1] / 'dist/EvoluForce-F20-r50-cont06-TESTE.html'
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for largura, altura, menu in [(390, 844, '#menu-inferior'), (1366, 768, '#menu')]:
        page = browser.new_page(viewport={'width': largura, 'height': altura})
        erros = []
        page.on('pageerror', lambda erro: erros.append(str(erro)))
        page.set_content(html.read_text(), wait_until='domcontentloaded')
        expect(page.locator(menu)).to_be_visible()
        expect(page.locator('#menu' if menu == '#menu-inferior' else '#menu-inferior')).to_be_hidden()
        for rota, titulo in [('avaliados','Avaliados'),('biblioteca','Biblioteca'),('configuracoes','Configurações'),('inicio','Início')]:
            page.locator(f'{menu} a[href="#{rota}"]').click()
            expect(page.locator('#titulo')).to_have_text(titulo)
            expect(page.locator(f'{menu} a[href="#{rota}"]')).to_have_attribute('aria-current','page')
        assert not erros, erros
        print(f'PASS {largura}x{altura}: quatro destinos acessíveis e rota ativa sinalizada')
        page.close()
    browser.close()
