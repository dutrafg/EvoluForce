const test=require('node:test');
const assert=require('node:assert/strict');
require('fake-indexeddb/auto');
const idb=require('../src/armazenamento/indexeddb.cjs');
const {Repositorio}=require('../src/armazenamento/repositorio.cjs');
const {sinteticos}=require('../src/diagnostico/dados.cjs');
const backup=require('../src/backup/arquivo.cjs');
const senha='senha-ficticia-r14-123';
/** Cria um banco exclusivo para cada teste de contrato. */
async function banco(){return idb.abrirBanco('r14-'+crypto.randomUUID());}
test('r14: desbloqueio e conferência não concorrem com bloqueio ou outra abertura',async()=>{
  const db=await banco(),r=new Repositorio(db);
  try{
    const p=r.desbloquear(senha);
    await assert.rejects(r.desbloquear(senha),{codigo:'OCUPADO'});
    assert.throws(()=>r.bloquear(),{codigo:'OCUPADO'});
    await p;
    const v=r.verificarIntegridade();
    assert.throws(()=>r.bloquear(),{codigo:'OCUPADO'});
    await assert.rejects(r.salvar([{...sinteticos(1)[0],rev:0}]),{codigo:'OCUPADO'});
    await v;r.bloquear();
    await assert.rejects(r.desbloquear('senha-errada-1234'));
    assert.throws(()=>r.exportar(),{codigo:'BLOQUEADO'});
    await r.desbloquear(senha);
  }finally{db.close();}
});
test('r14: troca física de envelopes não autentica identidade',async()=>{
  const db=await banco(),r=new Repositorio(db);
  try{await r.desbloquear(senha);await r.restaurar(sinteticos(2));
    const {meta,registros}=await idb.ler(db);
    await idb.gravar(db,meta.revisao,meta,[{...registros[0],envelope:registros[1].envelope}]);
    await assert.rejects(r.verificarIntegridade(),{codigo:'COFRE'});
    r.bloquear();await assert.rejects(r.desbloquear(senha),{codigo:'COFRE'});
    await idb.gravar(db,meta.revisao,meta,registros);await r.desbloquear(senha);
    assert.equal(r.exportar().length,2);
  }finally{db.close();}
});
test('r14: envelope e backup rejeitam campos extras incompatíveis',async()=>{
  const s=await backup.exportar(sinteticos(1),senha),a=JSON.parse(s);
  await assert.rejects(backup.importar(JSON.stringify({...a,extra:1}),senha),{codigo:'FORMATO'});
  a.envelope.extra=1;
  await assert.rejects(backup.importar(JSON.stringify(a),senha),{codigo:'COFRE'});
  assert.equal((await backup.importar(s,senha)).length,1);
});
