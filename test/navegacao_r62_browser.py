"""DS03/R92: menu único, sidebar desktop/barra inferior móvel, área útil preservada."""
import os,pathlib,http.server,threading
from functools import partial
from playwright.sync_api import sync_playwright,expect
root=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),partial(Servidor,directory=str(root/'dist')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_address[1]}/'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH') or None,args=['--no-sandbox'])
    page=b.new_page();errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    menu=page.get_by_role('navigation',name='Menu principal')
    expect(menu).to_be_visible()
    for width in [320,360,390,768,900,901,1024,1280,1440,1920]:
        page.set_viewport_size({'width':width,'height':844})
        for name in ['Início','Avaliados','Resultados','Relatórios','Ajustes']:
            button=menu.get_by_role('button',name=name,exact=True)
            button.click()
            expect(page.get_by_role('heading',name='Relatórios PDF' if name=='Relatórios' else name,exact=True)).to_be_visible()
            expect(button).to_have_attribute('aria-current','page')
            expect(menu.locator('[aria-current=page]')).to_have_count(1)
            assert page.evaluate("""() => {
                const main=document.querySelector('main.principal').getBoundingClientRect(),nav=document.querySelector('.menu-superior').getBoundingClientRect();
                const mobile=innerWidth<768;
                const sidebar=document.querySelector('.topo-app').getBoundingClientRect();
                const adaptado=mobile?main.x===0&&Math.abs(main.width-innerWidth)<2&&Math.abs(nav.bottom-innerHeight)<2:
                  Math.abs(main.x-sidebar.width)<2&&Math.abs(main.width-(innerWidth-sidebar.width))<2&&nav.right<=main.left+2;
                return adaptado &&
                document.documentElement.scrollWidth<=innerWidth && document.querySelectorAll('nav.menu-superior').length===1 &&
                [...document.querySelectorAll('.menu-superior button')].every(b=>b.offsetHeight>=44 && b.lastElementChild.scrollWidth<=b.clientWidth);
            }"""),(width,name)
            assert page.locator('.lateral,.mobile,.nav-toggle').count()==0
        print(f'PASS {width}px: 5 destinos, área útil integral, menu adaptativo único e alvos de toque',flush=True)
    page.set_viewport_size({'width':1440,'height':900})
    menu.get_by_role('button',name='Início').click()
    caps=os.environ.get('EF_CAPTURAS')
    if caps:
        d=pathlib.Path(caps);d.mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(d/'r62-inicio-desktop.png'))
        menu.get_by_role('button',name='Resultados').click()
        page.screenshot(path=str(d/'r62-resultados-desktop.png'))
        page.set_viewport_size({'width':390,'height':844})
        menu.get_by_role('button',name='Início').click()
        page.screenshot(path=str(d/'r62-inicio-mobile.png'))
    assert not errors,errors
    b.close()
server.shutdown()
