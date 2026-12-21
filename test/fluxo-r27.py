"""Conferência sem restauração, exportação individual e limpeza de seleção pós-bloqueio."""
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
    erros=[];page.on('pageerror',lambda e:erros.append(str(e)))
    page.goto(f'http://127.0.0.1:{server.server_address[1]}/');expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    for nasc in ['1980-01-01','1990-01-01']:
        page.get_by_role('button',name='Avaliados',exact=True).first.click();page.get_by_role('button',name='Cadastrar avaliado').click();page.get_by_label('Nome',exact=True).fill('Pessoa Homonima');page.get_by_label('Nascimento').fill(nasc);page.get_by_role('button',name='Salvar cadastro').click();expect(page.get_by_text('Cadastro salvo.')).to_be_visible()
    page.get_by_text('Cópia individual cifrada',exact=True).click()
    page.get_by_label('Senha exclusiva da exportação').fill('senha-backup-r27-123')
    with page.expect_download() as dl:page.get_by_role('button',name='Exportar dados do avaliado').click()
    arq=pathlib.Path(dl.value.path()).read_bytes();assert b'Pessoa Homonima' not in arq
    page.get_by_role('button',name='Ajustes',exact=True).first.click();page.get_by_role('button',name='Dados e backup').click()
    page.locator('input[name=arquivo-verificacao]').set_input_files({'name':'individual.json','mimeType':'application/json','buffer':arq});page.get_by_label('Senha da cópia a verificar').fill('senha-backup-r27-123');page.get_by_role('button',name='Verificar cópia sem restaurar').click()
    expect(page.get_by_text('Cópia autenticada: 1 registros. Nenhum dado foi restaurado.',exact=True)).to_be_visible()
    page.get_by_role('button',name='Avaliados',exact=True).first.click()
    expect(page.get_by_role('heading',name='Pessoa Homonima',exact=True)).to_have_count(2)
    page.get_by_role('button',name='Abrir perfil',exact=True).first.click()
    page.get_by_role('button',name='Ajustes',exact=True).click()
    page.get_by_role('button',name='Todos os ajustes',exact=True).click()
    page.get_by_role('button',name='Reiniciar sessão',exact=True).click()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role('button',name='Relatórios',exact=True).first.click()
    expect(page.locator('select[name=pdf-pessoa]')).to_have_value('')
    assert not erros,erros
    print(json.dumps({'estado':'PASS','checks':['exportação cifrada de homônimo','conferência sem restaurar','dois cadastros preservados','seleção limpa após bloqueio']},ensure_ascii=False))
    browser.close()
server.shutdown()
