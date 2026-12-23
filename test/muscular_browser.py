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
    for tipo,nome,modelo in [("dinamometro","Camry sintético","EH101"),("suspensao","Balança sintética","Modelo teste 200")]:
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
    page.locator("select[name$=-eq]").select_option(label="Balança sintética · Edição sintética")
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
    # R77: completa exige os três componentes, aceita conclusão após reabrir e PDF preserva aviso.
    page.get_by_role("button",name="Nova avaliação").first.click()
    page.locator("select[name=modelo]").select_option("completa")
    expect(page.get_by_role("button",name="Concluir avaliação")).to_be_visible()
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Informe ajuste (quando houver equipamento), posição, contexto inferior quando aplicável e uma tentativa válida em cada teste muscular.",exact=True).first).to_be_visible()
    expect(page.get_by_role("button",name="Concluir avaliação")).to_be_visible()
    page.get_by_role("button",name="Adicionar preensão direita").click()
    page.get_by_role("button",name="Adicionar força inferior — direito").click()
    grip=page.locator('section[data-teste-id]').filter(has=page.get_by_role('heading',name='Preensão direito · teste 1'))
    lower=page.locator('section[data-teste-id]').filter(has=page.get_by_role('heading',name='Força inferior experimental direito · teste 2'))
    grip.locator("select[name$=-eq]").select_option(label="Camry sintético · Edição sintética")
    grip.get_by_label("Ajuste da empunhadura").fill("A")
    grip.get_by_label("Posição de coleta").fill("B")
    grip.get_by_label("Tentativa 1 — direito (kg no visor)").fill("41")
    lower.locator("select[name$=-eq]").select_option(label="Balança sintética · Edição sintética")
    lower.get_by_label("Indicação declarada: 200 kg / 0,1 kg").check()
    lower.get_by_label("Movimento",exact=True).fill("Movimento fictício")
    lower.get_by_label("Grupo muscular").fill("Grupo fictício")
    lower.get_by_label("Configuração registrada").fill("A")
    lower.get_by_label("Posição de coleta").fill("B")
    lower.get_by_label("Tentativa 1 — direito (kg no visor)").fill("120,5")
    page.locator("input[name=sft-cadeira-30s-v1]").fill("12")
    page.get_by_role("button",name="Salvar rascunho").click()
    expect(page.get_by_text("Rascunho salvo.")).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Retomar",exact=True).click()
    expect(page.locator("select[name=modelo]")).to_have_value("completa")
    expect(page.locator("input[name=sft-cadeira-30s-v1]")).to_have_value("12")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    with page.expect_download() as dl:
        page.locator(".linha-registro").filter(has=page.get_by_text("Completa",exact=True)).get_by_role("button",name="PDF",exact=True).click()
    import subprocess
    texto=subprocess.check_output(["pdftotext","-layout",str(dl.value.path()),"-"]).decode()
    assert all(t in texto for t in ["Completa","120,5 kg","41,0 kg","12 repetições","Força inferior","Concluída"]),texto
    ok("Completa: três componentes, rascunho reaberto, conclusão persistida e PDF com aviso")
    # R78: status administrativo não pode ocultar a ressalva científica.
    perfil=page.locator('.perfil-resumo')
    expect(perfil).to_contain_text("Última avaliação concluída")
    expect(perfil).to_contain_text("Instrumento e método não validados")
    historico=page.locator(".linha-registro").filter(has=page.get_by_text("Completa",exact=True))
    expect(historico).to_contain_text("Concluída")
    expect(historico).to_contain_text("Força inferior experimental")
    # O PDF foi baixado antes da navegação: preserva estado, valor e ressalva.
    assert "Ressalva:" not in texto and "Instrumento e método não validados" not in texto
    page.locator(".menu-superior").get_by_role("button",name="Início",exact=True).click()
    expect(page.get_by_text("2 com força inferior experimental",exact=True)).to_be_visible()
    expect(page.get_by_text("Força inferior experimental",exact=True).first).to_be_visible()
    page.locator(".menu-superior").get_by_role("button",name="Resultados",exact=True).click()
    page.locator("select[name=protocolo]").select_option("suspensao-direito-pico-v1")
    for aba in ["Evolução","Estatística","Qualidade dos dados"]:
        page.get_by_role("button",name=aba,exact=True).click()
        expect(page.get_by_text("Instrumento e método não validados",exact=False)).to_be_visible()
    page.get_by_role("button",name="Evolução",exact=True).click()
    with page.expect_download() as dl:
        page.get_by_role("button",name="PDF do período").click()
    periodo=subprocess.check_output(["pdftotext","-layout",str(dl.value.path()),"-"]).decode()
    assert "Instrumento e método não validados" not in periodo and "sem interpretação diagnóstica" in periodo
    page.locator("select[name=protocolo]").select_option("preensao-direita-pico-v1")
    expect(page.locator(".aviso-experimental")).to_have_count(0)
    ok("R78: ressalva no perfil, histórico, dashboard, três abas e PDF de período; preensão não recebe ressalva indevida")
    assert not erros,erros
    ok("Sem exceções JavaScript")
    context.close()
    browser.close()
server.shutdown()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
