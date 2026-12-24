"""Atualização controlada da PWA real em cópia temporária, sem gerar HTML de teste."""
import os, pathlib, tempfile, shutil, threading, http.server, json
from functools import partial
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]
base=os.environ.get("EF_PWA_BASE")
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def end_headers(self):
        self.send_header("Cache-Control","no-store")
        super().end_headers()
with tempfile.TemporaryDirectory() as d:
    dest=pathlib.Path(d)
    shutil.copytree(pathlib.Path(base) if base else root/"dist",dest,dirs_exist_ok=True)
    servidor=http.server.ThreadingHTTPServer(("127.0.0.1",0),partial(Servidor,directory=d))
    threading.Thread(target=servidor.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{servidor.server_address[1]}/"
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox"])
        page=browser.new_page();page.on("dialog",lambda d:d.accept())
        # Equivalente ao aceite automático de window.confirm na suíte anterior.
        page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
        page.goto(url)
        expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
        page.get_by_role("button",name="Avaliados",exact=True).click()
        page.get_by_role("button",name="Cadastrar avaliado").click()
        page.get_by_label("Nome",exact=True).fill("Persistência atualização")
        page.get_by_label("Nascimento").fill("1980-01-01")
        page.get_by_role("button",name="Salvar cadastro").click()
        expect(page.get_by_text("Cadastro salvo.")).to_be_visible()
        page.reload()
        expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
        page.wait_for_function("navigator.serviceWorker.controller !== null")
        if base:
            expect(page.locator(".versao-app")).to_have_text("beta.2-r93")
            shutil.copytree(root/"dist",dest,dirs_exist_ok=True)
        else:
            sw=dest/"sw.js"
            s=sw.read_text()
            import re
            sw.write_text(re.sub(r"evoluforce-2-[0-9a-f]{16}","evoluforce-2-update-sintetico",s,count=1))
            (dest/"app.js").write_text((dest/"app.js").read_text()+"\n/* atualização testada */\n")
        page.evaluate("async()=>{const r=await navigator.serviceWorker.getRegistration();await r.update();}")
        page.wait_for_function("async()=>Boolean((await navigator.serviceWorker.getRegistration()).waiting)",timeout=20000)
        expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
        page.get_by_role("button",name="Ajustes",exact=True).first.click()
        page.get_by_role('button',name='Todos os ajustes',exact=True).click()
        page.get_by_role("button",name="Aplicar atualização").click()
        expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible(timeout=20000)
        expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
        page.get_by_role("button",name="Avaliados",exact=True).click()
        expect(page.get_by_text("Persistência atualização",exact=True)).to_be_visible()
        if base: expect(page.locator(".versao-app")).to_have_text("beta.2-r94")
        print(json.dumps({"estado":"PASS","nome":"atualização aguardou ação explícita e preservou cadastro"},ensure_ascii=False))
        browser.close()
    servidor.shutdown()
