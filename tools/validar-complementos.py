"""F08-r02: formulários de coleta, JP7, auditoria e isolamento em Chromium offline."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
results = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--no-sandbox'])
    for width in (320, 360, 768, 1440):
        ctx = browser.new_context(offline=True, viewport={'width': width, 'height': 900})
        page = ctx.new_page()
        page.set_default_timeout(5000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_content(next((root / 'dist').glob('EvoluForce-*-TESTE.html')).read_text())

        def check(name, condition):
            results.append({'width': width, 'case': name, 'status': 'PASS' if condition else 'FAIL'})
            assert condition, (width, name)

        def route(name):
            link = page.locator(f'#menu a[href="#{name}"]')
            link.click()
            expect(link).to_have_attribute('aria-current', 'page')

        def fill(k, v):
            page.locator('#fis-med-' + k).fill(str(v))

        def preview():
            page.locator('#fis-calcular').click()
            return page.locator('#fis-resultados').inner_text()

        def save():
            page.once('dialog', lambda d: d.accept())
            page.locator('#fis-salvar').click()
            expect(page.locator('#fis-status')).to_have_text('Avaliação fictícia registrada.')

        route('avaliados')
        for _ in range(2):
            page.locator('#av-novo').click()
            page.locator('#av-nome').fill('Homônimo fictício')
            page.locator('#av-nascimento').fill('1996-01-01')
            page.locator('#av-form button[type=submit]').click()
        route('fisica')
        page.locator('#fis-aluno').select_option(index=1)
        page.locator('#fis-equipamento').fill('Balança fictícia — modelo A')
        for k, v in {'peso': 80, 'gordura': 25, 'muscularPct': 35, 'idadeMetabolica': 32, 'tmbInformada': 1700, 'indiceVisceral': 8}.items():
            fill(k, v)
        check('índice sem escala bloqueia prévia', preview() == '' and 'Confira' in page.locator('#fis-status').inner_text())
        page.locator('#fis-escala-visceral').fill('Índice de 1 a 30')
        check('massa livre e gordura independentes de músculo', 'Massa livre de gordura (kg): 60' in preview())
        save()
        hist = page.locator('#fis-historico').inner_text()
        check('indicadores BIA preservados', all(x in hist for x in ['Músculo informado (%): 35', 'Idade metabólica informada (anos): 32', 'Índice de gordura visceral', 'Escala visceral declarada: Índice de 1 a 30']))
        check('sem overflow BIA', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        page.locator('#fis-aluno').select_option(index=2)
        check('homônimo separado e escala limpa', page.locator('#fis-historico article').count() == 0 and page.locator('#fis-escala-visceral').input_value() == '')
        page.locator('#fis-metodo').select_option('antropometria')
        page.locator('#fis-equipamento').fill('Adipômetro e fita fictícios')
        page.locator('#fis-protocolo').select_option('jp7-m-v1')
        for k in ['peitoral','axilar','triceps','subescapular','abdominal','suprailiaca','coxa']:
            fill(k, 20)
        fill('peso', 80)
        check('nove pontos de dobras e quinze perímetros', page.locator('#fis-dobras input').count() == 9 and page.locator('#fis-circ input').count() == 15)
        check('idade automática JP7', page.locator('#fis-idade').input_value() == '30' and page.locator('#fis-idade').get_attribute('readonly') is not None)
        r = preview()
        check('JP7 calcula sete pontos sem imputar nove', 'Soma de 7 dobras (mm): 140' in r and 'Soma de 9 dobras (mm): Não informado' in r and 'Gordura corporal (%): 19,98' in r)
        fill('biceps', 10)
        fill('panturrilha', 10)
        for field in page.locator('#fis-circ input').all():
            field.fill('30')
        r = preview()
        check('somatórios separados e JP7 invariável', 'Soma de 7 dobras (mm): 140' in r and 'Soma de 9 dobras (mm): 160' in r and 'Soma de 15 perímetros (cm): 450' in r and 'Gordura corporal (%): 19,98' in r)
        check('proporções regionais rotuladas', 'MMSS (%): 18,75' in r and 'MMII (%): 18,75' in r and 'tronco (%): 62,5' in r)
        page.locator('#fis-protocolo').select_option('jp7-f-v1')
        check('JP7 feminino selecionável', 'Gordura corporal (%): 26,71' in preview())
        check('sem overflow antropometria', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        save()
        check('JP7 salva no UUID selecionado', 'jp7-f-v1' in page.locator('#fis-historico').inner_text() and page.locator('#fis-historico article').count() == 1)
        page.locator('#fis-aluno').select_option(index=1)
        check('histórico BIA segue independente', 'Índice de gordura visceral' in page.locator('#fis-historico').inner_text() and 'jp7-f-v1' not in page.locator('#fis-historico').inner_text())
        page.locator('#fis-historico article').get_by_role('button', name='Revisar avaliação').click()
        check('revisão recupera escala e percentual muscular', page.locator('#fis-escala-visceral').input_value() == 'Índice de 1 a 30' and page.locator('#fis-med-muscularPct').input_value() == '35')
        route('avaliados')
        page.locator('#av-bloquear').click()
        route('fisica')
        check('encerramento limpa dados', page.locator('#fis-conteudo').is_hidden() and page.locator('#fis-escala-visceral').input_value() == '')
        check('sem erros JS', not errors)
        ctx.close()
    browser.close()
(root / 'evidencias/interface-complementos-f08-r02.json').write_text(json.dumps(results, ensure_ascii=False, indent=2))
print(len(results), 'PASS')
