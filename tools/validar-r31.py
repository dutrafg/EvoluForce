"""Regressão de rotas, logotipo e concorrência simulada; sem dados reais."""
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
import json
root=Path(__file__).resolve().parents[1]; html=(root/'dist/EvoluForce-F20-r31-TESTE.html').read_text(); results=[]
def check(name,cond):
    results.append({'caso':name,'status':'PASS' if cond else 'FAIL'});assert cond,name
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for w in [320,390,1366]:
        ctx=b.new_context(offline=True,viewport={'width':w,'height':844},accept_downloads=True);p=ctx.new_page();p.set_default_timeout(3000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
        try:
            p.set_content(html);p.locator('#inicio-arquivo-trabalho').click();p.locator('#av-novo').click();p.locator('#av-nome').fill('Pessoa fictícia');p.locator('#av-nascimento').fill('1956-12-15');p.locator('#av-sexoSft').select_option('feminino');p.locator('#av-form button[type=submit]').click();expect(p.locator('#av-perfil')).to_be_visible()
            p.get_by_role('button',name='Nova avaliação',exact=True).click();expect(p.locator('#ses-painel')).to_be_visible()
            def etapa(nome):p.locator('#ses-salto').evaluate("(e,n)=>{e.value=[...e.options].find(x=>x.textContent===n).value;e.dispatchEvent(new Event('change'))}",nome)
            etapa('Observações do profissional');p.locator('#ses-campo-relatoProfissional').fill('Relato preservado entre rotas.')
            p.evaluate("location.hash='inicio'");expect(p.get_by_role('button',name='Retomar avaliação em andamento')).to_be_visible();p.evaluate("location.hash='avaliacoes'");expect(p.locator('#painel-avaliacao-unificada')).to_be_visible()
            check(f'{w}: rota Avaliações retoma sessão',p.locator('#ses-campo-relatoProfissional').input_value()=='Relato preservado entre rotas.')
            p.evaluate("location.hash='inicio'");p.get_by_role('button',name='Retomar avaliação em andamento').click();expect(p.locator('#ses-campo-relatoProfissional')).to_be_visible();check(f'{w}: atalho preserva dados',p.locator('#ses-campo-relatoProfissional').input_value()=='Relato preservado entre rotas.')
            etapa('Revisão');p.get_by_role('button',name='Concluir e gerar PDF',exact=True).click();expect(p.locator('#av-confirmacao-sessao')).to_be_visible();check(f'{w}: conclusão após alternar rotas','Sessões concluídas · 1' in p.locator('#av-perfil-dados').inner_text())
            with p.expect_download() as d:p.get_by_role('link',name='Baixar PDF',exact=True).click()
            dest=root/'evidencias'/f'pdf-r31-{w}.pdf';d.value.save_as(str(dest));check(f'{w}: download PDF',dest.read_bytes().startswith(b'%PDF-1.4'))
            p.evaluate("location.hash='configuracoes'");expect(p.locator('#painel-configuracoes')).to_be_visible()
            p.locator('#profissional input[type=file]').set_input_files(str(root/'public/icone-192.png'));expect(p.locator('.relatorio-previa img')).to_be_visible();p.wait_for_function("document.querySelector('.relatorio-previa img').naturalWidth>0");check(f'{w}: prévia real do logotipo',p.locator('.relatorio-previa img').evaluate('e=>e.naturalWidth')==160)
            if w<760:
                p.locator('#menu-compacto').click();expect(p.locator('#menu-compacto')).to_have_attribute('aria-expanded','true');p.locator('#titulo').click();check(f'{w}: toque externo fecha menu',p.locator('#menu-compacto').get_attribute('aria-expanded')=='false')
            check(f'{w}: sem erros JS',not errors);check(f'{w}: sem overflow horizontal',p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        except Exception as e:results.append({'caso':f'fluxo {w}','status':'FAIL','erro':str(e)[:1000],'js':errors})
        finally:ctx.close()
    p=b.new_page();p.set_content((root/'dist/harness.html').read_text())
    try:
        r=p.evaluate('''async()=>{
          const esperar=ms=>new Promise(r=>setTimeout(r,ms));const aluno={id:'ficticio',revisao:1,perfil:{nome:'Pessoa fictícia',nascimento:'1956-12-15',sexoSft:'feminino'}};
          const chamadas=[];let liberar;const cadastro={listar:()=>[aluno],sessoes:()=>[],persistente:()=>true,aberta:()=>true,equipamentos:()=>[],salvarSessao:async(id,rev,data,campos,destino,ref)=>{chamadas.push({campos:{...campos},destino});if(chamadas.length===1)await new Promise(r=>liberar=r);return {id:'sessao',revisao:chamadas.length,estado:destino};}};
          const s=window.efTeste('interface/sessao-ui.cjs').iniciarSessao(document,cadastro,()=>{});await s.abrir(aluno.id);
          const e=document.getElementById('ses-salto');e.value=[...e.options].find(o=>o.textContent==='Observações do profissional').value;e.dispatchEvent(new Event('change'));
          const escrever=v=>{const e=document.getElementById('ses-campo-relatoProfissional');e.value=v;e.dispatchEvent(new Event('input'));};
          escrever('primeira');await esperar(1050);if(!liberar)throw Error('gravação não iniciou');escrever('segunda');document.getElementById('ses-status').textContent='Mensagem intermediária';liberar();await esperar(1100);
          return {chamadas,estado:document.getElementById('ses-estado').dataset.gravacao};
        }''');check('Corrida: edição durante gravação é salva em segunda versão',len(r['chamadas'])==2 and r['chamadas'][0]['campos']['relatoProfissional']=='primeira' and r['chamadas'][1]['campos']['relatoProfissional']=='segunda' and r['estado']=='salvo')
    except Exception as e:results.append({'caso':'corrida simulada','status':'FAIL','erro':str(e)[:1000]})
    finally:p.close();b.close()
(root/'evidencias/interface-r31.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));print(json.dumps(results,ensure_ascii=False));print('PASS',sum(x['status']=='PASS' for x in results),'FAIL',sum(x['status']=='FAIL' for x in results));raise SystemExit(any(x['status']=='FAIL' for x in results))
