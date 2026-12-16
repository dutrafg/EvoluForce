"""Revalida a coleta bilateral, a ordem do SFT e a exportação integral da sessão."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
import json
root=Path(__file__).resolve().parents[1]
html=(root/'dist/EvoluForce-F20-r17-TESTE.html').read_text(); results=[]
(root/'exemplos-pdf').mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for width,height,theme in [(320,740,'light'),(390,844,'dark'),(768,1024,'light'),(1366,820,'dark')]:
        context=browser.new_context(offline=True,viewport={'width':width,'height':height},color_scheme=theme,accept_downloads=True)
        page=context.new_page();page.set_default_timeout(5000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        def check(name,cond):
            results.append({'width':width,'theme':theme,'case':name,'status':'PASS' if cond else 'FAIL'});assert cond,name
        def button(name):return page.get_by_role('button',name=name,exact=True)
        def stage(name):
            if width<=760:page.locator('#ses-salto').select_option(label=name)
            else:button(name).click()
        def nooverflow():return page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        def forca(tipo,valorD,valorE):
            stage('Força Membros '+('inferiores' if tipo=='inferior' else 'superiores'))
            check(tipo+' · dois lados visíveis',page.locator('.forca-lado h3').all_text_contents()==['Lado direito','Lado esquerdo'])
            for lado,valor in [('direito',valorD),('esquerdo',valorE)]:
                painel=page.locator('.forca-lado[data-lado="'+lado+'"]')
                painel.get_by_text('Dados obrigatórios do teste',exact=True).click()
                if tipo=='inferior':
                    painel.get_by_label('Movimento de membro inferior',exact=True).fill('Extensão de joelho')
                    painel.get_by_label('Grupo muscular',exact=True).fill('Quadríceps')
                else:
                    painel.get_by_label('Mão dominante').select_option('direito')
                    painel.get_by_label('Ajuste do dinamômetro',exact=True).fill('2')
                painel.get_by_label('Posição corporal',exact=True).fill('Sentado')
                painel.get_by_label('Identificação do equipamento',exact=True).fill('Equipamento de ensaio')
                painel.get_by_label('Força registrada',exact=True).fill(valor)
            check(tipo+' · valores isolados',page.locator('.forca-lado[data-lado="direito"]').get_by_label('Força registrada',exact=True).input_value()==valorD and page.locator('.forca-lado[data-lado="esquerdo"]').get_by_label('Força registrada',exact=True).input_value()==valorE)
            check(tipo+' · sem overflow',nooverflow())
            if width==390:page.locator('#ses-campos').screenshot(path=str(root/'evidencias'/('forca-'+tipo+'-390-dark.png')))
        try:
            page.set_content(html)
            if width<=760:page.locator('#menu-compacto').click()
            page.locator('#menu a[href="#avaliados"]').click();page.locator('#av-novo').click();page.locator('#av-nome').fill('Pessoa fictícia de ensaio');page.locator('#av-nascimento').fill('1956-12-15');page.locator('#av-sexoSft').select_option('feminino');page.locator('#av-form button[type=submit]').click();expect(page.locator('#av-perfil')).to_be_visible()
            button('Nova avaliação').click();expect(page.locator('#ses-painel')).to_be_visible()
            page.locator('#ses-campo-peso').fill('80');page.locator('#ses-campo-estatura').fill('170');page.locator('#ses-campo-avaliador').fill('Avaliador de ensaio')
            forca('inferior','220','205');forca('superior','310','285')
            stage('Força Membros inferiores');check('Retorno preserva os dois lados',page.locator('.forca-lado').nth(0).get_by_label('Força registrada',exact=True).input_value()=='220' and page.locator('.forca-lado').nth(1).get_by_label('Força registrada',exact=True).input_value()=='205')
            stage('Senior Fitness Test')
            ordem=['sft-cadeira-v1','sft-braco-v1','sft-alcance-v1','sft-costas-v1','sft-agilidade-v1','sft-caminhada-v1']
            check('Seis testes na ordem definida',page.locator('.teste-posicao').evaluate_all('els=>els.map(e=>e.dataset.protocolo)')==ordem)
            check('Marcha estacionária ausente na nova coleta',page.locator('#ses-campos').get_by_text('Marcha estacionária',exact=False).count()==0)
            if width==390:page.locator('#ses-campos').screenshot(path=str(root/'evidencias'/'sft-390-dark.png'))
            # A ordem não muda quando o último teste é preenchido primeiro.
            for protocolo in reversed(ordem):
                painel=page.locator('.teste-posicao[data-protocolo="'+protocolo+'"]')
                painel.get_by_role('button',name='Registrar',exact=False).click()
                if protocolo in ['sft-cadeira-v1','sft-braco-v1']:
                    painel.get_by_label('Repetições',exact=True).fill('12' if protocolo=='sft-cadeira-v1' else '16');painel.get_by_label('Duração efetiva (s) · esperado 30',exact=True).fill('30')
                    if protocolo=='sft-braco-v1':painel.get_by_label('Braço testado').select_option('direito');painel.get_by_label('Carga utilizada (kg)',exact=True).fill('2')
                elif protocolo=='sft-caminhada-v1':painel.get_by_label('Distância (m)',exact=True).fill('610');painel.get_by_label('Duração efetiva (s) · esperado 360',exact=True).fill('360')
                elif protocolo=='sft-agilidade-v1':painel.get_by_label('Tempo (s)',exact=True).fill('6,2')
                else:
                    painel.get_by_label('Perna estendida' if protocolo=='sft-alcance-v1' else 'Mão por cima').select_option('direito');painel.get_by_label('Distância (cm)',exact=True).fill('-4' if protocolo=='sft-alcance-v1' else '0')
            check('Ordem fixa após preenchimento inverso',page.locator('.teste-posicao').evaluate_all('els=>els.map(e=>e.dataset.protocolo)')==ordem)
            check('SFT preenchido sem overflow',nooverflow());check('Seis classificações visíveis',page.locator('.sft-classificacao:not([data-classe=indisponivel])').count()==6);check('IAFG calculado', ' / 100 pontos' in page.locator('.sft-total').inner_text());
            if width==390:page.locator('.teste-posicao[data-protocolo="sft-cadeira-v1"]').screenshot(path=str(root/'evidencias'/'classificacao-390-dark.png'))
            stage('Teste de Cooper');page.get_by_role('button',name='Registrar Corrida/caminhada de 12 minutos',exact=True).click()
            page.get_by_text('Condições e equipamento',exact=True).click();page.get_by_text('Cadastrar cronômetro',exact=True).click();page.locator('#ses-campos').get_by_label('Nome de identificação',exact=True).fill('Cronômetro fictício');page.locator('#ses-campos').get_by_role('button',name='Salvar equipamento',exact=True).click();expect(page.get_by_label('Cronômetro do catálogo')).not_to_have_value('');page.get_by_label('Distância (m)',exact=True).fill('2400');page.get_by_label('Duração efetiva (s) · esperado 720',exact=True).fill('720');check('Cooper estima VO2', '42,37' in page.locator('.resultado-cooper').inner_text())
            stage('Resistência muscular');button('Adicionar teste funcional').click();page.get_by_label('Tempo registrado (s)',exact=True).fill('45');page.get_by_label('Fadiga relatada',exact=True).fill('Moderada')
            stage('Mapa corporal');check('Mapa usa tokens',page.locator('.corpo-base').count()==1 and page.locator('.corpo-marcador').count()==1 and page.locator('.corpo-marcador').evaluate('(e)=>getComputedStyle(e).fill')==('rgb(255, 138, 99)' if theme=='dark' else 'rgb(255, 106, 61)')); page.get_by_label('Região',exact=True).select_option('joelhos');page.get_by_label('Intensidade relatada (0 a 10, opcional)',exact=True).fill('0');page.locator('#ses-campos').get_by_label('Observações',exact=True).fill('Mapa fictício de ensaio');button('Adicionar ao mapa').click()
            stage('Postura observacional');page.get_by_label('Posição observada',exact=True).fill('Em pé');page.get_by_label('Observação profissional',exact=True).fill('Postura fictícia de ensaio');button('Adicionar observação postural').click()
            stage('Observações do profissional');page.locator('#ses-campo-relatoProfissional').fill('Relato fictício integral.\nSegunda linha do profissional.')
            button('Salvar rascunho').click();expect(page.locator('#ses-status')).to_have_text('Rascunho salvo.')
            page.locator('.sessao-opcoes summary').click();button('Voltar ao perfil').click();page.get_by_text('Rascunhos · 1',exact=True).click();button('Retomar rascunho').click();stage('Força Membros superiores')
            check('Rascunho preserva ambos os lados',page.locator('.forca-lado').nth(0).get_by_label('Força registrada',exact=True).input_value()=='310' and page.locator('.forca-lado').nth(1).get_by_label('Força registrada',exact=True).input_value()=='285')
            stage('Revisão');check('Relato preservado','Relato fictício integral.' in page.locator('#ses-campos').inner_text());check('Ação de conclusão e PDF disponível',button('Concluir e gerar PDF').is_visible())
            destino=root/'exemplos-pdf'/('avaliacao-completa-'+str(width)+'.pdf')
            if width==390:
                page.evaluate("""()=>{const original=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=function(){if(this.download?.endsWith('.pdf'))return;original.call(this);};}""")
                button('Concluir e gerar PDF').click();expect(page.locator('#av-pdf-pronto')).to_be_visible();check('Download automático bloqueado: avaliação preservada',page.get_by_text('Sessões concluídas · 1',exact=True).is_visible());
                with page.expect_download(timeout=10000) as download:page.get_by_role('link',name='Baixar PDF',exact=True).click()
                download.value.save_as(str(destino))
            else:
                with page.expect_download(timeout=10000) as download:button('Concluir e gerar PDF').click()
                download.value.save_as(str(destino))
            check('PDF real após gravação',destino.read_bytes().startswith(b'%PDF-1.4'))
            expect(page.locator('#av-pdf-pronto')).to_be_visible();check('Painel de recuperação PDF visível',page.get_by_role('link',name='Baixar PDF',exact=True).is_visible() and page.get_by_role('link',name='Abrir PDF',exact=True).is_visible());page.wait_for_timeout(1300)
            with page.expect_download(timeout=10000) as retry:page.get_by_role('link',name='Baixar PDF',exact=True).click()
            arquivo_retry=root/'exemplos-pdf'/('manual-'+str(width)+'.pdf');retry.value.save_as(str(arquivo_retry));check('Download manual após 1 segundo preservado',arquivo_retry.read_bytes()==destino.read_bytes())
            expect(page.get_by_text('Sessões concluídas · 1',exact=True)).to_be_visible();page.get_by_text('Sessões concluídas · 1',exact=True).click()
            if width==390:
                button('PDF completo da avaliação').click()
                with page.expect_download(timeout=10000) as download:page.get_by_role('link',name='Baixar PDF',exact=True).click()
            else:
                with page.expect_download(timeout=10000) as download:button('PDF completo da avaliação').click()
            d=download.value;destino2=root/'exemplos-pdf'/('historico-'+str(width)+'.pdf');d.save_as(str(destino2));check('Exportação do histórico idêntica',destino.read_bytes()==destino2.read_bytes())
            page.locator('#av-perfil-dados').get_by_role('button',name='Estatística',exact=True).click();button('Teste de Cooper').click();expect(page.locator('.tabela-rolavel table')).to_be_visible();check('Tabela semântica',page.locator('.tabela-rolavel thead th').count()==2 and page.locator('.tabela-rolavel tbody tr').count()>0);check('Gráfico com guias e extremos',page.locator('.grafico-guia').count()==3 and page.locator('.grafico-extremos span').count()==2);check('Ponto final tem classe semântica',page.locator('.grafico-ultimo').count()==1);
            if width==390:page.locator('.grafico-card').screenshot(path=str(root/'evidencias'/'grafico-390-dark.png'));page.locator('.tabela-rolavel').screenshot(path=str(root/'evidencias'/'tabela-390-dark.png'))
            check('Sem erros JavaScript',not errors);check('Sem overflow final',nooverflow())
        except Exception as e:
            results.append({'width':width,'theme':theme,'status':'FAIL','erro':str(e)[:1500],'errosJS':errors});page.screenshot(path=str(root/'evidencias'/('falha-'+str(width)+'.png')))
        finally:context.close()
    browser.close()
(root/'evidencias/interface-r17-fluxo.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print('PASS',sum(r['status']=='PASS' for r in results),'FAIL',sum(r['status']=='FAIL' for r in results));print([r for r in results if r['status']=='FAIL'])

if any(r['status']=='FAIL' for r in results):raise SystemExit(1)
