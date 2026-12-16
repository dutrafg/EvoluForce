// @ts-check
'use strict';
const { criarCadastro } = require('./cadastro.cjs');
const { abrirSessao } = require('./cofre.cjs');
const { unirCadastros } = require('./estado.cjs');
const { normalizarEnvelope, POLITICA, usoCofre } = require('../seguranca/envelope.cjs');
const {classificarRevisao,precisaDescartarHistorico}=require('./politica-retencao.cjs');
/** @typedef {import('../seguranca/envelope.cjs').Envelope} Envelope */
/** @typedef {{ler:()=>Promise<Envelope|null>,anterior:()=>Promise<Envelope|null>,historico?:()=>Promise<Envelope[]>,gravar:(novo:Envelope,esperado:Envelope|null,credencialInicial?:string,descartarHistorico?:boolean)=>Promise<number>,rotacionar:(novo:Envelope,esperado:Envelope,credencialLocal?:string)=>Promise<number>,descartarAnterior:(esperado:Envelope)=>Promise<void>}} Persistencia */
/** Autentica a cópia anterior sem depender da abertura do envelope atual.
 * Não grava nem restaura sobre um cofre possivelmente corrompido.
 * @param {Pick<Persistencia,'anterior'>} disco @param {Crypto} crypto @param {string} senha @param {()=>string} hoje @param {string} [senhaArquivo]
 */
