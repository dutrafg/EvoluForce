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
    for tipo,nome,modelo in [("dinamometro","Camry sintético","Camry EH-101"),("suspensao","Balança sintética","")]:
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
    page.locator("select[name$=-eq]").select_option(label="Camry sintético · Edição sintética")
    page.get_by_label("Ajuste da empunhadura").fill("A")
    page.get_by_label("Posição de coleta").fill("B")
    page.get_by_label("Tentativa 1 — direito (kg no visor)").fill("42,5")
    page.get_by_label("Tentativa 2 — direito (kg no visor)").fill("90,1")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Informe a leitura entre 0 e 90 kg",exact=False).first).to_be_visible()
    page.get_by_label("Tentativa 2 — direito (kg no visor)").fill("40")
    acessibilidade(page,"Preensão no celular")
    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    ok("Preensão válida concluída; valor fora do limite rejeitado")
    with page.expect_download() as dl:
        page.get_by_role("button",name="PDF",exact=True).click()
    pdf=pathlib.Path(dl.value.path()).read_bytes()
    assert b"42,5 kg" in pdf and b"41,3 kg" in pdf
    ok("PDF contém pico e média de preensão")
    page.get_by_role("button",name="Nova avaliação").first.click()
    page.locator("select[name=modelo]").select_option("muscular")
    page.get_by_role("button",name="Adicionar força inferior — direito").click()
    page.get_by_text("Equipamento não aparece? Corrigir ou cadastrar").click()
    page.locator("select[name=eq-reparar]").select_option(label="Balança sintética · Edição sintética")
    page.get_by_label("Modelo real do instrumento").fill("Modelo teste 200")
    page.get_by_role("button",name="Salvar instrumento na coleta").click()
    expect(page.get_by_text("Instrumento salvo e disponível na coleta.")).to_be_visible()
    page.locator("select[name$=-eq]").select_option(label="Balança sintética · Edição sintética")
    ok("Modelo Camry com marca reconhecido; balança corrigida no mesmo cadastro dentro da avaliação")
    page.get_by_label("Indicação declarada: 200 kg / 0,1 kg").check()
    page.get_by_label("Movimento",exact=True).fill("Movimento fictício")
    page.get_by_label("Grupo muscular").fill("Grupo fictício")
    page.get_by_label("Configuração registrada").fill("A")
    page.get_by_label("Posição de coleta").fill("B")
    page.get_by_label("Tentativa 1 — direito (kg no visor)").fill("150,2")
    acessibilidade(page,"Força inferior experimental no celular")
    expect(page.get_by_role("button",name="Concluir avaliação")).to_be_visible()
    expect(page.get_by_text("Força inferior: leitura experimental do visor",exact=False)).to_be_visible()
    page.get_by_role("button",name="Salvar rascunho").click()
    expect(page.get_by_text("Rascunho salvo.")).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Retomar",exact=True).click()
    expect(page.get_by_label("Tentativa 1 — direito (kg no visor)")).to_have_value("150.2")
    expect(page.get_by_label("Movimento",exact=True)).to_have_value("Movimento fictício")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    ok("Força inferior experimental recuperada do IndexedDB e concluída")
    assert not erros,erros
    ok("Sem exceções JavaScript")
    context.close()
    browser.close()
server.shutdown()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
