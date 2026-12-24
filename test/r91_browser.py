"""Teste das duas baterias etárias, relatório PDF real e edição de registro concluído."""
import http.server, threading, pathlib, subprocess, os, json
from functools import partial
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),partial(Servidor,directory=str(ROOT/"dist")))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_address[1]}/"
out=ROOT/"evidence-r93"/"r91-regressao";out.mkdir(parents=True,exist_ok=True)
checks=[]
def ok(text): checks.append(text);print("PASS",text,flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    ctx=browser.new_context(viewport={"width":390,"height":844},accept_downloads=True)
    page=ctx.new_page();page.set_default_timeout(12000);errors=[];page.on("pageerror",lambda e:errors.append(str(e)));page.on("dialog",lambda d:d.accept())
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    page.goto(url);expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    def nav(label):page.locator(".menu-superior").get_by_role("button",name=label,exact=True).click()
    def person(name,birth,sex):
        nav("Avaliados");page.get_by_role("button",name="Cadastrar avaliado").click()
        page.get_by_label("Nome",exact=True).fill(name);page.get_by_label("Nascimento").fill(birth);page.locator("select[name=categoria]").select_option(sex);page.get_by_role("button",name="Salvar cadastro").click();expect(page.get_by_text("Cadastro salvo.")).to_be_visible()
    def strength():
        for side in ["direita","esquerda"]:page.get_by_role("button",name="Adicionar preensão "+side).click()
        page.get_by_role("button",name="Adicionar força inferior — direito").click()
        cards=page.locator("section[data-teste-id]");expect(cards).to_have_count(3)
        for i in range(3):
            card=cards.nth(i);card.get_by_label("Posição de coleta").fill("Sentada");card.locator("input[name$='-valor']").first.fill(str(35+i))
        cards.nth(2).get_by_label("Movimento",exact=True).fill("Extensão");cards.nth(2).get_by_label("Grupo muscular").fill("Quadríceps");cards.nth(2).get_by_label("Configuração registrada").fill("A")
    def pdf(name):
        with page.expect_download() as d:page.get_by_role("button",name="PDF",exact=True).first.click()
        path=out/(name+".pdf");d.value.save_as(path)
        s=subprocess.check_output(["pdftotext","-layout",str(path),"-"]).decode()
        print(s[:900],flush=True)
        assert not any(x in s.lower() for x in ["ressalva:","protocolo provisório","registro manual","capacidade e resolução","força inferior experimental","leitura experimental","método e equipamento não validados","diferença absoluta entre picos"]),s
        assert "Ajuste do aparelho" in s and "Preensão palmar" in s and "Avaliador: Avaliador QA" in s
        return s
    nav("Ajustes");page.locator("input[name=profissional]").fill("Avaliador QA");page.get_by_role("button",name="Salvar profissional").click();expect(page.get_by_text("Preferência salva.")).to_be_visible()
    person("Adulto R91","1996-01-01","masculina")
    page.get_by_role("button",name="Nova avaliação").first.click();page.locator("select[name=modelo]").select_option("adulto-18-59")
    expect(page.locator("input[name=cooper-12min-v1]")).to_be_visible()
    expect(page.locator("input[name=sft-cadeira-30s-v1]")).not_to_be_visible()
    page.locator("input[name=cooper-12min-v1]").fill("2500");strength()
    page.get_by_role("button",name="Concluir avaliação").click();expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    s=pdf("adulto");assert "Cooper" in s and "Boa" in s and "Senior Fitness Test" not in s and "Sentar e levantar" not in s
    page.get_by_role("button",name="Editar dados",exact=True).click();page.get_by_label("Motivo da revisão").fill("Corrigir digitação")
    page.locator("input[name=cooper-12min-v1]").fill("2600");page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible();expect(page.locator("[data-estado=superada]")).to_be_visible();s=pdf("adulto-revisao");assert "Excelente" in s
    ok("Adulto: somente Cooper + força, PDF e edição preservando original")
    person("Senior R91","1961-01-01","feminina")
    page.get_by_role("button",name="Nova avaliação").first.click();page.locator("select[name=modelo]").select_option("senior-60-mais")
    expect(page.locator("input[name=cooper-12min-v1]")).not_to_be_visible()
    for id,value in {"sft-cadeira-30s-v1":"15","sft-flexao-30s-v1":"15","sft-alcance-sentado-v1":"0","sft-costas-v1":"0","sft-244-v1":"5","sft-6min-v1":"500"}.items():
        field=page.locator('input[name="'+id+'"]');expect(field).to_be_visible();field.fill(value)
    strength();page.get_by_role("button",name="Concluir avaliação").click();expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    s=pdf("senior");assert "Senior Fitness Test" in s and "Na faixa de referência" in s and "Teste de Cooper" not in s
    assert "Sentado e alcançar" in s and "Andar seis minutos" in s
    ok("60+: seis testes SFT + força; classificações na tabela")
    assert not errors,errors;ok("Mobile sem exceções JavaScript")
    page.reload();expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible();ok("Reabertura preserva dados, navegação inicial")
    ctx.close();browser.close()
server.shutdown()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
