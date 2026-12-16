"""Ensaio de interface offline sem acesso à origem de arquivos do sistema.
A criptografia e a reabertura do arquivo são ensaiadas separadamente em Node.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
raiz=Path(__file__).resolve().parents[1]
html=(raiz/'dist/EvoluForce-F20-r18-TESTE.html').read_text()
resultados=[]
with sync_playwright() as pw:
    navegador=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w,h,tema in [(390,844,'dark'),(1366,820,'light')]:
        ctx=navegador.new_context(offline=True,viewport={'width':w,'height':h},color_scheme=tema,accept_downloads=True)
        pagina=ctx.new_page();pagina.set_default_timeout(3500);erros=[];pagina.on('pageerror',lambda e:erros.append(str(e)))
        def check(nome,cond):
            resultados.append({'largura':w,'tema':tema,'caso':nome,'status':'PASS' if cond else 'FAIL'});assert cond,nome
        def botao(nome):return pagina.get_by_role('button',name=nome,exact=True)
        def etapa(nome):
            if w<=760:pagina.locator('#ses-salto').select_option(label=nome)
            else:botao(nome).click()
        try:
            pagina.set_content(html)
            pagina.locator('#inicio-arquivo-trabalho').click();expect(pagina.locator('#av-trabalho')).to_be_visible()
            check('Atalho abre o arquivo de trabalho',pagina.locator('#av-trabalho').get_attribute('open') is not None)
            check('Ambiente sem Web Crypto mostra bloqueio em vez de prometer gravação',pagina.locator('#av-trabalho-salvar').is_disabled() and 'criptografia' in pagina.locator('#av-trabalho-estado').inner_text())
            pagina.locator('#av-novo').click();pagina.locator('#av-nome').fill('Pessoa Teste Fictícia');pagina.locator('#av-nascimento').fill('1956-12-15');pagina.locator('#av-sexoSft').select_option('feminino');pagina.locator('#av-form button[type=submit]').click();expect(pagina.locator('#av-perfil')).to_be_visible()
            botao('Nova avaliação').click();expect(pagina.locator('#ses-painel')).to_be_visible()
            etapa('Senior Fitness Test');p=pagina.locator('.teste-posicao[data-protocolo="sft-cadeira-v1"]');p.get_by_role('button',name='Registrar Sentar e levantar (30 s)',exact=True).click();p.get_by_label('Repetições',exact=True).fill('14')
            etapa('Revisão');check('Revisão mostra duração ausente','30 s' in pagina.locator('.pendencias-coleta').inner_text());botao('Concluir avaliação').click();check('Não conclui teste inválido',pagina.locator('#ses-painel').is_visible() and '30 s' in pagina.locator('#ses-status').inner_text())
            botao('Corrigir · Senior Fitness Test').click();p=pagina.locator('.teste-posicao[data-protocolo="sft-cadeira-v1"]');p.get_by_role('button',name='Confirmar 30 s executados',exact=True).click()
            check('Duração confirmada somente por ação explícita',p.get_by_label('Duração efetiva (s) · esperado 30').input_value()=='30')
            check('Cinco níveis e um nível destacado',p.locator('.escala-sft-nivel').count()==5 and p.locator('.escala-sft-nivel[data-ativo=true]').count()==1)
            check('Sem overflow na classificação',pagina.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            etapa('Observações do profissional');pagina.locator('#ses-campo-relatoProfissional').fill('Relato fictício de continuidade.')
            etapa('Revisão');check('Pendência desaparece após correção',pagina.locator('.pendencias-coleta').count()==0)
            botao('Concluir e gerar PDF').click();expect(pagina.locator('#av-confirmacao-sessao')).to_be_visible();check('Conclusão aparece no histórico','Sessões concluídas · 1' in pagina.locator('#av-perfil-dados').inner_text())
            check('Status diferencia memória de arquivo','Salve o arquivo de trabalho' in pagina.locator('#av-confirmacao-sessao').inner_text())
            expect(pagina.locator('#av-pdf-pronto')).to_be_visible()
            with pagina.expect_download(timeout=5000) as dl:pagina.get_by_role('link',name='Baixar PDF',exact=True).click()
            pdf=raiz/'evidencias'/f'avaliacao-r18-{w}.pdf';dl.value.save_as(str(pdf));check('PDF disponível após concluir',pdf.read_bytes().startswith(b'%PDF-1.4'))
            botao('Salvar dados em arquivo de trabalho').click();check('Acesso ao arquivo diretamente da conclusão',pagina.locator('#av-trabalho').get_attribute('open') is not None)
            check('Sem erros JS',not erros);check('Sem overflow final',pagina.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            pagina.screenshot(path=str(raiz/'evidencias'/f'arquivo-r18-{w}.png'))
        except Exception as e:
            resultados.append({'largura':w,'status':'FAIL','erro':str(e)[:1200],'errosJS':erros});pagina.screenshot(path=str(raiz/'evidencias'/f'falha-r18-{w}.png'))
        finally:ctx.close()
    navegador.close()
(raiz/'evidencias/interface-r18-arquivo.json').write_text(json.dumps(resultados,ensure_ascii=False,indent=2))
print('PASS',sum(x['status']=='PASS' for x in resultados),'FAIL',sum(x['status']=='FAIL' for x in resultados));print([x for x in resultados if x['status']=='FAIL'])
if any(x['status']=='FAIL' for x in resultados):raise SystemExit(1)
