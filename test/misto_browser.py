"""Simula 1.000 avaliados e 2.000 sessões vinculadas no IndexedDB real."""
import os, pathlib, json
from playwright.sync_api import sync_playwright

root=pathlib.Path(__file__).resolve().parents[1]
bundle=(root/"dist/app.js").read_text()
fim='req("interface/app.cjs");})();'
assert fim in bundle
bundle=bundle.replace(fim,'return {Repositorio:req("armazenamento/repositorio.cjs").Repositorio,abrirBanco:req("armazenamento/indexeddb.cjs").abrirBanco,sinteticos:req("diagnostico/central.cjs").sinteticos,sessao:req("sessoes/contrato.cjs").sessao};})();')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None,args=["--no-sandbox"])
    page=browser.new_page()
    page.goto(pathlib.Path(os.environ["EF_INSPECAO"]).resolve().as_uri())
    page.evaluate("globalThis.efTeste="+bundle)
    result=page.evaluate("""async ()=>{
      const {Repositorio,abrirBanco,sinteticos,sessao}=efTeste;
      const nome='ef-misto-'+crypto.randomUUID(),senha='senha-ficticia-123';
      const pessoas=sinteticos(1000), sessoes=[];
      for(const [i,p] of pessoas.entries()){
        const dados=sessao({avaliadoId:p.id,modelo:'funcional',estado:'concluida',data:'2026-01-01',
          resultados:{'sft-cadeira-30s-v1':i%30},testeIds:{'sft-cadeira-30s-v1':crypto.randomUUID()}});
        const original={id:crypto.randomUUID(),tipo:'sessao',rev:1,excluido:false,dados};
        const segunda={id:crypto.randomUUID(),tipo:'sessao',rev:1,excluido:false,dados:sessao({...dados,
          data:'2026-02-01',resultados:{'sft-cadeira-30s-v1':(i%30)+1},testeIds:{'sft-cadeira-30s-v1':crypto.randomUUID()}})};
        sessoes.push(original,segunda);
      }
      let db=await abrirBanco(nome),r=new Repositorio(db);await r.desbloquear(senha);
      const inicio=performance.now();await r.restaurar([...pessoas,...sessoes]);
      const gravacao=Math.round(performance.now()-inicio);
      r.bloquear();db.close();db=await abrirBanco(nome);r=new Repositorio(db);
      const t=performance.now();await r.desbloquear(senha);const reabertura=Math.round(performance.now()-t);
      if(r.exportar().length!==3000||!sessoes.every(s=>{
        const a=r.obter(s.id);return a?.dados.avaliadoId===s.dados.avaliadoId &&
          a.dados.resultados['sft-cadeira-30s-v1']===s.dados.resultados['sft-cadeira-30s-v1'] &&
          a.dados.testeIds['sft-cadeira-30s-v1']===s.dados.testeIds['sft-cadeira-30s-v1'];
      }))throw Error('Vínculo ou medida divergente');
      const integridade=await r.verificarIntegridade();
      if(integridade.estado!=='PASS')throw Error('Integridade inválida');
      r.bloquear();db.close();
      return {estado:'PASS',avaliados:1000,sessoes:2000,registros:3000,gravacao_ms:gravacao,reabertura_ms:reabertura,integridade:integridade.estado};
    }""")
    print(json.dumps(result,ensure_ascii=False))
    browser.close()
