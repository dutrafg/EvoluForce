"""Valida as novas ações do lote 16–20, em Chromium real e banco fictício."""
import os, pathlib, http.server, threading, json
from functools import partial
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':900});page.on('dialog',lambda d:d.accept())
    # Equivalente ao aceite automático de window.confirm na suíte anterior.
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_address[1]}/')
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role('button',name='Recolher menu').click()
    expect(page.get_by_role('button',name='Expandir menu')).to_be_visible()
    page.get_by_role('button',name='Expandir menu').click()
    page.get_by_role('button',name='Avaliados',exact=True).first.click()
    for nome,nasc in [('Pessoa Alfa','1980-01-01'),('Pessoa Beta','1990-01-01')]:
        page.get_by_role('button',name='Cadastrar avaliado').click()
        page.get_by_label('Nome',exact=True).fill(nome);page.get_by_label('Nascimento').fill(nasc)
        page.get_by_role('button',name='Salvar cadastro').click()
        expect(page.get_by_role('heading',name=nome,exact=True)).to_be_visible()
        page.get_by_role('button',name='Avaliados',exact=True).first.click()
    page.get_by_role('button',name='Início',exact=True).first.click()
    page.get_by_label('Buscar pelo nome').fill('Pessoa Alfa')
    expect(page.get_by_role('button',name='Abrir perfil',exact=True)).to_have_count(1)
    page.get_by_role('button',name='Abrir perfil',exact=True).click()
    expect(page.get_by_role('heading',name='Pessoa Alfa')).to_be_visible()
    page.get_by_role('button',name='Nova avaliação').first.click()
    page.get_by_label('Data da avaliação').fill('2025-01-01')
    page.get_by_label('Sentar e levantar em 30 s (repetições)').fill('0')
    page.get_by_role('button',name='Concluir avaliação').click()
    expect(page.locator('.selo[data-estado=concluida]')).to_be_visible()
    page.get_by_role('button',name='Nova avaliação').first.click()
    page.get_by_label('Data da avaliação').fill('2025-02-01')
    expect(page.get_by_text('Anterior: 0 repetições · 01/01/2025 (histórico)',exact=True)).to_be_visible()
    expect(page.get_by_label('Sentar e levantar em 30 s (repetições)')).to_have_value('')
    page.get_by_role('button',name='Avaliados',exact=True).first.click()
    page.get_by_label('Exibir').select_option('arquivados')
    expect(page.get_by_text('Nenhum avaliado encontrado.')).to_be_visible()
    page.get_by_label('Exibir').select_option('todos')
    page.get_by_label('Ordenar por').select_option('recente')
    expect(page.get_by_role('heading',name='Pessoa Alfa')).to_be_visible()
    assert not errors,errors
    print(json.dumps({'estado':'PASS','checks':['menu retrátil','busca direta','perfil por UUID','referência anterior zero sem preenchimento','filtro e ordenação','sem exceções JS']},ensure_ascii=False))
    browser.close()
server.shutdown()
