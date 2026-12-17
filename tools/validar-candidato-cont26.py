"""Fluxo integral do HTML candidato com dados fictícios. Não é homologação IndexedDB/PWA.
Testa duas sessões reais da interface, valores anteriores, comparabilidade, PDF e isolamento.
"""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
html=(root/'dist-candidato/EvoluForce-F20-r50-cont26-CANDIDATO.html').read_text()
resultados=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':360,'height':800},accept_downloads=True,reduced_motion='reduce')
    page.set_default_timeout(6000)
    erros=[]; violacoes=[]
    page.on('pageerror',lambda e:erros.append(str(e)))
    page.on('console',lambda m:violacoes.append(m.text) if m.type=='error' and ('Content Security Policy' in m.text or 'Refused to' in m.text) else None)
    page.set_content(html,wait_until='domcontentloaded')
    def ir(rota,titulo):
        page.locator('#menu-compacto').click();page.locator(f'#menu a[href="#{rota}"]').click();expect(page.locator('#titulo')).to_have_text(titulo)
    def novo(nome):
        page.locator('#av-novo').click();page.locator('#av-nome').fill(nome);page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
    def sessao(data,peso,forca,criar=False):
        page.locator('#av-perfil').get_by_role('button',name='Nova avaliação',exact=True).click();expect(page.locator('#ses-painel')).to_be_visible()
        page.locator('#ses-campo-data').fill(data);page.locator('#ses-campo-peso').fill(str(peso));page.locator('#ses-campo-estatura').fill('180')
        if not criar:
            expect(page.locator('.referencia-anterior').first).to_contain_text('80 kg');expect(page.locator('.referencia-anterior').first).to_contain_text('2026-10-01')
        page.get_by_role('button',name='Avaliação rápida · força',exact=True).click()
        page.locator('#ses-salto').select_option(label='Força Membros superiores')
        direita=page.locator('.forca-lado[data-lado="direito"]').locator('fieldset').first
        direita.get_by_label('Força registrada',exact=True).fill(str(forca))
        # Um teste parcial não pode concluir silenciosamente.
        page.locator('#ses-salto').select_option(label='Revisão')
        expect(page.locator('.revisao-linha[data-situacao="pendencia"]')).to_contain_text('Força Membros superiores')
        expect(page.get_by_role('button',name='Concluir avaliação',exact=True)).to_be_disabled()
        page.locator('.revisao-linha[data-situacao="pendencia"]').get_by_role('button',name='Conferir',exact=True).click()
        direita=page.locator('.forca-lado[data-lado="direito"]').locator('fieldset').first
        direita.get_by_text('Dados obrigatórios do teste',exact=True).click()
        direita.get_by_label('Mão dominante',exact=True).select_option('direito')
        direita.get_by_label('Ajuste do dinamômetro',exact=True).fill('2')
        direita.get_by_label('Posição corporal',exact=True).fill('Sentada, configuração sintética')
        lista=direita.get_by_label('Dinamômetro de preensão do catálogo')
        if criar:
            direita.get_by_text('Cadastrar dinamômetro de preensão',exact=True).click()
            form=direita.locator('form');form.get_by_label('Nome de identificação').fill('Dinamômetro sintético A');form.get_by_role('button',name='Salvar equipamento',exact=True).click()
            expect(lista).not_to_have_value('')
        else:
            lista.select_option(label=lista.locator('option').last.inner_text())
            expect(lista).not_to_have_value('')
        page.locator('#ses-salto').select_option(label='Revisão')
        expect(page.locator('.revisao-linha[data-situacao="pendencia"]')).to_have_count(0)
        expect(page.locator('.revisao-linha[data-situacao="registrada"]').filter(has_text='Força Membros superiores')).to_be_visible()
        page.screenshot(path=str(root/'evidencias/revisao-cont26.png'))
        page.get_by_role('button',name='Concluir avaliação',exact=True).click();expect(page.locator('#av-perfil')).to_be_visible();expect(page.locator('#titulo')).to_have_text('Avaliados')
    ir('avaliados','Avaliados');novo('Pessoa Sintética A');sessao('2026-10-01',80,300,True);sessao('2026-11-01',75,330)
    resultados.append('Duas sessões de preensão, mesmo equipamento e configuração, com referência anterior e revisão de pendências')
    page.locator('.perfil-abas [role=tab]').nth(2).click()
    perfil=page.locator('#perfil-analise-evolucao');expect(perfil).to_contain_text('2 comparáveis')
    expect(perfil.locator('.comparacoes-lista')).to_contain_text('Diferença 30 N')
    perfil.get_by_label('Filtrar comparativo',exact=True).select_option('comparavel');expect(perfil.locator('.comparacoes-lista article')).to_have_count(2)
    page.screenshot(path=str(root/'evidencias/evolucao-cont26.png'))
    page.locator('.perfil-abas [role=tab]').nth(3).click();stats=page.locator('#perfil-analise-estatistica')
    stats.get_by_label('Somente séries comparáveis em duas ou mais datas',exact=True).check()
    expect(stats).to_contain_text('2 de 2 registros no período');expect(stats).to_contain_text('Média 315');expect(stats.locator('table tbody tr')).to_have_count(2)
    stats.get_by_label('Buscar indicador',exact=True).fill('Força relativa');stats.get_by_role('button',name='Filtrar indicadores',exact=True).click();expect(stats.get_by_label('Indicador',exact=True).locator('option')).to_have_count(1)
    expect(stats).to_contain_text('N/kg');page.screenshot(path=str(root/'evidencias/estatistica-cont26.png'))
    stats.get_by_label('De',exact=True).fill('2026-12-01');stats.get_by_label('Até',exact=True).fill('2026-11-01');expect(stats).to_contain_text('A data inicial deve ser anterior ou igual à final.')
    stats.get_by_role('button',name='Histórico completo',exact=True).click();expect(stats).to_contain_text('2 registros vigentes')
    resultados.append('Diferença 30 N, média 315 N, filtro por comparabilidade e nome, período inválido e restauração do histórico')
    page.locator('.perfil-abas [role=tab]').nth(4).click();rel=page.locator('#perfil-analise-relatorios')
    rel.get_by_label('Tipo de relatório').select_option('comparativo')
    with page.expect_download() as dl:rel.get_by_role('button',name='Gerar PDF',exact=True).click()
    arquivo=root/'evidencias/candidato-comparativo-cont26.pdf';dl.value.save_as(str(arquivo));assert arquivo.read_bytes().startswith(b'%PDF-')
    page.locator('#av-perfil-fechar').click();novo('Pessoa Sintética B');page.locator('.perfil-abas [role=tab]').nth(2).click();expect(page.locator('#perfil-analise-evolucao')).to_contain_text('0 registros vigentes')
    ir('evolucao','Evolução');page.locator('#analise-evolucao select').first.select_option(label='Pessoa Sintética A');expect(page.locator('#analise-evolucao')).to_contain_text('2 registros vigentes')
    ir('avaliados','Avaliados');expect(page.locator('#perfil-analise-evolucao')).to_contain_text('0 registros vigentes')
    resultados.append('PDF comparativo efetivamente baixado, seleção global e ficha B permanecem isoladas')
    ir('biblioteca','Biblioteca');page.locator('#eq-busca').fill('não existe');expect(page.locator('#eq-lista')).to_contain_text('Nenhum equipamento corresponde');page.locator('#eq-busca').fill('Dinamômetro sintético A');expect(page.locator('#eq-lista')).to_contain_text('Dinamômetro sintético A')
    resultados.append('Biblioteca: busca de equipamentos com estado vazio e retorno do registro')
    # Controles de segurança e diagnóstico continuam presentes no candidato e nos dois modos.
    ir('configuracoes','Configurações');tabs=page.locator('.config-navegacao [role=tab]');tabs.nth(1).click();page.locator('[data-preferencia="modo-interface"]').get_by_role('button',name='Avançado',exact=True).click();tabs.nth(4).click();expect(page.locator('#run')).to_be_visible()
    tabs.nth(1).click();page.locator('[data-preferencia="modo-interface"]').get_by_role('button',name='Essencial',exact=True).click();tabs.nth(4).click();expect(page.locator('#run')).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not erros,erros;assert not violacoes,violacoes
    resultados.append('Essencial e Avançado, diagnóstico acessível, 360 px sem overflow, sem exceção JavaScript/CSP observada')
    browser.close()
(root/'evidencias/candidato-cont26.json').write_text(json.dumps({'status':'PASS','escopo':'HTML candidato isolado; não é armazenamento nativo','casos':resultados},ensure_ascii=False,indent=2))
print('PASS candidato:',len(resultados),'grupos de fluxos',flush=True)
