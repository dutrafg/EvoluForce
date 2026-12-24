"""R30: 250 cadastros, histórico extenso, isolamento de seleção e diagnóstico compacto."""
import os, pathlib, http.server, threading, json
from functools import partial
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/'
bundle=(root/'dist/app.js').read_text()
fim='req("interface/app.cjs");})();'
seed=bundle.replace(fim,'return {idb:req("armazenamento/indexeddb.cjs"),Repositorio:req("armazenamento/repositorio.cjs").Repositorio,cadastro:req("avaliados/cadastro.cjs").cadastro,sessao:req("sessoes/contrato.cjs").sessao};})();')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':360,'height':800},accept_downloads=True)
    context.add_init_script("""window.efArquivoIniciado=false;window.efArquivoConcluido=false;window.efLiberar=null;
    Object.defineProperty(window,'showDirectoryPicker',{configurable:true,value:async()=>({name:'pasta-ficticia',getFileHandle:async()=>{let blob;return {createWritable:async()=>({write:async b=>{blob=b;window.efArquivoIniciado=true;await new Promise(ok=>window.efLiberar=ok);},close:async()=>{window.efArquivoConcluido=true;},abort:async()=>{}}),getFile:async()=>blob};}})});""")
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/app.js',lambda route:route.abort())
    page.goto(url);page.evaluate('globalThis.efTeste='+seed)
    ids=page.evaluate("""async()=>{const db=await efTeste.idb.abrirBanco(),r=new efTeste.Repositorio(db);await r.abrirLocal();
      const pessoas=Array.from({length:250},(_,i)=>({id:crypto.randomUUID(),tipo:'avaliado',rev:1,excluido:false,dados:efTeste.cadastro({nome:'Pessoa fictícia '+String(i).padStart(3,'0'),nascimento:'1980-01-01'})}));
      const sessoes=Array.from({length:125},(_,i)=>({id:crypto.randomUUID(),tipo:'sessao',rev:1,excluido:false,dados:efTeste.sessao({avaliadoId:pessoas[0].id,data:'2025-01-01',modelo:'observacional',estado:'concluida',observacoes:'Sessão fictícia '+i})}));
      await r.restaurar([...pessoas,...sessoes]);r.bloquear();db.close();return pessoas.map(x=>x.id);}""")
    page.unroute('**/app.js');page.reload()
    expect(page.get_by_role('heading',name='Início',exact=True)).to_be_visible()
    page.get_by_role('button',name='Resultados',exact=True).click()
    seletor=page.locator('select[name=pessoa]');expect(seletor).to_have_value('')
    assert seletor.locator('option').count()==101
    seletor.select_option(ids[0])
    page.get_by_label('Filtrar avaliado').fill('ficticia 249')
    expect(seletor).to_have_value(ids[0])
    assert seletor.locator('option').count()==3
    seletor.select_option(ids[249])
    expect(seletor).to_have_value(ids[249])
    assert not page.evaluate('document.documentElement.scrollWidth>document.documentElement.clientWidth')
    print('PASS seleção explícita, busca por acento, preservação da identidade e limite de opções em 360px',flush=True)
    page.get_by_role('button',name='Relatórios',exact=True).click()
    pdfPessoa=page.locator('select[name=pdf-pessoa]');pdfPessoa.select_option(ids[0])
    pdfSessao=page.locator('select[name=pdf-sessao]');assert pdfSessao.locator('option').count()==101
    pdfSessao.select_option(index=1)
    expect(page.get_by_role('button',name='Gerar e baixar PDF')).to_be_enabled()
    page.get_by_label('Filtrar avaliado').fill('249');pdfPessoa.select_option(ids[249])
    expect(pdfSessao).to_have_value('')
    expect(page.get_by_role('button',name='Gerar e baixar PDF')).to_be_disabled()
    expect(page.locator('.previa-pdf')).to_be_empty()
    print('PASS filtro de relatórios por UUID e remoção de prévia obsoleta',flush=True)
    page.get_by_role('button',name='Configurar pasta de salvamento').click()
    page.get_by_role('button',name='Escolher pasta — PDF das avaliações').click()
    expect(page.get_by_text('Pasta da sessão selecionada.')).to_be_visible()
    page.get_by_role('button',name='Relatórios',exact=True).click()
    pdfPessoa.select_option(ids[0]);pdfSessao.select_option(index=1)
    page.get_by_role('button',name='Gerar e baixar PDF').click()
    page.wait_for_function('window.efArquivoIniciado')
    pdfPessoa.select_option(ids[1])
    page.evaluate('window.efLiberar()')
    page.wait_for_function('window.efArquivoConcluido')
    page.wait_for_timeout(200)
    expect(page.locator('#status')).to_be_hidden()
    expect(page.get_by_role('button',name='Gerar e baixar PDF')).to_be_disabled()
    print('PASS exportação tardia não anuncia documento da pessoa anterior',flush=True)
    page.get_by_role('button',name='Avaliados',exact=True).click()
    page.get_by_role('button',name='Cadastrar avaliado').click()
    page.get_by_label('Nome',exact=True).fill('Cadastro futuro')
    page.get_by_label('Nascimento').fill('2099-01-01')
    assert page.get_by_label('Nascimento').evaluate('(n)=>!n.validity.valid')
    page.get_by_role('button',name='Salvar cadastro').click()
    expect(page.get_by_role('heading',name='Cadastro do avaliado')).to_be_visible()
    page.get_by_label('Nascimento').fill('1980-01-01')
    page.get_by_role('button',name='Salvar cadastro').click()
    expect(page.get_by_text('Cadastro salvo.')).to_be_visible()
    print('PASS data futura bloqueada antes de gravar',flush=True)
    page.get_by_role('button',name='Ajustes',exact=True).click()
    page.get_by_role('button',name='Sistema',exact=True).click()
    page.get_by_role('button',name='Rápido',exact=True).click()
    expect(page.get_by_role('button',name='Exportar diagnóstico JSON')).to_be_visible(timeout=60000)
    page.get_by_role('button',name='Início',exact=True).click()
    page.get_by_role('button',name='Ajustes',exact=True).click()
    # O grupo atual pode ser preservado conforme a configuração do menu.
    if not page.get_by_role('button',name='Exportar diagnóstico JSON').is_visible():
        page.get_by_role('button',name='Sistema',exact=True).click()
    with page.expect_download() as dl:page.get_by_role('button',name='Exportar diagnóstico JSON').click()
    dados=json.loads(pathlib.Path(dl.value.path()).read_text())
    assert dados['revisao']=='beta.2-r93' and len(dados['resultados'])==90 and dados['contagem']['FAIL']==0
    assert page.locator('.diag-item').count()==0 and not errors,errors
    print('PASS resumo e exportação preservados após troca de tela, sem lista de testes',flush=True)
    browser.close()
server.shutdown()
