"""Teste nativo de migração em pares via origem HTTPS interceptada, sem rede ou dados reais."""
from pathlib import Path
from playwright.sync_api import sync_playwright
html=(Path(__file__).resolve().parents[1]/'dist'/'harness.html').read_text()
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page()
    page.route('https://evoluforce-teste.invalid/**',lambda route:route.fulfill(status=200,content_type='text/html',body=html))
    page.goto('https://evoluforce-teste.invalid/harness.html',wait_until='load',timeout=10000)
    print(page.evaluate('''async () => {
      const {abrirBancoIncremental,adaptarBanco,criarRepositorioIncremental,removerBancoIncremental}=window.efTeste('armazenamento/incremental-transacao.cjs');
      const {criarCadastro}=window.efTeste('avaliados/cadastro.cjs');
      const {salvarArquivo}=window.efTeste('avaliados/arquivo-trabalho.cjs');
      const hoje=()=> '2026-12-15',senha='Senha sintética 123456',id=crypto.randomUUID();
      const c=criarCadastro(crypto,hoje),p={nome:'Pessoa fictícia',nascimento:'2000-02-29',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''};
      const x=c.incluir(p);for(let i=0;i<5;i++)c.incluir({...p,nome:'Pessoa sintética '+i});const a=c.snapshot();
      const db=await abrirBancoIncremental(indexedDB,id);let r=criarRepositorioIncremental(adaptarBanco(db),crypto,hoje);
      const arquivo=await salvarArquivo(crypto,hoje,a,senha);await r.migrarArquivo(arquivo,senha,senha);
      if(JSON.stringify((await r.abrir(senha)).estado)!==JSON.stringify(a))throw Error('MIGRACAO_FALHOU');
      c.editar(x.id,x.revisao,{...p,nome:'Alterado'});const b=c.snapshot();
      let abortou=false;try{await r.publicar(b,senha,1,true);}catch(e){abortou=e.message==='INTERRUPCAO_SIMULADA';}
      if(!abortou||JSON.stringify((await r.abrir(senha)).estado)!==JSON.stringify(a))throw Error('ROLLBACK_FALHOU');
      const outra=await abrirBancoIncremental(indexedDB,id),r2=criarRepositorioIncremental(adaptarBanco(outra),crypto,hoje);
      const resultados=await Promise.allSettled([r.publicar(b,senha,1),r2.publicar(b,senha,1)]);
      if(resultados.filter(x=>x.status==='fulfilled').length!==1)throw Error('CAS_FALHOU');
      db.close();outra.close();const reaberto=await abrirBancoIncremental(indexedDB,id);r=criarRepositorioIncremental(adaptarBanco(reaberto),crypto,hoje);
      const final=await r.abrir(senha);if(final.revisao!==2||JSON.stringify(final.estado)!==JSON.stringify(b))throw Error('REABERTURA_FALHOU');
      reaberto.close();await removerBancoIncremental(indexedDB,id);return {status:'PASS',rollback:abortou,cas:1,reabertura:final.revisao};
    }'''))
    browser.close()
