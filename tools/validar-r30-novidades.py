"""Testa novas funções em Chromium offline, sem simular armazenamento persistente."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json
raiz=Path(__file__).resolve().parents[1]
html=(raiz/'dist/EvoluForce-F20-r30-TESTE.html').read_text(); resultados=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w,h,tema in [(390,844,'dark'),(1366,820,'light')]:
        ctx=b.new_context(offline=True,viewport={'width':w,'height':h},color_scheme=tema,accept_downloads=True);p=ctx.new_page();p.set_default_timeout(3500);erros=[];p.on('pageerror',lambda e:erros.append(str(e)))
        def check(nome,cond):
            resultados.append({'largura':w,'caso':nome,'status':'PASS' if cond else 'FAIL'});assert cond,nome
        def botao(nome):return p.get_by_role('button',name=nome,exact=True)
        def etapa(nome):
            if w<=760:p.locator('#ses-salto').select_option(label=nome)
            else:botao(nome).click()
        try:
            p.set_content(html);p.locator('#inicio-arquivo-trabalho').click()
            for nome,turma in [('Pessoa A Fictícia','Grupo A'),('Pessoa B Fictícia','Grupo B')]:
                p.locator('#av-novo').click();p.locator('#av-nome').fill(nome);p.locator('#av-turma').fill(turma);p.locator('#av-nascimento').fill('1956-12-15');p.locator('#av-sexoSft').select_option('feminino');p.locator('#av-form button[type=submit]').click();expect(p.locator('#av-perfil')).to_be_visible()
            p.locator('#av-turma-filtro').select_option('Grupo A');check('Filtro de turma separa fichas','Pessoa A Fictícia' in p.locator('#av-lista').inner_text() and 'Pessoa B Fictícia' not in p.locator('#av-lista').inner_text())
            botao('Exportar lista CSV (dados abertos)').click();botao('Preparar CSV').click()
            with p.expect_download(timeout=5000) as d:p.get_by_role('link',name='Baixar CSV',exact=True).click()
            csv=raiz/'evidencias'/f'turma-{w}.csv';d.value.save_as(str(csv));check('CSV somente da turma filtrada','Pessoa A Fictícia' in csv.read_text() and 'Pessoa B Fictícia' not in csv.read_text())
            p.locator('#av-lista').get_by_role('button',name='Ver perfil').click();botao('Nova avaliação').click();expect(p.locator('#ses-painel')).to_be_visible();etapa('Senior Fitness Test');t=p.locator('.teste-posicao[data-protocolo="sft-cadeira-v1"]');t.get_by_role('button',name='Registrar Sentar e levantar (30 s)',exact=True).click();t.get_by_label('Repetições',exact=True).fill('14');t.locator('.cronometro-campo summary').click();t.get_by_role('button',name='Iniciar contagem',exact=True).click();t.get_by_role('button',name='Interromper contagem',exact=True).click();check('Cronômetro interrompido não confirma tempo',t.get_by_label('Duração efetiva (s) · esperado 30').input_value()=='');t.get_by_label('Motivo de interrupção (se houver)').fill('');t.get_by_role('button',name='Confirmar 30 s executados',exact=True).click();check('Perfil SFT registra classificação',t.locator('.escala-sft-nivel[data-ativo=true]').count()==1)
            etapa('Observações do profissional');p.locator('#ses-campo-relatoProfissional').fill('Relato de teste fictício.');etapa('Revisão');botao('Concluir avaliação').click();expect(p.locator('#av-confirmacao-sessao')).to_be_visible();p.get_by_text('Sessões concluídas · 1',exact=True).click();botao('PDF resumido').click();expect(p.locator('#av-pdf-pronto')).to_be_visible()
            with p.expect_download(timeout=5000) as d:p.get_by_role('link',name='Baixar PDF',exact=True).click()
            pdf=raiz/'evidencias'/f'resumo-{w}.pdf';d.value.save_as(str(pdf));check('PDF resumido baixado',pdf.read_bytes().startswith(b'%PDF-1.4'))
            check('Sem erros JS',not erros);check('Sem overflow',p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        except Exception as e:
            resultados.append({'largura':w,'status':'FAIL','erro':str(e)[:1600],'errosJS':erros});p.screenshot(path=str(raiz/'evidencias'/f'novidades-falha-{w}.png'))
        finally:ctx.close()
    b.close()
(raiz/'evidencias/interface-r30-novidades.json').write_text(json.dumps(resultados,ensure_ascii=False,indent=2))
print('PASS',sum(x['status']=='PASS' for x in resultados),'FAIL',sum(x['status']=='FAIL' for x in resultados));print([x for x in resultados if x['status']=='FAIL'])
if any(x['status']=='FAIL' for x in resultados):raise SystemExit(1)
