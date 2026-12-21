"""Valida a central de relatórios com dados fictícios no próprio HTML local."""
import json, os, pathlib, re
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]
url=pathlib.Path(os.environ["EF_INSPECAO"]).resolve().as_uri()
checks=[]
def ok(nome):
    checks.append(nome)
    print("PASS",nome,flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    context=browser.new_context(viewport={"width":360,"height":800},accept_downloads=True)
    page=context.new_page()
    erros=[]
    page.on("pageerror",lambda e:erros.append(str(e)))
    page.on("dialog",lambda d:d.accept())
    # Equivalente ao aceite automático de window.confirm na suíte anterior.
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    page.goto(url)
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Relatórios",exact=True).click()
    expect(page.get_by_text("Exemplo fictício",exact=True)).to_be_visible()
    with page.expect_download() as exemplo:page.get_by_role("button",name="Ver relatório de exemplo (PDF)").click()
    assert pathlib.Path(exemplo.value.path()).read_bytes().startswith(b"%PDF")
    ok("Exemplo fictício com PDF no estado vazio")
    page.get_by_role("button",name="Avaliados",exact=True).click()
    def cadastro(data):
        page.get_by_role("button",name="Cadastrar avaliado").click()
        page.get_by_label("Nome",exact=True).fill("Nome homônimo")
        page.get_by_label("Nascimento").fill(data)
        page.get_by_role("button",name="Salvar cadastro").click()
        expect(page.get_by_text("Cadastro salvo.")).to_be_visible()
    def concluir(valor,data):
        page.get_by_role("button",name="Nova avaliação").first.click()
        page.get_by_label("Data da avaliação").fill(data)
        page.get_by_label("Sentar e levantar em 30 s (repetições)").fill(str(valor))
        page.get_by_role("button",name="Concluir avaliação").click()
        expect(page.get_by_text("Avaliação concluída e salva.")).to_be_visible()
    cadastro("1980-01-01")
    concluir(12,"2026-01-01")
    concluir(14,"2026-02-01")
    page.get_by_role("button",name="Avaliados",exact=True).click()
    cadastro("1990-01-01")
    concluir(23,"2026-01-01")
    page.get_by_role("button",name="Gerar relatórios PDF").click()
    expect(page.get_by_role("heading",name="Relatórios PDF")).to_be_visible()
    pessoa=page.locator("select[name=pdf-pessoa]")
    sessao=page.locator("select[name=pdf-sessao]")
    tipo=page.locator("select[name=pdf-tipo]")
    gerar=page.get_by_role("button",name="Gerar e baixar PDF")
    expect(gerar).to_be_disabled()
    expect(pessoa.locator("option:checked")).to_contain_text("01/01/1990")
    assert sessao.locator("option").count()==2
    opcoes=pessoa.locator("option").all_text_contents()
    primeira=next(x for x in opcoes if "01/01/1980" in x)
    segunda=next(x for x in opcoes if "01/01/1990" in x)
    pessoa.select_option(label=primeira)
    assert sessao.locator("option").count()==3
    sessao.select_option(index=1)
    expect(gerar).to_be_enabled()
    expect(page.locator(".previa-pdf")).to_contain_text("14 repetições")
    def pdf():
        with page.expect_download() as d: gerar.click()
        dados=pathlib.Path(d.value.path()).read_bytes()
        assert dados.startswith(b"%PDF-1.4")
        assert re.search(rb"startxref\s+\d+\s+%%EOF",dados)
        return dados
    dados=pdf()
    assert b"14 repeti" in dados and b"23 repeti" not in dados
    ok("Completo: PDF íntegro, UUID do homônimo correto e medida original")
    tipo.select_option("executivo")
    dados=pdf()
    assert b"14 repeti" in dados and b"Protocolo:" not in dados
    ok("Executivo com conteúdo resumido")
    pessoa.select_option(label=segunda)
    expect(gerar).to_be_disabled()
    expect(page.locator(".previa-pdf")).to_be_empty()
    sessao.select_option(index=1)
    dados=pdf()
    assert b"23 repeti" in dados and b"14 repeti" not in dados
    ok("Troca de homônimo limpa prévia e seleção; sem mistura")
    tipo.select_option("periodo")
    pessoa.select_option(label=primeira)
    page.locator("select[name=pdf-indicador]").select_option("sft-cadeira-30s-v1")
    page.locator("input[name=pdf-inicio]").fill("2026-02-02")
    page.locator("input[name=pdf-fim]").fill("2026-01-01")
    expect(gerar).to_be_disabled()
    expect(page.get_by_text("O início não pode ser posterior ao fim.")).to_be_visible()
    page.locator("input[name=pdf-inicio]").fill("2026-01-01")
    page.locator("input[name=pdf-fim]").fill("2026-02-01")
    expect(gerar).to_be_enabled()
    dados=pdf()
    assert b"n: 2" in dados and b"12 repeti" in dados and b"14 repeti" in dados
    assert b"23 repeti" not in dados and b"S\\351rie temporal" in dados
    ok("Período gera estatística e gráfico; intervalo invertido bloqueado")
    page.locator("input[name=pdf-inicio]").fill("2026-02-01")
    dados=pdf()
    assert b"n: 1" in dados and b"12 repeti" not in dados
    page.locator("input[name=pdf-inicio]").fill("2026-01-01")
    page.locator("select[name=pdf-indicador]").select_option("sft-244-v1")
    expect(gerar).to_be_disabled()
    expect(page.get_by_text("Nenhum resultado para este indicador e período.")).to_be_visible()
    ok("Período filtra datas e ausência não gera PDF")
    for w in [320,360,768,1280]:
        page.set_viewport_size({"width":w,"height":800})
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),w
    ok("Sem rolagem horizontal a 320/360/768/1280 px")
    page.evaluate((root/"node_modules/axe-core/axe.min.js").read_text())
    a=page.evaluate("async()=>await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})")
    assert not a["violations"], [(v["id"],v["nodes"]) for v in a["violations"]]
    ok("Central PDF: acessibilidade automática WCAG 2.1 AA")
    assert not erros,erros
    ok("Sem exceção JavaScript")
    browser.close()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
