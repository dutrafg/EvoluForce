"""Integração Chromium contra a PWA real servida localmente, sem HTML de teste."""
import http.server
import threading
import pathlib
import json
import os
from functools import partial
from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

server = http.server.ThreadingHTTPServer(("127.0.0.1",0), partial(Servidor,directory=str(ROOT/"dist")))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_address[1]}/"
checks=[]
axe_js=(ROOT/"node_modules/axe-core/axe.min.js").read_text()

def acessibilidade(page,nome):
    page.evaluate(axe_js)
    r=page.evaluate("async () => await axe.run(document, {runOnly:{type:\"tag\",values:[\"wcag2a\",\"wcag2aa\",\"wcag21a\",\"wcag21aa\"]}})")
    if r["violations"]:
        print(json.dumps([{"id":v["id"],"nodes":[n["target"] for n in v["nodes"]]} for v in r["violations"]],ensure_ascii=False),flush=True)
    assert not r["violations"],nome
    ok("axe WCAG 2.1 AA: "+nome)
def ok(nome):
    checks.append(nome)
    print("PASS",nome,flush=True)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    context=browser.new_context()
    page=context.new_page()
    page.set_default_timeout(9000)
    page.on("dialog",lambda d:d.accept())
    # Equivalente ao aceite automático de window.confirm na suíte anterior.
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    page.goto(url)
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Avaliados",exact=True).click()
    page.get_by_role("button",name="Cadastrar avaliado").click()
    page.get_by_label("Nome",exact=True).fill("Teste automático")
    page.get_by_label("Nascimento").fill("1980-02-29")
    page.get_by_role("button",name="Salvar cadastro").click()
    page.get_by_role("button",name="Nova avaliação").first.click()
    leitura=page.locator('input[name="sft-cadeira-30s-v1"]')
    leitura.fill("12")
    expect(page.get_by_text("Rascunho salvo automaticamente.",exact=True)).to_be_visible()
    ok("Primeiro commit automático")
    leitura.fill("-1")
    expect(page.get_by_text("Não salvo:",exact=False)).to_be_visible()
    ok("Valor inválido não substitui último commit")
    page.reload()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Retomar",exact=True).click()
    expect(leitura).to_have_value("12")
    leitura.fill("15")
    expect(page.get_by_text("Rascunho salvo automaticamente.",exact=True)).to_be_visible()
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    expect(page.get_by_role("button",name="Visualizar",exact=True)).to_have_count(1)
    expect(page.get_by_role("button",name="Retomar",exact=True)).to_have_count(0)
    ok("Reabertura recupera último commit e conclusão sem duplicar sessão")
    context.close();browser.close()
server.shutdown()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
