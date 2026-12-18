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
    context=browser.new_context(viewport={"width":1280,"height":800},accept_downloads=True)
    page=context.new_page()
    erros=[]
    page.on("pageerror",lambda e:erros.append(str(e)))
    page.on("dialog",lambda d:d.accept())
    externas=[]
    page.on("request",lambda r: externas.append(r.url) if r.url.startswith(("http://","https://")) else None)
    page.goto(url)
    if inspecao:
        expect(page.get_by_text("HTML de inspeção · Utilize apenas dados fictícios.",exact=False)).to_be_visible()
        assert page.evaluate("isSecureContext && !!crypto.subtle")
        ok("Aviso de inspeção e criptografia disponíveis no arquivo local")
    expect(page.get_by_role("heading",name="Criar cofre local")).to_be_visible()
    acessibilidade(page,"Cofre")
    page.get_by_label("Senha (mínimo 12 caracteres)").fill("senha-ficticia-123")
    page.get_by_role("button",name="Criar cofre").click()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    ok("Banco IndexedDB nativo inicializado e cofre criado")
    acessibilidade(page,"Início")
    page.get_by_role("button",name="Localizar avaliado").click()
    page.get_by_role("button",name="Cadastrar avaliado").click()
    page.get_by_label("Nome",exact=True).fill("Pessoa fictícia")
    page.get_by_label("Nascimento").fill("1980-02-29")
    page.get_by_role("button",name="Salvar cadastro").click()
    expect(page.get_by_text("Cadastro salvo.")).to_be_visible()
    ok("Cadastro salvo somente após confirmação")
    acessibilidade(page,"Perfil")
    page.get_by_role("button",name="Nova avaliação").first.click()
    acessibilidade(page,"Coleta funcional")
    page.get_by_label("Sentar e levantar em 30 s (repetições)").fill("12")
    page.get_by_label("Sentado e alcançar (cm)").fill("-2,5")
    page.get_by_label("Contexto e condições").fill("Registro sintético")
    page.get_by_role("button",name="Salvar rascunho").click()
    expect(page.get_by_text("Rascunho salvo.")).to_be_visible()
    ok("Rascunho com decimal negativo salvo")
    page.reload()
    expect(page.get_by_role("heading",name="Desbloquear cofre")).to_be_visible()
    page.get_by_label("Senha (mínimo 12 caracteres)").fill("senha-errada-123")
    page.get_by_role("button",name="Desbloquear",exact=True).click()
    expect(page.get_by_text("Não foi possível autenticar os dados.",exact=False)).to_be_visible()
    page.get_by_label("Senha (mínimo 12 caracteres)").fill("senha-ficticia-123")
    page.get_by_role("button",name="Desbloquear",exact=True).click()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Retomar",exact=True).click()
    expect(page.get_by_label("Sentar e levantar em 30 s (repetições)")).to_have_value("12")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    ok("Senha errada rejeitada e rascunho recuperado; conclusão transacional")
    with page.expect_download() as dl:
        page.get_by_role("button",name="PDF",exact=True).click()
    pdf=pathlib.Path(dl.value.path()).read_bytes()
    assert pdf.startswith(b"%PDF-1.4") and b"12 repeti" in pdf
    ok("Download PDF real contém medida original")
    page.get_by_role("button",name="Visualizar",exact=True).click()
    page.get_by_role("button",name="Criar revisão").click()
    page.get_by_label("Motivo da revisão").fill("Correção sintética")
    page.get_by_label("Sentar e levantar em 30 s (repetições)").fill("14")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    expect(page.locator(".selo[data-estado=superada]")).to_be_visible()
    ok("Revisão histórica preserva avaliação original")
    page.get_by_role("button",name="Resultados",exact=True).first.click()
    expect(page.get_by_text("Observações (n): 1")).to_be_visible()
    expect(page.get_by_role("cell",name="14",exact=True)).to_be_visible()
    with page.expect_download() as dl:
        page.get_by_role("button",name="PDF do período").click()
    assert b"14 repeti" in pathlib.Path(dl.value.path()).read_bytes()
    ok("Filtro longitudinal por avaliado e PDF de evolução com gráfico")
    acessibilidade(page,"Resultados")
    # Segunda aba aberta com a mesma revisão -> conflito detectado após escrita.
    segunda=context.new_page();segunda.goto(url)
    segunda.get_by_label("Senha (mínimo 12 caracteres)").fill("senha-ficticia-123")
    segunda.get_by_role("button",name="Desbloquear",exact=True).click()
    expect(segunda.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Avaliados",exact=True).first.click()
    page.get_by_role("button",name="Cadastrar avaliado").click()
    page.get_by_label("Nome",exact=True).fill("Pessoa fictícia")
    page.get_by_label("Nascimento").fill("1990-01-01")
    page.get_by_role("button",name="Salvar cadastro").click()
    expect(page.get_by_text("Cadastro salvo.")).to_be_visible()
    segunda.get_by_role("button",name="Avaliados",exact=True).first.click()
    segunda.get_by_role("button",name="Cadastrar avaliado").click()
    segunda.get_by_label("Nome",exact=True).fill("Pessoa divergente")
    segunda.get_by_label("Nascimento").fill("1990-01-01")
    segunda.get_by_role("button",name="Salvar cadastro").click()
    expect(segunda.get_by_text("Outra aba alterou os dados.",exact=False)).to_be_visible()
    segunda.close()
    ok("Concorrência entre abas rejeitada; homônimo independente")
    page.get_by_role("button",name="Ajustes",exact=True).first.click()
    page.get_by_role('button',name='Todos os ajustes',exact=True).click()
    page.locator('select[name=tema]').select_option("escuro")
    expect(page.locator("html")).to_have_attribute("data-tema","escuro")
    page.locator('select[name=paleta]').select_option("oceano")
    expect(page.locator("html")).to_have_attribute("data-paleta","oceano")
    acessibilidade(page,"Ajustes em tema escuro/oceano")
    page.get_by_role("button",name="Cadastrar equipamento").click()
    page.get_by_label("Nome",exact=True).fill("Cronômetro fictício")
    page.get_by_label("Edição / identificação").fill("Fabricante A")
    page.get_by_role("button",name="Salvar equipamento").click()
    expect(page.get_by_text("Equipamento salvo.",exact=False)).to_be_visible()
    page.get_by_role("button",name="Editar equipamento").click()
    page.get_by_label("Edição / identificação").fill("Fabricante B")
    page.get_by_role("button",name="Salvar equipamento").click()
    expect(page.get_by_text("Fabricante B · revisão 2")).to_be_visible()
    ok("Cadastro e edição de equipamento nativo")
    page.get_by_label("Senha própria do backup").fill("backup-ficticio-123")
    with page.expect_download() as dl:
        page.get_by_role("button",name="Exportar backup").click()
    arq=pathlib.Path(dl.value.path()).read_bytes()
    assert b"Pessoa fict" not in arq and json.loads(arq)["formato"]=="evoluforce-2-backup"
    ok("Backup cifrado exportado e tema alterado")
    page.get_by_label("Senha do backup",exact=True).fill("backup-ficticio-123")
    page.locator("input[name=arquivo]").set_input_files({"name":"backup.json","mimeType":"application/json","buffer":arq})
    page.get_by_role("button",name="Verificar e restaurar backup").click()
    expect(page.get_by_text("Restauração conferida: 0 novos registros.")).to_be_visible()
    ok("Restauração idempotente nativa por arquivo")
    if not inspecao:
        page.wait_for_function("navigator.serviceWorker.controller !== null",timeout=15000)
    else:
        assert page.evaluate("async () => (await indexedDB.databases()).map(d=>d.name)") == ["evoluforce-2-inspecao-beta1"]
        assert page.evaluate("!navigator.serviceWorker || !navigator.serviceWorker.controller")
        assert not externas, externas
        ok("Banco isolado, sem service worker e sem requisições externas")
    context.set_offline(True);page.reload()
    expect(page.get_by_role("heading",name="Desbloquear cofre")).to_be_visible()
    page.get_by_label("Senha (mínimo 12 caracteres)").fill("senha-ficticia-123")
    page.get_by_role("button",name="Desbloquear",exact=True).click()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    ok("Reabertura offline do arquivo local" if inspecao else "Reabertura offline em Chromium com armazenamento persistente")
    for largura in [320,360,768,1024,1280,1920]:
        page.set_viewport_size({"width":largura,"height":800})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        ok(f"Layout inicial sem rolagem horizontal: {largura}px")
    for largura in [320,360,768,1024,1280,1920]:
        page.set_viewport_size({"width":largura,"height":800})
        for nome in ["Início","Avaliados","Resultados","Relatórios","Ajustes"]:
            page.get_by_role("button",name=nome,exact=True).first.click()
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),(nome,largura)
        if largura <= 800:
            assert page.evaluate("""() => [...document.querySelectorAll('.mobile .botao')].every(b=>{
                const label=b.lastElementChild;return label.scrollWidth<=b.clientWidth&&b.getBoundingClientRect().height>=44;
            })"""),largura
        ok(f"Todos os cinco destinos sem rolagem horizontal: {largura}px")
    if os.environ.get("EF_CAPTURAS"):
        pasta=pathlib.Path(os.environ["EF_CAPTURAS"]);pasta.mkdir(parents=True,exist_ok=True)
        for largura in [360,1440]:
            page.set_viewport_size({"width":largura,"height":900})
            for nome in ["Início","Resultados","Relatórios","Ajustes"]:
                page.get_by_role("button",name=nome,exact=True).first.click()
                page.screenshot(path=str(pasta/f"{largura}-{nome}.png"))
    page.set_viewport_size({"width":1280,"height":800})
    for tema in ["claro","escuro"]:
        page.locator('select[name=tema]').select_option(tema)
        for paleta in ["original","oceano","esmeralda","grafite","ameixa"]:
            page.locator('select[name=paleta]').select_option(paleta)
            acessibilidade(page,f"Ajustes {tema}/{paleta}")
    assert not erros,erros
    if inspecao: assert not externas,externas
    ok("Sem exceções JavaScript não tratadas no fluxo")
    context.close()
    browser.close()
server.shutdown()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
