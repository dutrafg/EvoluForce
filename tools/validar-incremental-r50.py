"""Ensaio nativo isolado do IndexedDB, usando exclusivamente cadastros fictícios."""
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page()
    page.goto('http://127.0.0.1:8765/harness.html',wait_until='load',timeout=10000)
    print(page.evaluate('''async () => {
      const {abrirBancoIncremental,adaptarBanco,criarRepositorioIncremental}=window.efTeste('armazenamento/incremental-transacao.cjs');
      const {criarCadastro}=window.efTeste('avaliados/cadastro.cjs');
      const hoje=()=> '2026-12-15',senha='Senha sintética 123456',id=crypto.randomUUID();
      const c=criarCadastro(crypto,hoje),p={nome:'Pessoa fictícia',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
      const x=c.incluir(p);c.incluir({...p,nome:'Outra pessoa'});const a=c.snapshot();
      const db=await abrirBancoIncremental(indexedDB,id);let r=criarRepositorioIncremental(adaptarBanco(db),crypto,hoje);
      await r.publicar(a,senha,null);c.editar(x.id,x.revisao,{...p,nome:'Alterado'});const b=c.snapshot();
      let abortou=false;try{await r.publicar(b,senha,1,true);}catch(e){abortou=e.message==='INTERRUPCAO_SIMULADA';}
      if(!abortou||JSON.stringify((await r.abrir(senha)).estado)!==JSON.stringify(a))throw Error('ROLLBACK_FALHOU');
      const outra=await abrirBancoIncremental(indexedDB,id),r2=criarRepositorioIncremental(adaptarBanco(outra),crypto,hoje);
      const resultados=await Promise.allSettled([r.publicar(b,senha,1),r2.publicar(b,senha,1)]);
      if(resultados.filter(x=>x.status==='fulfilled').length!==1)throw Error('CAS_FALHOU');
      db.close();outra.close();const reaberto=await abrirBancoIncremental(indexedDB,id);r=criarRepositorioIncremental(adaptarBanco(reaberto),crypto,hoje);
      const final=await r.abrir(senha);if(final.revisao!==2||JSON.stringify(final.estado)!==JSON.stringify(b))throw Error('REABERTURA_FALHOU');
      reaberto.close();return {status:'PASS',rollback:abortou,cas:1,reabertura:final.revisao};
    }'''))
    browser.close()
