'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {webcrypto}=require('node:crypto');
const {abrirLocal,migrarLocal}=require('../src/avaliados/acesso-local.cjs');
const {abrirSessao}=require('../src/avaliados/cofre.cjs');
const {criarCadastro}=require('../src/avaliados/cadastro.cjs');
const hoje=()=> '2026-12-15';
test('P0: cofre existente sem credencial local nunca recebe uma nova automaticamente',async()=>{
 let escritas=0;const disco={ler:async()=>({revisao:1}),lerCredencialLocal:async()=>null,credencialLocal:async()=>{escritas++;}};
 await assert.rejects(abrirLocal(disco,webcrypto,hoje),/CREDENCIAL_INDISPONIVEL/);assert.equal(escritas,0);
});
test('P0: migração com senha errada não reserva credencial nem altera o envelope',async()=>{
 const sessao=await abrirSessao(webcrypto,'senha-antiga-valida-123',hoje),original=await sessao.cifrar(criarCadastro(webcrypto,hoje).snapshot(),1);sessao.bloquear();
 let escritas=0;const disco={ler:async()=>original,credencialLocal:async()=>{escritas++;},rotacionar:async()=>{escritas++;}};
 await assert.rejects(migrarLocal(disco,webcrypto,hoje,'senha-incorreta-123'),/COFRE_NAO_AUTENTICADO/);assert.equal(escritas,0);
});
