"""Regressões reais da R45: coleta, evolução, PDF, favoritos e retenção após 100 ciclos."""
import os,pathlib,http.server,threading,re,subprocess
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':390,'height':800},accept_downloads=True)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:d.accept())
    # Equivalente ao aceite automático de window.confirm na suíte anterior.
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    page.goto(url)
    def nav(nome):page.locator('.menu-superior').get_by_role('button',name=nome,exact=True).click()
    expect(page.get_by_role('heading',name='Início',exact=True)).to_be_visible()
    nav('Avaliados');page.get_by_role('button',name='Cadastrar avaliado').click()
    page.get_by_label('Nome',exact=True).fill('Homônimo Fictício');page.get_by_label('Nascimento').fill('1980-01-01')
    page.get_by_role('button',name='Salvar cadastro').click()
    expect(page.get_by_text('Cadastro salvo.')).to_be_visible()
    id_curto=page.locator('.perfil-destaque').inner_text().split('ID ')[1].split()[0]
    for i,(dia,valor) in enumerate([('2025-01-01','10'),('2025-02-01','12'),('2025-03-01','15')]):
        page.get_by_role('button',name='Nova avaliação',exact=True).click()
        data=page.get_by_label('Data da avaliação')
        if i==0:
            data.fill('2099-01-01')
            assert data.evaluate('(n)=>n.validity.rangeOverflow')
            page.get_by_role('button',name='Salvar rascunho').click()
            expect(data).to_be_visible()
        data.fill(dia)
        page.get_by_label('Sentar e levantar em 30 s (repetições)').fill(valor)
        expect(page.get_by_label('Preenchimento dos testes funcionais')).to_have_attribute('value','1')
        page.get_by_role('button',name='Concluir avaliação').click()
        expect(page.get_by_text('Avaliação concluída e salva.')).to_be_visible()
    print('PASS data futura recusada, progressão de preenchimento e três avaliações válidas',flush=True)
    page.get_by_role('button',name='Ver evolução').click()
    expect(page.get_by_text('+3 repetições (+25%)',exact=False)).to_be_visible()
    expect(page.get_by_text('+5 repetições (+50%)',exact=False)).to_be_visible()
    page.get_by_text('Indicadores favoritos',exact=True).click()
    page.get_by_role('button',name='Favoritar indicador').click()
    expect(page.get_by_role('button',name='Remover favorito')).to_have_attribute('aria-pressed','true')
    with page.expect_download() as dl:page.get_by_role('button',name='PDF do período').click()
    raw=pathlib.Path(dl.value.path()).read_bytes()
    # Extrai texto real inclusive a fonte Unicode, sem depender da codificação interna.
    texto=subprocess.check_output(['pdftotext','-layout',str(dl.value.path()),'-']).decode('utf-8')
    assert raw.startswith(b'%PDF-1.4') and '+25%' in texto and '+50%' in texto
    assert re.search(r'[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}'+id_curto,texto)
    nav('Início');nav('Resultados')
    page.get_by_text('Indicadores favoritos',exact=True).click()
    expect(page.get_by_role('button',name='Remover favorito')).to_be_visible()
    assert not page.evaluate('document.documentElement.scrollWidth>innerWidth')
    print('PASS evolução recente/acumulada, identidade no PDF, favoritos persistidos',flush=True)
    # Mesma tela inicial e final, coleta de lixo simétrica e aquecimento antes da amostra.
    nav('Início');cdp=context.new_cdp_session(page);cdp.send('Performance.enable')
    for _ in range(3):nav('Ajustes');nav('Início')
    def metricas():
        page.wait_for_timeout(200)
        cdp.send('HeapProfiler.collectGarbage')
        return {m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
    antes=metricas()
    for _ in range(100):nav('Ajustes');nav('Início')
    depois=metricas()
    delta=depois['JSEventListeners']-antes['JSEventListeners']
    print(f'100 ciclos: listeners {antes["JSEventListeners"]} → {depois["JSEventListeners"]}; heap {antes["JSHeapUsedSize"]} → {depois["JSHeapUsedSize"]}',flush=True)
    assert delta<=20 and depois['JSHeapUsedSize']-antes['JSHeapUsedSize']<5*1024*1024
    assert not errors,errors
    print('PASS retenção após 100 ciclos e zero exceções JS',flush=True)
    browser.close()
server.shutdown()
