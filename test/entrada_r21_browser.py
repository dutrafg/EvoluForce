"""R21: instalação sem senha, migração de cofre antigo e reabertura real offline."""
import os,pathlib,http.server,threading
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/'
bundle=(root/'dist/app.js').read_text()
fim='req("interface/app.cjs");})();'
seed=bundle.replace(fim,'return {idb:req("armazenamento/indexeddb.cjs"),Repositorio:req("armazenamento/repositorio.cjs").Repositorio,cadastro:req("avaliados/cadastro.cjs").cadastro};})();')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    ctx=browser.new_context();page=ctx.new_page();page.goto(url)
    expect(page.get_by_role('heading',name='Início',exact=True)).to_be_visible()
    assert page.locator('input[type=password]:visible').count()==0
    page.reload();expect(page.get_by_role('heading',name='Início',exact=True)).to_be_visible()
    print('PASS instalação e reabertura sem senha',flush=True)
    ctx.close()
    ctx=browser.new_context();page=ctx.new_page()
    # Bloqueia o bundle de entrada exclusivamente para semear uma instalação antiga.
    page.route('**/app.js',lambda route:route.abort())
    page.goto(url);page.evaluate('globalThis.efTeste='+seed)
    page.evaluate("""async()=>{const db=await efTeste.idb.abrirBanco(),r=new efTeste.Repositorio(db);await r.desbloquear('senha-ficticia-legada');await r.salvar([{id:r.gerarId(),tipo:'avaliado',rev:0,dados:efTeste.cadastro({nome:'Cadastro legado',nascimento:'1980-01-01'})}]);r.bloquear();db.close();}""")
    page.unroute('**/app.js');page.reload()
    expect(page.get_by_role('heading',name='Atualizar acesso ao aplicativo')).to_be_visible()
    page.get_by_label('Senha antiga').fill('senha-errada-ficticia')
    page.get_by_role('button',name='Migrar e entrar').click()
    expect(page.get_by_text('Não foi possível autenticar os dados.',exact=False)).to_be_visible()
    page.get_by_label('Senha antiga').fill('senha-ficticia-legada')
    page.get_by_role('button',name='Migrar e entrar').click()
    expect(page.get_by_role('heading',name='Início',exact=True)).to_be_visible()
    page.get_by_role('button',name='Avaliados',exact=True).click()
    expect(page.get_by_text('Cadastro legado',exact=True)).to_be_visible()
    page.evaluate('async()=>{await navigator.serviceWorker.ready;return true;}')
    page.reload();expect(page.get_by_role('heading',name='Início',exact=True)).to_be_visible()
    assert page.evaluate('Boolean(navigator.serviceWorker.controller)')
    ctx.set_offline(True);page.reload()
    expect(page.get_by_role('heading',name='Início',exact=True)).to_be_visible()
    page.get_by_role('button',name='Avaliados',exact=True).click()
    expect(page.get_by_text('Cadastro legado',exact=True)).to_be_visible()
    print('PASS senha incorreta não migra; senha correta migra; cadastro preservado offline sem senha',flush=True)
    browser.close()
server.shutdown()
