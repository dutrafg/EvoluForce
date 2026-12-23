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
    page.locator(".menu-superior").get_by_role("button",name="Avaliados",exact=True).click()
    page.get_by_role("button",name="Cadastrar avaliado").click()
    page.get_by_label("Nome",exact=True).fill("Teste muscular")
    page.get_by_label("Nascimento").fill("1980-02-29")
    page.get_by_role("button",name="Salvar cadastro").click()
    expect(page.get_by_text("Cadastro salvo.")).to_be_visible()
    page.get_by_role("button",name="Nova avaliação").first.click()
    page.locator("select[name=modelo]").select_option("muscular")
    page.get_by_role("button",name="Adicionar preensão direita").click()
    eq=page.locator("select[name$=-eq]")
    expect(eq).to_have_value("sem-equipamento")
    page.get_by_label("Posição de coleta").fill("Sentada")
    leitura=page.get_by_label("Tentativa 1 — direito (kg no visor)")
    leitura.fill("-5")
    expect(leitura).to_have_attribute("aria-invalid","true")
    leitura.fill("32,5")
    expect(leitura).to_have_attribute("aria-invalid","false")
    expect(page.get_by_text("Rascunho salvo automaticamente.")).to_be_visible()
    page.get_by_label("Identificação / série do Camry EH101").fill("Fictício 1")
    page.get_by_role("button",name="Cadastrar Camry EH101 agora").click()
    eq.select_option(label="Camry EH101 · Fictício 1")
    page.get_by_label("Ajuste da empunhadura").fill("A")
    expect(page.get_by_text("Rascunho salvo automaticamente.")).to_be_visible()
    eq.select_option("sem-equipamento")
    expect(page.get_by_text("Rascunho salvo automaticamente.")).to_be_visible()
    page.get_by_role("button",name="Salvar rascunho").click()
    expect(page.get_by_text("Rascunho salvo.",exact=True)).to_be_visible()
    page.get_by_text("Dados e gerenciamento do cadastro").click()
    page.get_by_role("button",name="Arquivar",exact=True).click()
    expect(page.get_by_text("Cadastro arquivado.")).to_be_visible()
    expect(page.get_by_role("button",name="Retomar",exact=True)).to_have_count(0)
    page.get_by_text("Dados e gerenciamento do cadastro").click()
    page.get_by_role("button",name="Reativar",exact=True).click()
    page.get_by_role("button",name="Retomar rascunho").click()
    expect(page.locator("select[name$=-eq]")).to_have_value("sem-equipamento")
    expect(page.get_by_label("Tentativa 1 — direito (kg no visor)")).to_have_value("32.5")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    page.get_by_role("button",name="Visualizar",exact=True).click()
    expect(page.get_by_role("heading",name="Identificação da avaliação")).to_be_visible()
    with page.expect_download() as dl:
        page.get_by_role("button",name="CSV",exact=True).click()
    csv=pathlib.Path(dl.value.path()).read_text(encoding="utf-8-sig")
    assert "32,5" in csv and "Equipamento" in csv and "Não informado" in csv
    page.get_by_role("button",name="Editar avaliação (Criar revisão)").click()
    page.get_by_label("Motivo da revisão").fill("Corrigir digitação")
    page.get_by_label("Tentativa 1 — direito (kg no visor)").fill("33")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    expect(page.locator("[data-estado=superada]")).to_be_visible()
    ok("Sem instrumento cadastrado, edição alternada, arquivo, reativação, CSV e revisão")
    assert not erros,erros
    ok("Sem exceções JavaScript")
    context.close()
    browser.close()
server.shutdown()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
