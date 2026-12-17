"""Regressão da navegação unificada no HTML distribuído (sem banco real)."""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
html=(root/'dist/EvoluForce-F20-r50-cont26-TESTE.html').read_text()
rotas=[('inicio','Início'),('avaliados','Avaliados'),('avaliacoes','Avaliações'),('evolucao','Evolução'),('estatistica','Estatística'),('biblioteca','Biblioteca'),('configuracoes','Configurações')]
result=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width,height in [(320,700),(390,844),(844,390),(768,1024),(1366,768)]:
        page=browser.new_page(viewport={'width':width,'height':height});page.set_default_timeout(4000)
        erros=[];page.on('pageerror',lambda e:erros.append(str(e)))
        page.set_content(html,wait_until='domcontentloaded')
        menu=page.locator('#menu');trigger=page.locator('#menu-compacto');mobile=trigger.is_visible()
        def abrir_menu():
            if mobile and not menu.is_visible():trigger.click();expect(menu).to_be_visible()
        def ir(rota,titulo):
            abrir_menu();link=menu.locator(f'a[href="#{rota}"]');link.click();expect(page.locator('#titulo')).to_have_text(titulo);expect(link).to_have_attribute('aria-current','page');assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(width,rota);assert not erros,erros
            if mobile:expect(menu).to_be_hidden()
        for rota,titulo in rotas:
            ir(rota,titulo)
            expect(page.locator('.aviso-global')).to_be_visible()
            assert page.locator('.aviso-global').count()==1
        ir('inicio','Início');assert page.locator('.hero-copy').count()==0
        expect(page.locator('.dashboard-arquivo')).to_be_visible()
        expect(page.locator('.dashboard-contexto')).to_be_visible();expect(page.locator('.dashboard-contexto button')).to_have_count(1)
        page.evaluate("window.raizesOriginais = [document.getElementById('analise-evolucao'),document.getElementById('analise-estatistica')]")
        # Atalhos históricos usam a avaliação real, não uma tela vazia.
        for legado in ['muscular','funcional','avaliacao-unificada']:
            page.evaluate('(r)=>location.hash=r',legado);expect(page.locator('#titulo')).to_have_text('Nova Avaliação');expect(page.locator('#ses-sair')).to_be_visible();expect(page.locator('#menu-compacto')).to_be_hidden();assert page.locator('#painel-planejado').count()==0
            page.locator('#ses-sair').click();expect(page.locator('#titulo')).to_have_text('Avaliações')
            if mobile:expect(trigger).to_be_visible()
        abrir_menu();assert menu.locator('a').count()==7
        if mobile:
            page.keyboard.press('Escape');expect(menu).to_be_hidden();expect(trigger).to_be_focused()
        if width==390:
            ir('biblioteca','Biblioteca')
            tabs=page.locator('.abas-biblioteca [role=tab]');expect(tabs.nth(0)).to_have_attribute('aria-selected','true');tabs.nth(0).focus();page.keyboard.press('ArrowLeft');expect(tabs.nth(2)).to_be_focused();expect(tabs.nth(2)).to_have_attribute('aria-selected','true');expect(page.locator('#biblioteca-area-2')).to_be_visible();page.keyboard.press('Home');expect(tabs.nth(0)).to_be_focused()
            ir('configuracoes','Configurações');tabs=page.locator('.config-navegacao [role=tab]');tabs.nth(0).focus();page.keyboard.press('ArrowDown');expect(tabs.nth(1)).to_be_focused();expect(tabs.nth(1)).to_have_attribute('aria-selected','true');page.keyboard.press('End');expect(tabs.nth(4)).to_have_attribute('aria-selected','true')
            tabs.nth(1).click();expect(page.locator('#modo-interface')).to_have_value('essencial');page.locator('[data-preferencia="modo-interface"]').get_by_role('button',name='Avançado',exact=True).click();expect(page.locator('html')).to_have_attribute('data-modo','avancado');tabs.nth(2).click();expect(page.locator('#ensaios-manuais')).to_be_visible();tabs.nth(1).click();page.locator('[data-preferencia="modo-interface"]').get_by_role('button',name='Essencial',exact=True).click();tabs.nth(2).click();expect(page.locator('#ensaios-manuais')).to_be_hidden();tabs.nth(4).click();expect(page.locator('#run')).to_be_visible()
            assert page.locator('#painel-configuracoes #av-trabalho').count()==1
            assert page.locator('#painel-avaliados #av-trabalho').count()==0
            ir('inicio','Início');page.locator('#inicio-nova').click();expect(page.locator('#selecionar-avaliado')).to_be_visible();page.keyboard.press('Escape');expect(page.locator('#selecionar-avaliado')).to_be_hidden()
            abrir_menu();menu.get_by_role('button',name='Nova avaliação',exact=True).click();expect(page.locator('#selecionar-avaliado')).to_be_visible();page.keyboard.press('Escape')
            ir('inicio','Início');page.screenshot(path='/mnt/data/CONT26-inicio-mobile.png');abrir_menu();page.screenshot(path='/mnt/data/CONT26-menu-mobile.png');page.keyboard.press('Escape')
            ir('avaliados','Avaliados');expect(page.locator('#av-novo')).to_be_visible()
            page.locator('#av-novo').click();page.locator('#av-nome').fill('Pessoa Sintética A');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
            expect(page.locator('#av-listagem')).to_be_hidden();expect(page.locator('#painel-avaliados')).to_have_attribute('data-perfil-aberto','true')
            assert page.locator('#av-perfil button').filter(has_text='Evolução').count()==1
            assert page.locator('#av-perfil button').filter(has_text='Estatística').count()==1
            assert 'fictício' not in page.locator('#av-form-titulo').inner_text()
            tabs=page.locator('.perfil-abas [role=tab]');tabs.nth(0).focus();page.keyboard.press('ArrowRight');expect(tabs.nth(1)).to_be_focused();expect(tabs.nth(1)).to_have_attribute('aria-selected','true');expect(page.locator('#perfil-area-1')).to_be_visible();page.keyboard.press('Home');expect(tabs.nth(0)).to_be_focused()

            page.locator('.perfil-abas button').filter(has_text='Evolução').click();expect(page.locator('#perfil-area-2 #perfil-analise-evolucao')).to_be_visible()
            ir('evolucao','Evolução');expect(page.locator('#painel-evolucao #analise-evolucao select')).to_be_visible();assert page.locator('#painel-evolucao #analise-evolucao select').input_value()
            ir('estatistica','Estatística');expect(page.locator('#painel-estatistica #analise-estatistica select')).to_be_visible()
            ir('avaliados','Avaliados');expect(page.locator('#perfil-area-2 #perfil-analise-evolucao')).to_be_visible();expect(page.locator('#perfil-area-2 #perfil-analise-evolucao select')).to_be_hidden()
            assert page.evaluate("window.raizesOriginais.every((r,i)=>r.parentElement.closest('section.painel').id===['painel-evolucao','painel-estatistica'][i])")
            page.locator('#av-perfil-fechar').click();expect(page.locator('#av-listagem')).to_be_visible();expect(page.locator('#painel-avaliados')).to_have_attribute('data-perfil-aberto','false')
            ir('avaliacoes','Avaliações');page.locator('#avaliacoes-aluno').select_option(label='Pessoa Sintética A');expect(page.locator('#avaliacoes-resumo')).to_contain_text('0 sessões concluídas')
            page.locator('#avaliacoes-medidas').click();expect(page.locator('#titulo')).to_have_text('Medidas anteriores');expect(page.locator('#fis-form')).to_be_hidden()
            ir('avaliacoes','Avaliações');page.locator('#avaliacoes-perfil').click();expect(page.locator('#perfil-area-1')).to_be_visible();expect(page.locator('#titulo')).to_have_text('Avaliados')
            ir('evolucao','Evolução');page.screenshot(path='/mnt/data/CONT26-evolucao-mobile.png')
            ir('avaliacoes','Avaliações');page.locator('#avaliacoes-nova').click();expect(page.locator('#selecionar-avaliado')).to_be_visible();page.locator('#seletor-lista button').filter(has_text='Pessoa Sintética A').click();expect(page.locator('#titulo')).to_have_text('Nova Avaliação');expect(page.locator('#ses-painel')).to_be_visible();expect(trigger).to_be_hidden();expect(page.locator('#ses-sair')).to_be_visible();assert not erros,erros
            page.get_by_text('Mais opções',exact=True).click();expect(page.locator('#ses-acoes')).to_have_attribute('data-opcoes-abertas','true');expect(page.locator('#ses-acoes')).to_have_css('position','static')
            page.get_by_text('Mais opções',exact=True).click();expect(page.locator('#ses-acoes')).to_have_attribute('data-opcoes-abertas','false');expect(page.locator('#ses-acoes')).to_have_css('position','sticky')
            expect(page.locator('label.campo-opcao').first).to_have_css('display','flex')
            page.screenshot(path='/mnt/data/CONT26-avaliacao-mobile.png')
            # Saída de coleta alterada deve solicitar confirmação e permitir cancelar.
            page.locator('#ses-campo-peso').fill('80');page.locator('#ses-sair').click();expect(page.locator('#confirmacao')).to_be_visible();page.keyboard.press('Escape');expect(page.locator('#confirmacao')).to_be_hidden();page.wait_for_function("location.hash === '#avaliar'");expect(page.locator('#titulo')).to_have_text('Nova Avaliação');expect(page.locator('#ses-campo-peso')).to_have_value('80')
            page.locator('#ses-campo-peso').fill('80');page.locator('#ses-campo-estatura').fill('180')
            expect(page.locator('#ses-salto')).to_be_visible();page.locator('#ses-salto').select_option(label='Observações do profissional');page.locator('#ses-campo-relatoProfissional').fill('Ensaio de navegação e relatório sem dados reais.')
            page.locator('#ses-salto').select_option(label='Revisão');page.get_by_role('button',name='Concluir e gerar PDF',exact=True).click();expect(page.locator('#titulo')).to_have_text('Avaliados');expect(page.locator('#av-pdf-pronto')).to_be_visible();expect(page.get_by_role('link',name='Baixar PDF',exact=True)).to_be_visible()
            # A aba Relatórios deve montar apenas os controles do PDF e seu período.
            page.locator('.perfil-abas button').filter(has_text='Relatórios').click()
            rel=page.locator('#perfil-analise-relatorios');expect(rel.get_by_role('button',name='Gerar PDF',exact=True)).to_be_visible()
            assert 'Reavaliações no período' not in rel.inner_text()
            assert rel.locator('.grafico-card').count()==0
            with page.expect_download() as dl:
                rel.get_by_role('button',name='Gerar PDF',exact=True).click()
            assert dl.value.suggested_filename.endswith('.pdf')
            dl.value.save_as(str(root/'evidencias/relatorio-perfil.pdf'))
            # Uma segunda ficha não pode herdar a análise nem o PDF anterior.
            page.locator('#av-perfil-fechar').click();page.locator('#av-novo').click();page.locator('#av-nome').fill('Pessoa Sintética B');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-pdf-pronto')).to_be_hidden()
            page.locator('.perfil-abas button').filter(has_text='Evolução').click();ir('evolucao','Evolução');page.locator('#analise-evolucao select').first.select_option(label='Pessoa Sintética A');expect(page.locator('#analise-evolucao')).to_contain_text('1 registros vigentes')
            ir('avaliados','Avaliados');expect(page.locator('#perfil-area-2 #perfil-analise-evolucao')).to_contain_text('0 registros vigentes')
            assert page.evaluate("window.raizesOriginais.every((r,i)=>r.parentElement.closest('section.painel').id===['painel-evolucao','painel-estatistica'][i])")
            assert page.evaluate("new Set([...document.querySelectorAll('[id]')].map(e=>e.id)).size === document.querySelectorAll('[id]').length")
            page.locator('.perfil-abas button').filter(has_text='Relatórios').click();expect(page.locator('#perfil-analise-relatorios')).to_contain_text('Registre uma avaliação para emitir o relatório')
            # CSV usa a mesma sessão e a lista filtrada, sem criar um cofre separado.
            ir('avaliados','Avaliados');page.locator('#av-perfil-fechar').click();page.get_by_text('Mais ferramentas da lista',exact=True).click();page.get_by_text('Importar novos cadastros CSV',exact=True).click()
            page.locator('#av-csv-entrada').set_input_files({'name':'ficticio.csv','mimeType':'text/csv','buffer':b'Nome;Nascimento;Turma\nPessoa Sintetica C;1990-01-01;Turma Azul\nPessoa Sintetica C;1991-01-01;Turma Verde'})
            page.locator('#av-csv-importar').click();expect(page.locator('#confirmacao')).to_be_visible();page.locator('#confirmacao').get_by_role('button',name='Importar lote',exact=True).click()
            expect(page.locator('#av-resumo')).to_contain_text('4 ativos');page.locator('#av-busca').fill('Pessoa Sintetica C');expect(page.locator('#av-lista article')).to_have_count(2)
            assert page.locator('#av-lista').inner_text().count('Ficha ')==2
            page.locator('#av-turma-filtro').select_option(label='Turma Azul');expect(page.locator('#av-lista article')).to_have_count(1)
            page.locator('#av-csv').click();expect(page.locator('#confirmacao')).to_be_visible();page.locator('#confirmacao').get_by_role('button',name='Preparar CSV',exact=True).click();expect(page.locator('#av-csv-download a')).to_be_visible()
            with page.expect_download() as csv_dl:page.locator('#av-csv-download a').click()
            csv_dl.value.save_as(str(root/'evidencias/lista-filtrada.csv'))
            exportado=(root/'evidencias/lista-filtrada.csv').read_text();assert 'Turma Azul' in exportado and 'Turma Verde' not in exportado
            page.locator('#av-busca').fill('');expect(page.locator('#av-csv-download')).to_be_hidden()
            # Lote de 47 novos registros: última página com um único cadastro.
            page.locator('#av-turma-filtro').select_option('')
            conteudo='Nome;Nascimento;Turma\n'+'\n'.join(f'Pessoa Z Sintetica {i:02d};1990-01-01;Turma Paginacao' for i in range(47))
            page.locator('#av-csv-entrada').set_input_files({'name':'paginacao.csv','mimeType':'text/csv','buffer':conteudo.encode()})
            page.locator('#av-csv-importar').click();expect(page.locator('#confirmacao')).to_be_visible();page.locator('#confirmacao').get_by_role('button',name='Importar lote',exact=True).click()
            expect(page.locator('#av-resumo')).to_contain_text('51 ativos');expect(page.locator('#av-lista article')).to_have_count(50)
            expect(page.locator('#av-prev')).to_be_disabled();expect(page.locator('#av-next')).to_be_enabled();page.locator('#av-next').click()
            expect(page.locator('#av-pagina')).to_have_text('Página 2 de 2');expect(page.locator('#av-lista article')).to_have_count(1)
            expect(page.locator('#av-next')).to_be_disabled();page.locator('#av-lista .lista-mais summary').click();page.locator('#av-lista').get_by_role('button',name='Arquivar',exact=True).click()
            expect(page.locator('#av-resumo')).to_contain_text('50 ativos');expect(page.locator('#av-lista article')).to_have_count(50)
            expect(page.locator('#av-prev')).to_be_disabled();expect(page.locator('#av-next')).to_be_disabled();expect(page.locator('#av-paginacao')).to_be_hidden()
            page.locator('#av-filtro').select_option('arquivados');expect(page.locator('#av-lista article')).to_have_count(1)
            page.locator('#av-lista .lista-mais summary').click();page.locator('#av-lista').get_by_role('button',name='Reativar',exact=True).click();expect(page.locator('#av-lista')).to_contain_text('Nenhum avaliado encontrado')
            page.locator('#av-filtro').select_option('ativos');expect(page.locator('#av-resumo')).to_contain_text('51 ativos')
            expect(page.locator('#av-prev')).to_be_disabled();expect(page.locator('#av-next')).to_be_enabled()
            result.append({'caso':'paginacao 51, arquivamento da última página e reativação','status':'PASS'})
            ir('inicio','Início');page.get_by_role('link',name='Abrir arquivo de trabalho',exact=True).click();expect(page.locator('#titulo')).to_have_text('Configurações');expect(page.locator('#config-secao-2')).to_be_visible();assert not erros,erros
            expect(page.locator('#av-trabalho-salvar')).to_be_disabled()
            assert 'criptografia' in page.locator('#av-trabalho-estado').inner_text()

            result.append({'caso':'dois avaliados, perfil, análise independente, histórico, nova avaliação, conclusão, PDF visível e arquivo de trabalho','status':'PASS'})
        if width==1366:
            ir('avaliados','Avaliados');page.locator('#av-novo').click();page.locator('#av-nome').fill('Pessoa Sintética Desktop');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible();expect(page.locator('#av-listagem')).to_be_visible();expect(page.locator('#painel-avaliados')).to_have_attribute('data-perfil-aberto','true');expect(page.locator('#av-listagem')).to_have_css('grid-column','1');page.locator('#av-perfil-fechar').click();expect(page.locator('#av-listagem')).to_have_css('grid-column','1 / -1')
            ir('inicio','Início');page.screenshot(path='/mnt/data/CONT26-menu-desktop.png');page.locator('#lateral-recolher').click();expect(menu.locator('a[href="#estatistica"]')).to_be_visible();ir('estatistica','Estatística')
        assert not erros,erros
        result.append({'viewport':[width,height],'rotas':7,'status':'PASS'})
        print('PASS',width,height,flush=True);page.close()
    browser.close()
(root/'evidencias/navegacao-cont26.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
