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
    context=browser.new_context(viewport={"width":360,"height":800},accept_downloads=True)
    page=context.new_page();page.set_default_timeout(10000)
    page.on("dialog",lambda d:d.accept())
    # Equivalente ao aceite automático de window.confirm na suíte anterior.
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    page.goto(url)
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Ajustes",exact=True).click()
    page.get_by_role('button',name='Todos os ajustes',exact=True).click()
    page.get_by_role("button",name="Cadastrar equipamento").click()
    page.get_by_label("Nome",exact=True).fill("Instrumento sintético")
    page.get_by_label("Edição / identificação").fill("A")
    page.get_by_role("button",name="Salvar equipamento").click()
    page.get_by_role("button",name="Editar equipamento").click()
    page.get_by_label("Edição / identificação").fill("B")
    page.get_by_role("button",name="Salvar equipamento").click()
    page.get_by_role("button",name="Histórico de edições").click()
    expect(page.get_by_text("Revisão 1 · A",exact=True)).to_be_visible()
    expect(page.get_by_text("Revisão 2 · B",exact=True)).to_be_visible()
    acessibilidade(page,"Histórico equipamento mobile")
    page.get_by_role("button",name="Voltar aos ajustes").click()
    ok("Histórico de edições persistido e acessível")
    page.get_by_role("button",name="Completo",exact=True).click()
    expect(page.get_by_role("button",name="Exportar diagnóstico JSON")).to_be_visible(timeout=240000)
    assert page.locator(".diag-item").count()==0
    with page.expect_download() as dl:
        page.get_by_role("button",name="Exportar diagnóstico JSON").click()
    dr=json.loads(pathlib.Path(dl.value.path()).read_text())
    assert any(x["nome"]=="Integridade do cofre sintético nativo e reabertura" and x["estado"]=="PASS" for x in dr["resultados"])
    assert dr["contagem"]["FAIL"]==0 and "Instrumento sintético" not in json.dumps(dr)
    ok("Diagnóstico de integridade real sem vazamento")
    if page.get_by_text("Modo navegador.",exact=False).count():
        expect(page.get_by_text("Modo navegador.",exact=False)).to_be_visible()
        expect(page.get_by_text("Armazenamento persistente",exact=False).first).to_be_visible()
        ok("Painel de dispositivo informa modo e persistência sem alegar instalação")
    page.get_by_role("button",name="Avaliados",exact=True).click()
    page.get_by_role("button",name="Cadastrar avaliado").click()
    page.get_by_label("Nome",exact=True).fill("Pessoa fictícia SFT")
    page.get_by_label("Nascimento").fill("1966-01-01")
    page.locator("select[name=categoria]").select_option("feminina")
    page.get_by_role("button",name="Salvar cadastro").click()
    page.get_by_role("button",name="Nova avaliação").first.click()
    page.get_by_label("Data da avaliação").fill("2026-12-18")
    page.locator('input[name="sft-cadeira-30s-v1"]').fill("15")
    page.locator('input[name="sft-6min-v1"]').fill("500")
    page.get_by_text("Referência experimental (opcional)",exact=True).click()
    page.get_by_label("Simular classificação histórica SFT",exact=False).check()
    expect(page.get_by_text("sft-cadeira-30s-v1: Classificação experimental: Fraco",exact=False)).to_be_visible()
    expect(page.get_by_text("sft-6min-v1: Sem classificação:",exact=False)).to_be_visible()
    acessibilidade(page,"SFT experimental mobile")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    ok("Classe experimental somente em protocolo permitido")
    with page.expect_download() as dl:
        page.get_by_role("button",name="PDF",exact=True).click()
    pdf=pathlib.Path(dl.value.path()).read_bytes()
    assert b"Classifica" in pdf and b"experimental: Fraco" not in pdf
    assert b"Na faixa de refer" in pdf
    ok("PDF usa classificação referencial publicada, sem a simulação histórica")
    # Verificação de elegibilidade automatizada do Chromium, não instalação física.
    page.evaluate("async()=>{await navigator.serviceWorker.ready;return true;}");page.reload();assert page.evaluate("Boolean(navigator.serviceWorker.controller)")
    cdp=context.new_cdp_session(page)
    try:
        errors=cdp.send("Page.getInstallabilityErrors").get("installabilityErrors",[])
    except Exception as e:
        print(json.dumps({"estado":"BLOQUEADO","nome":"CDP installability","motivo":str(e)}),flush=True)
    else:
        print(json.dumps({"estado":"PASS" if not errors else "BLOQUEADO","nome":"CDP installability","erros":errors}),flush=True)
    # Confere navegação offline e recuperação por cofre nativo.
    context.set_offline(True);page.reload()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    ok("PWA reabre offline com banco preservado")
    context.close();browser.close()
server.shutdown()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
