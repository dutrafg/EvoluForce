"""Simula a API de pastas do navegador, testa conteúdo real de PDF e backup.
A janela de seleção e permissões do sistema operacional exigem teste físico."""
import pathlib,os,json
from playwright.sync_api import sync_playwright,expect
url=pathlib.Path(os.environ["EF_INSPECAO"]).resolve().as_uri()
checks=[]
def ok(s):
    checks.append(s);print("PASS",s,flush=True)
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    context=browser.new_context(accept_downloads=True,viewport={"width":360,"height":800})
    context.add_init_script("""
    window.efArquivos=[];window.efNegar=false;window.efFalhar=false;let n=0;
    Object.defineProperty(window,'showDirectoryPicker',{configurable:true,value:async()=>{
      if(window.efNegar)throw new DOMException('Permissão recusada','NotAllowedError');
      const pasta='pasta-teste-'+(++n);
      return {name:pasta,getFileHandle:async nome=>{
        let blob=null,fechado=false;
        return {createWritable:async()=>({write:async b=>{if(window.efFalhar)throw Error('Falha simulada');blob=b;},
          close:async()=>{if(!blob)throw Error('sem conteúdo');fechado=true;window.efArquivos.push({pasta,nome,blob});},
          abort:async()=>{blob=null;}}),
          getFile:async()=>{if(!fechado)throw Error('arquivo não confirmado');return blob;}};
      }};
    }});
    """)
    page=context.new_page();page.on("dialog",lambda d:d.accept())
    # Equivalente ao aceite automático de window.confirm na suíte anterior.
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")
    page.goto(url)
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Ajustes",exact=True).click()
    page.get_by_role('button',name='Todos os ajustes',exact=True).click()
    page.get_by_role("button",name="Escolher pasta — PDF das avaliações").click()
    page.get_by_role("button",name="Escolher pasta — backups criptografados").click()
    expect(page.get_by_text("PDF: pasta-teste-1 · Backup: pasta-teste-2")).to_be_visible()
    ok("Pastas distintas configuradas por gesto explícito")
    page.get_by_label("Senha da cópia automática").fill("backup-ficticio-123")
    page.get_by_role("button",name="Ativar cópia após concluir avaliação").click()
    expect(page.get_by_text("Cópia externa automática ativa nesta sessão.")).to_be_visible()
    expect(page.get_by_label("Senha da cópia automática")).to_have_value("")
    page.get_by_role("button",name="Avaliados",exact=True).click()
    page.get_by_role("button",name="Cadastrar avaliado").click()
    page.get_by_label("Nome",exact=True).fill("Pessoa fictícia externa")
    page.get_by_label("Nascimento").fill("1980-01-01")
    page.get_by_role("button",name="Salvar cadastro").click()
    expect(page.get_by_text("Cadastro salvo.")).to_be_visible()
    page.get_by_role("button",name="Nova avaliação").first.click()
    page.get_by_label("Sentar e levantar em 30 s (repetições)").fill("15")
    page.get_by_role("button",name="Concluir avaliação").click()
    expect(page.get_by_text("Cópia externa cifrada confirmada:",exact=False)).to_be_visible(timeout=15000)
    r=page.evaluate("async()=>({pasta:efArquivos[0].pasta,nome:efArquivos[0].nome,conteudo:await efArquivos[0].blob.text()})")
    assert r["pasta"]=="pasta-teste-2" and r["nome"].endswith(".json") and "Pessoa fictícia" not in r["conteudo"]
    assert json.loads(r["conteudo"])["formato"]=="evoluforce-2-backup"
    ok("Conclusão gera backup cifrado confirmado na pasta externa simulada")
    page.get_by_role("button",name="PDF",exact=True).click()
    expect(page.get_by_text("Arquivo salvo na pasta pasta-teste-1:",exact=False)).to_be_visible()
    pdf=bytes(page.evaluate("async()=>Array.from(new Uint8Array(await efArquivos[1].blob.arrayBuffer()))"))
    assert pdf.startswith(b"%PDF-1.4") and b"15 repeti" in pdf
    ok("PDF real confirmado em pasta diferente")
    page.get_by_role("button",name="Ajustes",exact=True).click()
    page.get_by_role('button',name='Todos os ajustes',exact=True).click()
    page.get_by_label("Senha própria do backup").fill("backup-ficticio-123")
    page.get_by_role("button",name="Exportar backup").click()
    expect(page.get_by_text("Arquivo salvo na pasta pasta-teste-2:",exact=False)).to_be_visible()
    assert page.evaluate("new Set(efArquivos.map(x=>x.nome)).size===3")
    ok("Backup manual possui nome único, sem sobrescrever o automático")
    # Confere a restauração do backup automático na aplicação.
    page.get_by_label("Senha do backup",exact=True).fill("backup-ficticio-123")
    page.locator("input[name=arquivo]").set_input_files({"name":"backup.json","mimeType":"application/json","buffer":r["conteudo"].encode()})
    page.get_by_role("button",name="Verificar e restaurar backup").click()
    expect(page.get_by_text("Restauração conferida: 0 novos registros.")).to_be_visible()
    ok("Backup externo automático autenticado e restaurável")
    page.evaluate("window.efNegar=true")
    page.get_by_role("button",name="Escolher pasta — PDF das avaliações").click()
    expect(page.get_by_text("Permissão recusada",exact=False)).to_be_visible()
    expect(page.get_by_text("PDF: pasta-teste-1 · Backup: pasta-teste-2")).to_be_visible()
    page.evaluate("window.efFalhar=true")
    page.get_by_label("Senha própria do backup").fill("backup-ficticio-123")
    page.get_by_role("button",name="Exportar backup").click()
    expect(page.get_by_text("Não foi possível gravar na pasta selecionada:",exact=False)).to_be_visible()
    assert page.evaluate("efArquivos.length===3")
    ok("Permissão recusada e falha de escrita não são anunciadas como sucesso")
    page.get_by_role("button",name="Usar Downloads — backups criptografados").click()
    expect(page.get_by_text("Cópia externa automática desativada.")).to_be_visible()
    page.get_by_label("Senha própria do backup").fill("backup-ficticio-123")
    with page.expect_download() as dl:page.get_by_role("button",name="Exportar backup").click()
    assert json.loads(pathlib.Path(dl.value.path()).read_text())["formato"]=="evoluforce-2-backup"
    expect(page.get_by_role("link",name="Baixar arquivo")).to_be_visible()
    ok("Alternativa de download real e link manual persistente")
    page.get_by_role("button",name="Reiniciar sessão",exact=True).last.click()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    page.get_by_role("button",name="Ajustes",exact=True).click()
    page.get_by_role('button',name='Todos os ajustes',exact=True).click()
    expect(page.get_by_text("PDF: Downloads · Backup: Downloads")).to_be_visible()
    expect(page.get_by_text("Cópia externa automática desativada.")).to_be_visible()
    ok("Bloqueio descarta pastas e autorização de cópia")
    browser.close()
print(json.dumps({"pass":len(checks),"checks":checks},ensure_ascii=False))
