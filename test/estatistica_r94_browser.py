"""Integração pelo fluxo real, com dados fictícios e banco isolado."""
import http.server, threading, pathlib, subprocess, os, json
from functools import partial
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Server(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),partial(Server,directory=str(ROOT/"dist")))
threading.Thread(target=server.serve_forever,daemon=True).start()
out=ROOT/"evidence-r94";out.mkdir(exist_ok=True)
checks=[]
def ok(s):checks.append(s);print("PASS",s,flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":390,"height":844},accept_downloads=True)
    page=ctx.new_page();page.set_default_timeout(12000);errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_address[1]}/");expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    def nav(s):page.locator(".menu-superior").get_by_role("button",name=s,exact=True).click()
    def person(name,birth):
        nav("Avaliados");page.get_by_role("button",name="Cadastrar avaliado").click()
        page.get_by_label("Nome",exact=True).fill(name);page.get_by_label("Nascimento").fill(birth)
        page.get_by_role("button",name="Salvar cadastro").click();expect(page.get_by_text("Cadastro salvo.")).to_be_visible()
        page.get_by_role("button",name="Estatística de treino",exact=True).click()
        return page.locator("select[name=treino-pessoa]").input_value()
    def add(load,exercise="Supino fictício",date="2025-01-02"):
        page.locator("input[name=data]").fill(date);page.locator("input[name=exercicio]").fill(exercise)
        page.locator("select[name=grupo]").select_option("Peito");page.locator("input[name=series]").fill("3");page.locator("input[name=repeticoes]").fill("10");page.locator("input[name=carga]").fill(str(load));page.get_by_role("button",name="Salvar registro",exact=True).click();expect(page.get_by_text("Registro de treinamento salvo.")).to_be_visible()
    a=person("Pessoa QA","1990-01-01");add(50);add(60,date="2025-01-09")
    page.locator("select[name=treino-periodo]").select_option("todos");expect(page.get_by_text("3.300 kg",exact=True).first).to_be_visible();ok("Cadastro pelo perfil, dois registros e volume 3300")
    page.get_by_role("button",name="Editar registro").first.click();page.locator("input[name=carga]").fill("65");page.get_by_role("button",name="Salvar edição").click();expect(page.get_by_text("3.450 kg",exact=True).first).to_be_visible();ok("Edição altera cálculo real")
    b_id=person("Pessoa QA","1991-01-01");assert a!=b_id;add(10,"Outro exercício")
    page.locator("select[name=treino-periodo]").select_option("todos");assert page.get_by_text("Supino fictício",exact=False).count()==0
    expect(page.get_by_text("300 kg",exact=True).first).to_be_visible();ok("Homônimos com UUID distinto, nenhuma mistura")
    page.locator("select[name=treino-pessoa]").select_option(a);expect(page.get_by_text("3.450 kg",exact=True).first).to_be_visible()
    with page.expect_download() as d:page.get_by_role("button",name="Gerar PDF de treinamento").click()
    dest=out/"estatistica.pdf";d.value.save_as(dest);s=subprocess.check_output(["pdftotext","-layout",str(dest),"-"]).decode()
    assert "Pessoa QA" in s and "Supino fictício" in s and "Outro exercício" not in s and "3.450" in s,s
    ok("PDF real, volume, nome e privacidade")
    # Importação cifrada sintética: arquivo autêntico com o UUID criado na UI.
    fixture=out/"fixture-treino.json"
    subprocess.run(["node","-e", """const {exportarTreinos}=require('./src/estatistica/backup.cjs');const {treino}=require('./src/estatistica/motor.cjs');const {novoId}=require('./src/nucleo/contratos.cjs');const fs=require('node:fs');const id=process.argv[1];exportarTreinos([{id:novoId(),rev:1,tipo:'treino',excluido:false,dados:treino({avaliadoId:id,data:'2025-01-12',exercicio:'Remada teste importado',grupo:'Costas',series:3,repeticoes:10,carga:10})}],id,'senha-ficticia-123456').then(x=>fs.writeFileSync(process.argv[2],x));""",a,str(fixture)],cwd=ROOT,check=True)
    def abrir_importacao():
        page.get_by_text("Backup individual de treino",exact=True).click()
        page.get_by_label("Arquivo de backup de treino",exact=True).set_input_files(str(fixture))
        page.get_by_label("Senha do arquivo",exact=True).fill("senha-ficticia-123456")
        page.get_by_role("button",name="Conferir e importar backup").click()
    abrir_importacao()
    page.get_by_role("button",name="Importar",exact=True).click()
    expect(page.get_by_text("Backup de treino importado.")).to_be_visible()
    expect(page.get_by_text("3.750 kg",exact=True).first).to_be_visible()
    ok("Importação cifrada real com UUID e prévia")
    abrir_importacao();expect(page.get_by_text("Todos os registros já estão",exact=False)).to_be_visible()
    ok("Importação repetida não duplica")
    page.reload();expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible();page.get_by_role("button",name="Estatística de treinamento",exact=True).click()
    page.locator("select[name=treino-pessoa]").select_option(a);page.locator("select[name=treino-periodo]").select_option("todos")
    page.get_by_role("button",name="Desfazer importação",exact=True).click()
    page.get_by_role("button",name="Desfazer",exact=True).click()
    expect(page.get_by_text("Importação desfeita.",exact=False)).to_be_visible()
    expect(page.get_by_text("3.450 kg",exact=True).first).to_be_visible()
    assert page.get_by_text("Remada teste importado",exact=False).count()==0
    ok("Reversão persistente após reabrir preserva registros anteriores")
    page.get_by_text("Cópias privadas locais (até cinco)",exact=True).click()
    page.get_by_role("button",name="Criar cópia privada agora",exact=True).click()
    expect(page.get_by_text("Cópia privada criada.")).to_be_visible()
    page.get_by_text("Cópias privadas locais (até cinco)",exact=True).click()
    expect(page.get_by_role("button",name="Conferir cópia",exact=True).first).to_be_visible()
    ok("Snapshot privado cifrado integrado ao banco")
    page.get_by_role("button",name="Conferir cópia",exact=True).first.click()
    expect(page.get_by_text("Nenhum registro novo nesta cópia.")).to_be_visible()
    ok("Prévia do snapshot sem sobrescrever")
    fixture.unlink()
    for width in (320,390,768,1366):
        page.set_viewport_size({"width":width,"height":844});page.wait_for_timeout(150)
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),width
        page.screenshot(path=str(out/f"estatistica-{width}.png"),full_page=True)
    ok("Responsividade em quatro larguras")
    page.reload();expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible();page.get_by_role("button",name="Estatística de treinamento",exact=True).click()
    page.locator("select[name=treino-pessoa]").select_option(a);page.locator("select[name=treino-periodo]").select_option("todos");expect(page.get_by_text("3.450 kg",exact=True).first).to_be_visible();ok("Persistência real após reabertura")
    page.evaluate("navigator.serviceWorker.ready")
    page.wait_for_function("!!navigator.serviceWorker.controller",timeout=15000)
    ctx.set_offline(True);page.reload();expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Estatística de treinamento",exact=True).click()
    page.locator("select[name=treino-pessoa]").select_option(a);page.locator("select[name=treino-periodo]").select_option("todos")
    expect(page.get_by_text("3.450 kg",exact=True).first).to_be_visible()
    with page.expect_download() as d:page.get_by_role("button",name="Gerar PDF de treinamento").click()
    d.value.save_as(out/"estatistica-offline.pdf")
    ok("PWA offline: reabertura, registros, PDF sem rede")
    ctx.set_offline(False)
    # Tema escuro e acessibilidade pelo mecanismo real.
    nav("Ajustes");page.get_by_role("button",name="Todos os ajustes",exact=True).click()
    page.locator("select[name=tema]").select_option("escuro")
    nav("Início");page.get_by_role("button",name="Estatística de treinamento",exact=True).click()
    page.locator("select[name=treino-pessoa]").select_option(a);page.locator("select[name=treino-periodo]").select_option("todos")
    page.set_viewport_size({"width":390,"height":844})
    page.evaluate((ROOT/"node_modules/axe-core/axe.min.js").read_text())
    axe=page.evaluate("async()=>await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})")
    (out/"axe-escuro.json").write_text(json.dumps(axe["violations"],ensure_ascii=False,indent=2))
    assert not axe["violations"],[(x["id"],[n["target"] for n in x["nodes"]]) for x in axe["violations"]]
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    page.screenshot(path=str(out/"estatistica-escuro.png"),full_page=True);ok("Tema escuro no mobile e axe sem violações")
    # Backup global criado pelo botão nativo, autenticado e restaurado num novo perfil.
    nav("Ajustes");page.get_by_role("button",name="Todos os ajustes",exact=True).click()
    form=page.locator("form").filter(has=page.get_by_role("button",name="Exportar backup",exact=True))
    form.locator("input[name=senha]").fill("senha-global-ficticia-1234")
    with page.expect_download() as d:form.get_by_role("button",name="Exportar backup",exact=True).click()
    gf=out/"backup-global-teste.json";d.value.save_as(gf)
    novo=b.new_context(viewport={"width":390,"height":844},accept_downloads=True);np=novo.new_page();np.goto(f"http://127.0.0.1:{server.server_address[1]}/")
    expect(np.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    np.locator(".menu-superior").get_by_role("button",name="Ajustes",exact=True).click();np.get_by_role("button",name="Todos os ajustes",exact=True).click()
    rf=np.locator("form").filter(has=np.get_by_role("button",name="Verificar e restaurar backup",exact=True))
    rf.locator("input[name=senha]").fill("senha-global-ficticia-1234");rf.locator("input[type=file]").set_input_files(str(gf));rf.get_by_role("button",name="Verificar e restaurar backup",exact=True).click()
    np.get_by_role("button",name="Importar registros",exact=True).click();expect(np.get_by_text("Restauração conferida:",exact=False)).to_be_visible()
    np.locator(".menu-superior").get_by_role("button",name="Início",exact=True).click();np.get_by_role("button",name="Estatística de treinamento",exact=True).click()
    np.locator("select[name=treino-pessoa]").select_option(a);np.locator("select[name=treino-periodo]").select_option("todos");expect(np.get_by_text("3.450 kg",exact=True).first).to_be_visible()
    np.locator("select[name=treino-pessoa]").select_option(b_id);expect(np.get_by_text("300 kg",exact=True).first).to_be_visible()
    assert np.get_by_text("Supino fictício",exact=False).count()==0
    novo.close();gf.unlink();ok("Backup global autêntico restaurado em perfil isolado com UUIDs e volumes corretos")
    assert not errors,errors
    ctx.close();b.close()
server.shutdown()
(out/"browser.json").write_text(json.dumps({"pass":len(checks),"checks":checks,"errors":errors},ensure_ascii=False,indent=2))
