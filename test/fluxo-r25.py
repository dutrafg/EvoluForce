"""Valida agrupamento, perfil PDF, calibração, filtros e estatística em navegador."""
import os,pathlib,http.server,threading,json
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':900},accept_downloads=True);page.on('dialog',lambda d:d.accept())
    # Equivalente ao aceite automático de window.confirm na suíte anterior.
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_address[1]}/');expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role('button',name='Ajustes',exact=True).first.click()
    expect(page.get_by_role('button',name='Conta',exact=True)).to_have_attribute('aria-pressed','true')
    page.get_by_label('Nome profissional',exact=False).fill('Profissional Ficticio')
    page.get_by_label('Registro profissional / CREF').fill('CREF-TESTE')
    page.get_by_label('Estabelecimento').fill('ACADEMIA TESTE')
    page.get_by_role('button',name='Salvar profissional').click()
    page.get_by_role('button',name='Equipamentos',exact=True).click()
    page.get_by_role('button',name='Cadastrar equipamento').click()
    page.get_by_label('Nome',exact=True).fill('Instrumento Teste');page.get_by_label('Edição / identificação').fill('A')
    page.get_by_label('Calibração informada (opcional)').fill('2020-01-01');page.get_by_label('Validade informada (opcional)').fill('2021-01-01')
    page.get_by_role('button',name='Salvar equipamento').click()
    expect(page.get_by_text('Validade informada vencida',exact=True)).to_be_visible()
    page.get_by_role('button',name='Dados e backup',exact=True).click()
    expect(page.get_by_role('button',name='Exportar backup')).to_be_visible()
    expect(page.get_by_label('Estabelecimento')).to_be_hidden()
    page.get_by_role('button',name='Avaliados',exact=True).first.click();page.get_by_role('button',name='Cadastrar avaliado').click()
    page.get_by_label('Nome',exact=True).fill('Pessoa Ficticia');page.get_by_label('Nascimento').fill('1980-01-01');page.get_by_role('button',name='Salvar cadastro').click()
    for data,v in [('2025-01-01','2'),('2025-02-01','8')]:
        page.get_by_role('button',name='Nova avaliação').first.click();page.get_by_label('Data da avaliação').fill(data);page.get_by_label('Sentar e levantar em 30 s (repetições)').fill(v);page.get_by_role('button',name='Concluir avaliação').click()
        expect(page.get_by_text('Avaliação concluída e salva.',exact=True)).to_be_visible()
    page.get_by_role('button',name='Resultados',exact=True).first.click()
    page.get_by_role('button',name='Estatística',exact=True).click()
    expect(page.locator('.metrica').filter(has_text='Mediana').locator('dd')).to_have_text('5 repetições')
    page.get_by_role('button',name='Evolução',exact=True).click()
    assert page.locator('svg.grafico circle title').count()==2
    page.locator('input[name=inicio]').fill('2026-01-01');page.locator('input[name=fim]').fill('2025-01-01')
    expect(page.get_by_text('O início não pode ser posterior ao fim.')).to_be_visible()
    page.locator('input[name=inicio]').fill('');page.locator('input[name=fim]').fill('')
    with page.expect_download() as dl:page.get_by_role('button',name='PDF do período').click()
    raw=pathlib.Path(dl.value.path()).read_bytes();assert b'CREF-TESTE' in raw and b'ACADEMIA TESTE' in raw and b'Mediana: 5' in raw
    assert not errors,errors
    print(json.dumps({'estado':'PASS','checks':['grupos de ajustes','perfil profissional no PDF','calibração declarada vencida','mediana','tooltip de série','período inválido bloqueado']},ensure_ascii=False))
    browser.close()
server.shutdown()