async function resgatarAnterior(disco, crypto, senha, hoje, senhaArquivo) {
  const e = await disco.anterior();
  if (!e) throw new Error('BACKUP_INEXISTENTE');
  const sessao = await abrirSessao(crypto, senha, hoje, e);
  try {
    const estado=await sessao.abrir(e);
    if(senhaArquivo!==undefined){
      const externa=await abrirSessao(crypto,senhaArquivo,hoje);
      try { const envelope=await externa.cifrar(estado,1); return JSON.stringify({app:'EvoluForce',tipo:'cadastro-ensaio',formato:1,envelope}); }
      finally { externa.bloquear(); }
    }
    return JSON.stringify({app:'EvoluForce',tipo:'cadastro-ensaio',formato:1,envelope:e});
  } finally { sessao.bloquear(); }
}
/** Serviço único: alterações são publicadas somente após confirmação do CAS. @param {Persistencia} disco @param {Crypto} crypto @param {string} senha @param {()=>string} hoje @param {boolean} criar @param {string} [credencialInicial] */
async function abrirServico(disco,crypto,senha,hoje,criar,credencialInicial) {
  if(credencialInicial!==undefined&&(!criar||credencialInicial!==senha))throw Error('CREDENCIAL_INVALIDA');
  let envelope = await disco.ler();
  if (criar === !!envelope) throw new Error(criar ? 'COFRE_EXISTENTE' : 'COFRE_INEXISTENTE');
  const chave = await abrirSessao(crypto,senha,hoje,envelope ?? undefined);
  try {
    if (!envelope) { const vazio = criarCadastro(crypto,hoje).snapshot(); envelope = await chave.cifrar(vazio,1); await disco.gravar(envelope,null,credencialInicial); }
    let cadastro = criarCadastro(crypto,hoje,await chave.abrir(envelope));
    let atual = envelope, ocupado = false, bloqueado = false;
    /** Encerra a sessão e elimina acesso ao estado anterior. */
    function bloquearSessao() { bloqueado = true; chave.bloquear(); cadastro = criarCadastro(crypto, hoje); }
    /** @template T @param {()=>Promise<T>} fn @param {boolean} [encerrar] */
    async function executar(fn, encerrar = false) {
      if (bloqueado || ocupado) throw new Error('COFRE_INDISPONIVEL');
      ocupado = true;
      try {
        const r = await fn();
        if (bloqueado) throw new Error('COFRE_BLOQUEADO');
        if (encerrar) bloquearSessao();
        return r;
      } finally { ocupado = false; }
    }
    /** @param {import('./estado.cjs').EstadoCadastro} estado */
    async function salvar(estado) { const novo = await chave.cifrar(estado,atual.revisao+1); if (bloqueado) throw new Error('COFRE_BLOQUEADO'); // Uma exclusão definitiva não pode reaparecer nas cópias locais de recuperação.
      const apagarHistorico = estado.fundacao.excluidos.length > cadastro.resumo().excluidos && precisaDescartarHistorico(estado.fundacao.excluidos,id=>cadastro.consultar(id)!==null);
      await disco.gravar(novo,atual,undefined,apagarHistorico); if (bloqueado) throw new Error('COFRE_BLOQUEADO'); atual = novo; cadastro = criarCadastro(crypto,hoje,estado); }
    /** Detecta rollback ou troca de chave durante a sessão aberta, inclusive antes de exportar.
     * Não é proteção contra rollback de todo o banco entre reinícios. @param {Envelope|null} novo */
    function conferirAtual(novo) {
      const estado=classificarRevisao(atual,novo);
      if(estado==='COFRE_CHAVE_ALTERADA')bloquearSessao();
      if(!novo||estado!=='OK')throw new Error(estado);
      return novo;
    }
    return Object.freeze({
      bloquear: bloquearSessao,
      /** Edita cópia local; erro de disco nunca altera a lista confirmada. @param {(c:ReturnType<typeof criarCadastro>)=>unknown} fn */
      alterar(fn) { return executar(async()=>{ const c = criarCadastro(crypto,hoje,cadastro.snapshot()); const r = fn(c); await salvar(c.snapshot()); return r; }); },
      /** @param {string} busca @param {boolean} arquivados */
      listar(busca='',arquivados=false) { if (bloqueado) return []; return cadastro.listar(busca,arquivados); },
      /** Consulta exclusiva por UUID, sem expor a cópia interna. @param {string} id */
      consultar(id) { return bloqueado ? null : cadastro.consultar(id); },
      /** @param {string} id */
      listarAvaliacoes(id) { return bloqueado ? [] : cadastro.listarAvaliacoes(id); },
      /** @param {string} id */
      listarSessoes(id) { return bloqueado ? [] : cadastro.listarSessoes(id); },
      /** @param {boolean} [historico] */
      listarEquipamentos(historico=false){return bloqueado?[]:cadastro.listarEquipamentos(historico);},
      preferenciasRelatorio(){return bloqueado?null:cadastro.preferenciasRelatorio();},
      resumo() { return cadastro.resumo(); },
      capacidade(){return bloqueado?null:usoCofre(atual);},
      atualizar() { return executar(async()=>{ const novo = conferirAtual(await disco.ler()); const estado = await chave.abrir(novo); if (bloqueado) throw new Error('COFRE_BLOQUEADO'); atual = novo; cadastro = criarCadastro(crypto,hoje,estado); }); },
      /** Troca a senha com sal e chave novos. O cofre é bloqueado após o commit.
       * As cópias externas anteriores continuam exigindo suas senhas originais.
       * @param {string} senhaAtual @param {string} senhaNova @param {boolean} [migracaoLocal]
       */
      trocarSenha(senhaAtual, senhaNova, migracaoLocal = false) {
        return executar(async () => {
          if (senhaAtual === senhaNova) throw new Error('SENHA_NOVA_IGUAL');
          const verificacao = await abrirSessao(crypto, senhaAtual, hoje, atual);
          try { await verificacao.abrir(atual); }
          finally { verificacao.bloquear(); }
          if (bloqueado) throw new Error('COFRE_BLOQUEADO');
          const novaChave = await abrirSessao(crypto, senhaNova, hoje);
          try {
            if (bloqueado) throw new Error('COFRE_BLOQUEADO');
            const novo = await novaChave.cifrar(cadastro.snapshot(), atual.revisao + 1);
            if (bloqueado) throw new Error('COFRE_BLOQUEADO');
            await disco.rotacionar(novo, atual, migracaoLocal ? senhaNova : undefined);
            // Não deixa a sessão antiga acessar o novo envelope, mesmo após a troca.
            atual = novo;
          } finally { novaChave.bloquear(); }
        }, true);
      },
      /** Limpeza explícita da única cópia anterior local; não apaga arquivos externos. */
      descartarAnterior() { return executar(async () => { await disco.descartarAnterior(atual); }); },
      exportar(anterior=false) { return executar(async()=>{ const e = anterior ? await disco.anterior() : await disco.ler(); if (!e) throw new Error('BACKUP_INEXISTENTE'); if (!anterior) conferirAtual(e); await chave.abrir(e); return JSON.stringify({app:'EvoluForce',tipo:'cadastro-ensaio',formato:1,envelope:e}); }); },
      historicoLocal(){return executar(async()=> (await disco.historico?.()||[]).map(e=>e.revisao));},
      /** Exporta uma cópia portátil com senha escolhida apenas para o arquivo, nunca a credencial local.
       * @param {string} senhaBackup @param {boolean} [anterior] @param {number} [indice]
       */
      exportarPortatil(senhaBackup, anterior = false, indice = 0) { return executar(async () => {
        const e = anterior ? (indice===0?await disco.anterior():(await disco.historico?.())?.[indice]) : await disco.ler();
        if (!e) throw new Error('BACKUP_INEXISTENTE');
        if (!anterior) conferirAtual(e);
        const estado = await chave.abrir(e);
        const externa = await abrirSessao(crypto, senhaBackup, hoje);
        try { const envelope = await externa.cifrar(estado, 1); return JSON.stringify({app:'EvoluForce',tipo:'cadastro-ensaio',formato:1,envelope}); }
        finally { externa.bloquear(); }
      }); },
      /** Autentica arquivo com sua própria senha, valida vínculos e só então aplica o CAS. @param {string} texto @param {string} senhaBackup */
      importar(texto,senhaBackup) { return executar(async()=>{
        if (texto.length > Math.ceil((POLITICA.limiteBytes+16)*4/3)+2048) throw new Error('LIMITE_BACKUP');
        const a = JSON.parse(texto); const e = normalizarEnvelope(a?.envelope);
        if (!e || a.app !== 'EvoluForce' || a.tipo !== 'cadastro-ensaio' || a.formato !== 1 || Object.keys(a).length !== 4) throw new Error('BACKUP_INVALIDO');
        const outra = await abrirSessao(crypto,senhaBackup,hoje,e);
        try { const estado = await outra.abrir(e); await salvar(unirCadastros(cadastro.snapshot(),estado,hoje())); }
        finally { outra.bloquear(); }
      }); },
    });
  } catch(e) { chave.bloquear(); throw e; }
}
module.exports = { abrirServico, resgatarAnterior };
