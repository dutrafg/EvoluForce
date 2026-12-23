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
inspecao=os.environ.get("EF_INSPECAO")
if inspecao: url=pathlib.Path(inspecao).resolve().as_uri()
checks=[]
def ok(nome):
    checks.append(nome)
    print("PASS",nome,flush=True)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    context=browser.new_context(viewport={"width":360,"height":800},accept_downloads=True)
    page=context.new_page()
    page.set_default_timeout(7000)
    erros=[]
    page.on("pageerror",lambda e:erros.append(str(e)))
    page.on("dialog",lambda d:d.accept())
    # Equivalente ao aceite automático de window.confirm na suíte anterior.
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    page.goto(url)
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.locator(".menu-superior").get_by_role("button",name="Ajustes",exact=True).click()
    page.get_by_role('button',name='Todos os ajustes',exact=True).click()
    for tipo,nome,modelo in [("dinamometro","Fitmetria sintético","Fitmetria"),("suspensao","Balança sintética","")]:
        page.get_by_role("button",name="Cadastrar equipamento").click()
        page.locator("select[name=tipo]").select_option(tipo)
        page.get_by_label("Nome",exact=True).fill(nome)
        page.get_by_label("Modelo",exact=True).fill(modelo)
        page.get_by_label("Edição / identificação").fill("Edição sintética")
        page.get_by_role("button",name="Salvar equipamento").click()
        expect(page.get_by_text("Equipamento salvo.",exact=False)).to_be_visible()
    ok("Cadastro de dois instrumentos distintos")
    page.locator(".menu-superior").get_by_role("button",name="Avaliados",exact=True).click()
    page.get_by_role("button",name="Cadastrar avaliado").click()
    page.get_by_label("Nome",exact=True).fill("Teste muscular")
    page.get_by_label("Nascimento").fill("1980-02-29")
    page.get_by_role("button",name="Salvar cadastro").click()
    expect(page.get_by_text("Cadastro salvo.")).to_be_visible()
    page.get_by_role("button",name="Nova avaliação").first.click()
    page.locator("select[name=modelo]").select_option("muscular")
    page.get_by_role("button",name="Adicionar preensão direita").click()
    page.locator("select[name$=-eq]").select_option(label="Fitmetria sintético · Edição sintética")
    page.get_by_label("Ajuste da empunhadura").fill("A")
    page.get_by_label("Posição de coleta").fill("B")
    page.get_by_label("Tentativa 1 — direito (kg no visor)").fill("42,5")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    with page.expect_download() as dl:
        page.get_by_role("button",name="PDF",exact=True).first.click()
    assert b"Fitmetria" in pathlib.Path(dl.value.path()).read_bytes()
    ok("Fitmetria selecionável, conclusão e PDF")
    page.get_by_role("button",name="Nova avaliação").first.click()
    page.locator("select[name=modelo]").select_option("muscular")
    page.get_by_role("button",name="Adicionar preensão direita").click()
    page.locator("input[name=data]").fill("2025-02-01")
    page.locator("select[name$=-eq]").select_option("sem-equipamento")
    page.get_by_label("Posição de coleta").fill("Sentada")
    page.get_by_label("Tentativa 1 — direito (kg no visor)").fill("31,2")
    page.get_by_role("button",name="Salvar rascunho").click()
    expect(page.get_by_text("Rascunho salvo.")).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Retomar",exact=True).click()
    expect(page.locator("select[name$=-eq]")).to_have_value("sem-equipamento")
    expect(page.get_by_label("Tentativa 1 — direito (kg no visor)")).to_have_value("31.2")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    with page.expect_download() as dl:
        page.locator(".linha-registro").filter(has_text="01/02/2025").get_by_role("button",name="PDF",exact=True).click()
    assert b"registro manual" not in pathlib.Path(dl.value.path()).read_bytes() and b"Equipamento: N" in pathlib.Path(dl.value.path()).read_bytes()
    ok("Registro manual reaberto do IndexedDB, concluído e exportado")
    assert not erros,erros
    ok("Sem exceções JavaScript")
    context.close()
    browser.close()
server.shutdown()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
