// @ts-check
'use strict';
const { clonar } = require('../nucleo/clonar.cjs');
const { aplicarLote, validarEstado } = require('../armazenamento/repositorio.cjs');
const {validarContexto}=require('../contexto.cjs');
const { validarCadastro } = require('./estado.cjs');
const { normalizar, validarAvaliacoes, idadeCompativel, idsSuperados, normalizarMotivo, copiarAvaliacao } = require('../fisica/contrato.cjs');
const { gerarIdentidade } = require('../armazenamento/identidade.cjs');
const { normalizarEquipamento, validarEquipamentos, atuais, validarVinculos } = require('../equipamentos/contrato.cjs');
const { validarCampos, validarSessoes, entradasFisicas } = require('../sessoes/contrato.cjs');
const {validar:validarFuncionais}=require('../funcional/contrato.cjs');
const {fase}=require('../nucleo/versao.cjs');
const { validarTestes } = require('../muscular/contrato.cjs');
const { idadeCivil } = require('../fisica/contrato.cjs');
const { normalizarPerfil } = require('./contrato.cjs');
/** @typedef {import('./contrato.cjs').Perfil} Perfil */
/** @typedef {{id:string,revisao:number,arquivado:boolean,perfil:Perfil}} Avaliado */

/** Cria cadastro de ensaio isolado em memória. A reserva e o perfil são publicados juntos.
 * O núcleo não grava em disco: a camada de serviço confirma a transação cifrada.
 * @param {Pick<Crypto,'randomUUID'>} crypto @param {()=>string} hoje @param {unknown} [anterior]
 */
function criarCadastro(crypto, hoje, anterior) {
  const origem = anterior === undefined ? null : validarCadastro(anterior, hoje());
  let estado = origem ? origem.fundacao : validarEstado({ formato:1, banco:1, aplicativo:'EvoluForce', linhagem:crypto.randomUUID(), revisao:0, registros:[], reservas:{}, excluidos:[], configuracoes:{tema:'sistema'} });
  /** @type {Map<string,Avaliado>} */
  let perfis = new Map(origem ? origem.perfis.map(p => [p.id, p]) : []);

  /** @type {import('../fisica/contrato.cjs').Avaliacao[]} */
  let avaliacoes = origem ? origem.avaliacoes : [];
  let equipamentos = origem ? origem.equipamentos : [];
  let sessoes = origem?.sessoes || [];
  /** Reserva global de IDs, incluindo edições de equipamentos e avaliações. */
  function reservados(){
    return new Set([...Object.keys(estado.reservas), ...avaliacoes.map(a=>a.id), ...equipamentos.map(e=>e.id),
      ...sessoes.flatMap(s => [s.id,...(s.contexto?[s.contexto.mapaId,s.contexto.posturaId,...s.contexto.questionarios.map(q=>q.id)].filter(Boolean):[]),...[...(s.musculares || []),...(s.funcionais || [])].flatMap(t => [t.id,...t.tentativas.map(p=>p.id)])])]);
  }

  /** @param {import('../sessoes/contrato.cjs').Sessao} sessao */
  function copiarSessao(sessao) {
    return {...sessao, ...(sessao.auditoria ? {auditoria:{...sessao.auditoria}} : {}), ...(sessao.contexto?{contexto:clonar(sessao.contexto)}:{}), campos:{...sessao.campos}, avaliacoes:[...sessao.avaliacoes],
      ...(sessao.musculares ? {musculares:validarTestes(sessao.musculares,false)} : {}),
      ...(sessao.funcionais ? {funcionais:validarFuncionais(sessao.funcionais,false)} : {})};
  }

  /** Exige o ID e a revisão exibidos ao operador; nomes nunca identificam registros. @param {string} id @param {number} revisao */
  function exigir(id, revisao) {
    const atual = perfis.get(id);
    if (!atual || atual.revisao !== revisao) throw new Error('CONFLITO_REVISAO');
    return atual;
  }

  /** Retorna cópia defensiva, impedindo alteração por referência. @param {Avaliado} registro */
  function copiar(registro) { return { ...registro, perfil:{ ...registro.perfil } }; }

  /** Valida antes de publicar alteração no registro e no índice da fundação. @param {Avaliado} atual @param {Perfil} perfil @param {boolean} arquivado */
  function atualizar(atual, perfil, arquivado) {
    if (perfil.nascimento && (avaliacoes.some(a => a.avaliadoId === atual.id && a.data < perfil.nascimento)||sessoes.some(s=>s.avaliadoId===atual.id&&s.estado==='concluida'&&s.data<perfil.nascimento))) throw new Error('DATA_AVALIACAO_INVALIDA');
    if (perfil.nascimento !== atual.perfil.nascimento) {
      const superados = idsSuperados(avaliacoes);
      if (avaliacoes.some(a => a.avaliadoId === atual.id && !superados.has(a.id) && a.auditoria?.acao !== 'anulacao' && !idadeCompativel(a,perfil.nascimento))) throw new Error('IDADE_AVALIACAO_DIVERGENTE');
    }
    const registro = { id:atual.id, revisao:atual.revisao+1, arquivado, perfil };
    const proximo = aplicarLote(estado, crypto, { editar:[{idEsperado:atual.id, registro:{id:atual.id, esquema:2, revisao:registro.revisao, tipo:'avaliado'}}] });
    const novos = new Map(perfis);
    novos.set(atual.id, registro);
    estado = proximo;
    perfis = novos;
    return copiar(registro);
  }
  return Object.freeze({
    /** Inclui sempre novo UUID, mesmo para nomes iguais. @param {unknown} entrada */
    incluir(entrada) {
      const perfil = normalizarPerfil(entrada, hoje());
      if (!perfil) throw new Error('PERFIL_INVALIDO');
      let id = '';
      const proximo = aplicarLote(estado, crypto, { incluir:[novo => { id = novo; return {id:novo, esquema:2, revisao:1, tipo:'avaliado'}; }] });
      const registro = {id, revisao:1, arquivado:false, perfil};
      const novos = new Map(perfis);
      if (reservados().has(id)) throw new Error('COLISAO_ID');
      novos.set(id, registro);
      estado = proximo;
      perfis = novos;
      return copiar(registro);
    },
    /** Inclui um lote validado em uma única publicação; nenhuma linha parcial é gravada.
     * @param {unknown[]} entradas */
    incluirLote(entradas) {
      if(!Array.isArray(entradas)||!entradas.length||entradas.length>500)throw Error('CSV_LIMITE');
      const validados=entradas.map(e=>normalizarPerfil(e,hoje()));
      if(validados.some(p=>!p))throw Error('PERFIL_INVALIDO');
      const ocupados=reservados(), novos=new Map(perfis);
      /** @type {Avaliado[]} */ const incluidos=[];
      const proximo=aplicarLote(estado,crypto,{incluir:validados.map(p=>id=>{
        if(ocupados.has(id)||!p)throw Error('COLISAO_ID');ocupados.add(id);
        const registro={id,revisao:1,arquivado:false,perfil:p};novos.set(id,registro);incluidos.push(registro);
        return {id,esquema:2,revisao:1,tipo:'avaliado'};
      })});
      estado=proximo;perfis=novos;return incluidos.map(copiar);
    },
    /** Edita apenas o perfil da identidade existente. @param {string} id @param {number} revisao @param {unknown} entrada */
    editar(id, revisao, entrada) {
      const atual = exigir(id, revisao), perfil = normalizarPerfil(entrada, hoje());
      if (!perfil) throw new Error('PERFIL_INVALIDO');
      if (atual.arquivado) throw new Error('CADASTRO_ARQUIVADO');
      return atualizar(atual, perfil, false);
    },
    /** Arquivar preserva ID e histórico. @param {string} id @param {number} revisao @param {boolean} arquivado */
    arquivar(id, revisao, arquivado) {
      const atual = exigir(id, revisao);
      if (typeof arquivado !== 'boolean') throw new Error('ESTADO_INVALIDO');
      return atual.arquivado === arquivado ? copiar(atual) : atualizar(atual, atual.perfil, arquivado);
    },
    /** Exclui apenas arquivados; a reserva permanece no estado, inclusive no snapshot cifrado. @param {string} id @param {number} revisao */
    excluir(id, revisao) {
      const atual = exigir(id, revisao);
      if (!atual.arquivado) throw new Error('ARQUIVAR_ANTES');
      if (avaliacoes.some(a => a.avaliadoId === id) || sessoes.some(s => s.avaliadoId === id && s.estado !== 'cancelada')) throw new Error('AVALIACOES_EXISTENTES');
      const proximo = aplicarLote(estado, crypto, { excluir:[{id,revisao}] });
      const novos = new Map(perfis);
      novos.delete(id);
      estado = proximo;
      perfis = novos;
    },
    /** Lista perfis pela pesquisa textual, sem usar nome como chave. @param {string} busca @param {boolean} arquivados */
    listar(busca = '', arquivados = false) {
      const normal = (/** @type {string} */ s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
      const termo = normal(busca.trim());
      return [...perfis.values()].filter(r => r.arquivado === arquivados && (normal(r.perfil.nome).includes(termo) || r.id.includes(termo))).sort((a,b)=>a.perfil.nome.localeCompare(b.perfil.nome,'pt-BR') || a.id.localeCompare(b.id)).map(copiar);
    },
    /** Consulta por UUID. @param {string} id */
    consultar(id) { const r = perfis.get(id); return r ? copiar(r) : null; },
    /** Inclui uma avaliação imutável vinculada ao UUID e revisão do avaliado ativo. @param {string} id @param {number} revisao @param {unknown} entrada */
    registrarAvaliacao(id, revisao, entrada) {
      const aluno = exigir(id,revisao), e = normalizar(entrada,hoje());
      if (aluno.arquivado || !e || !idadeCompativel(e,aluno.perfil.nascimento)) throw new Error('AVALIACAO_INVALIDA');
      validarVinculos(e,equipamentos,true);
      const novoId = gerarIdentidade(() => crypto.randomUUID(), reservados());
      const registro = {...e,id:novoId,avaliadoId:id};
      avaliacoes = validarAvaliacoes([...avaliacoes,registro],new Set(perfis.keys()),hoje());
      return copiarAvaliacao(registro);
    },
    /** Acrescenta uma correção ou anulação à cadeia, nunca sobrescreve o registro anterior.
     * @param {string} id @param {number} revisao @param {string} alvoId @param {'correcao'|'anulacao'} acao @param {unknown} motivo @param {unknown} [entrada]
     */
    revisarAvaliacao(id,revisao,alvoId,acao,motivo,entrada) {
      const aluno = exigir(id,revisao), alvo = avaliacoes.find(a => a.id === alvoId), justificativa = normalizarMotivo(motivo);
      if (aluno.arquivado || !alvo || alvo.avaliadoId !== id || alvo.auditoria?.acao === 'anulacao' || idsSuperados(avaliacoes).has(alvoId) || !justificativa || (acao !== 'correcao' && acao !== 'anulacao')) throw new Error('AUDITORIA_INVALIDA');
      const {id: _id, avaliadoId: _aluno, auditoria: _audit, ...original} = alvo;
      const e = acao === 'anulacao' ? original : normalizar(entrada,hoje());
      if (!e || e.metodo !== alvo.metodo || (acao === 'correcao' && !idadeCompativel(e,aluno.perfil.nascimento))) throw new Error('AVALIACAO_INVALIDA');
      if(acao==='correcao')validarVinculos(e,equipamentos,e.equipamento!==alvo.equipamento||e.data!==alvo.data);
      const novoId = gerarIdentidade(() => crypto.randomUUID(), reservados());
      const registro = {...e,id:novoId,avaliadoId:id,auditoria:{acao,anteriorId:alvoId,motivo:justificativa,dataRegistro:hoje()}};
      avaliacoes = validarAvaliacoes([...avaliacoes,registro],new Set(perfis.keys()),hoje());
      return copiarAvaliacao(registro);
    },
    /** Consulta histórica por UUID, sem unir homônimos. @param {string} id */
    listarAvaliacoes(id) { return avaliacoes.filter(a => a.avaliadoId === id).map(copiarAvaliacao); },
    /** Registra uma edição imutável; uma revisão antiga nunca é sobrescrita.
     * @param {unknown} entrada @param {string|null} [anteriorId] */
    salvarEquipamento(entrada,anteriorId=null){
      const e=normalizarEquipamento(entrada,hoje());if(!e)throw Error('EQUIPAMENTO_INVALIDO');
      const id=gerarIdentidade(()=>crypto.randomUUID(),reservados());
      const registro={...e,id,anteriorId,registradoEm:hoje()};
      equipamentos=validarEquipamentos([...equipamentos,registro],hoje());return {...registro};
    },
    /** Consulta todas as edições, ou somente as últimas. @param {boolean} [historico] */
    listarEquipamentos(historico=false){return historico?equipamentos.map(e=>({...e})):atuais(equipamentos);},
    /** Consulta sessões do UUID informado sem expor referências mutáveis. @param {string} id */
    listarSessoes(id) {
      return sessoes.filter(s => s.avaliadoId === id && s.estado !== 'cancelada')
        .map(copiarSessao);
    },
    /** Grava um rascunho ou conclui a coleta em lote, junto com os registros físicos.
     * @param {string} id @param {number} revisao @param {string} data
     * @param {unknown} valores
     * @param {'rascunho'|'concluida'|'cancelada'|'anulada'} destino
     * @param {{id:string,revisao:number}|null} [referencia] @param {unknown} [testes] @param {unknown} [coletasFuncionais]
     * @param {import('../sessoes/contrato.cjs').AuditoriaSessao|null} [auditoria] @param {import('../contexto.cjs').Contexto} [contexto]
     */
    salvarSessao(id, revisao, data, valores, destino, referencia = null, testes = [], coletasFuncionais = [], auditoria = null, contexto = undefined) {
      const aluno = exigir(id, revisao);
      if (aluno.arquivado) throw new Error('CADASTRO_ARQUIVADO');
      const anterior = referencia ? sessoes.find(s => s.id === referencia.id) : null;
      if (referencia && (!anterior || anterior.avaliadoId !== id || anterior.revisao !== referencia.revisao
        || anterior.estado !== 'rascunho')) throw new Error('CONFLITO_SESSAO');
      if (!anterior && destino === 'cancelada') throw new Error('SESSAO_INVALIDA');
      const agora = hoje();
      const motivo = auditoria && normalizarMotivo(auditoria.motivo);
      const alvo = auditoria && sessoes.find(s=>s.id===auditoria.anteriorId);
      if (auditoria && (!alvo || !motivo || alvo.avaliadoId!==id || alvo.estado!=='concluida'
        || referencia || sessoes.some(s=>s.auditoria?.anteriorId===alvo.id)
        || (destino!=='concluida'&&destino!=='anulada'))) throw Error('CONFLITO_SESSAO');
      if(destino==='anulada'&&!alvo)throw Error('AUDITORIA_SESSAO_INVALIDA');
      const descartar = destino==='cancelada'||destino==='anulada';
      const campos = descartar ? {} : validarCampos(valores);
      if (aluno.perfil.nascimento && data < aluno.perfil.nascimento) throw new Error('DATA_AVALIACAO_INVALIDA');
      if (!descartar && aluno.perfil.nascimento) campos.idade = String(idadeCivil(aluno.perfil.nascimento, data) ?? '');
      const musculares = descartar ? [] : validarTestes(testes,destino === 'concluida');
      const funcionais=descartar?[]:validarFuncionais(coletasFuncionais,destino==='concluida');
      // Congela a categoria e idade da sessão, sem reclassificar históricos pela ficha atual.
      if(!descartar && funcionais.some(t=>t.protocolo.startsWith('sft-'))){campos.sexoSft=aluno.perfil.sexoSft||'';campos.sftNorma='pdf-v1';if(!aluno.perfil.nascimento)campos.idade='';}

      const ids = reservados();
      const contextoValidado=descartar||contexto===undefined?undefined:validarContexto(contexto,new Set());
      const etapas = require('../sessoes/etapas.cjs');
      if (!descartar && campos.etapas?.length===12 && !etapas.compativel(campos.etapas,etapas.preenchidas(campos,musculares,funcionais,contextoValidado))) throw Error('ETAPAS_COM_DADOS');
      for (const teste of [...musculares,...funcionais]) {
        ids.add(teste.id);
        for (const tentativa of teste.tentativas) ids.add(tentativa.id);
      }
      const sessaoId = anterior?.id || gerarIdentidade(() => crypto.randomUUID(), ids);
      ids.add(sessaoId);
      const novos = destino === 'concluida' ? entradasFisicas(data, campos, equipamentos).map(entrada => {
        const normalizada = normalizar(entrada, agora);
        if (!normalizada || !idadeCompativel(normalizada, aluno.perfil.nascimento)) throw new Error('AVALIACAO_INVALIDA');
        validarVinculos(normalizada, equipamentos, true);
        const registroId = gerarIdentidade(() => crypto.randomUUID(), ids);
        ids.add(registroId);
        return {...normalizada, id:registroId, avaliadoId:id};
      }) : [];
      // Cada registro físico vigente da sessão anterior recebe uma anulação na mesma transação.
      const anulacoes = [];
      if (alvo && motivo) {
        const porId=new Map(avaliacoes.map(a=>[a.id,a]));
        const sucessores=new Map(avaliacoes.filter(a=>a.auditoria).map(a=>[a.auditoria?.anteriorId,a]));
        for (const raiz of alvo.avaliacoes) {
          let vigente=porId.get(raiz);
          while(vigente&&sucessores.has(vigente.id))vigente=sucessores.get(vigente.id);
          if(!vigente||vigente.auditoria?.acao==='anulacao')continue;
          const idNovo=gerarIdentidade(()=>crypto.randomUUID(),ids);
          ids.add(idNovo);
          anulacoes.push({...vigente,id:idNovo,auditoria:{acao:/** @type {const} */('anulacao'),
            anteriorId:vigente.id,motivo,dataRegistro:agora}});
        }
      }
      const registro = {id:sessaoId, avaliadoId:id, revisao:(anterior?.revisao || 0)+1,
        criadaEm:anterior?.criadaEm || agora, alteradaEm:agora, data, estado:destino,
        campos, ...(contextoValidado?{contexto:contextoValidado}:{}), ...(alvo&&motivo?{auditoria:{anteriorId:alvo.id,motivo}}:{}), avaliacoes:novos.map(r => r.id), ...(musculares.length ? {musculares} : {}), ...(funcionais.length?{funcionais}:{}),
        ...(destino==='concluida'&&Number(fase.slice(1))>=12?{motorCientifico:/** @type {const} */('v1')}: {})};
      const proximasAvaliacoes = validarAvaliacoes([...avaliacoes, ...anulacoes, ...novos], new Set(perfis.keys()), agora);
      // Identidades removidas de um rascunho permanecem reservadas, inclusive após backup.
      const internas = (/** @type {import('../sessoes/contrato.cjs').Sessao} */ s) => [
        ...(s.contexto?[s.contexto.mapaId,s.contexto.posturaId,...s.contexto.questionarios.map(q=>q.id)].filter(Boolean):[]),
        ...[...(s.musculares||[]),...(s.funcionais||[])].flatMap(t=>[t.id,...t.tentativas.map(p=>p.id)])];
      const mantidas=new Set(internas(registro));
      const removidas=anterior?internas(anterior).filter(id=>!mantidas.has(id)):[];
      const reservas={...estado.reservas},excluidos=[...estado.excluidos];
      const origens=new Set(Object.values(reservas));
      for(const removida of removidas){
        const origem=gerarIdentidade(()=>crypto.randomUUID(),origens);origens.add(origem);
        reservas[removida]=origem;excluidos.push(removida);
      }
      const proximoEstado=removidas.length?validarEstado({...estado,revisao:estado.revisao+1,reservas,excluidos}):estado;
      const idsBase = new Set([...Object.keys(proximoEstado.reservas), ...equipamentos.map(r => r.id), ...proximasAvaliacoes.map(r => r.id)]);
      const proximasSessoes = validarSessoes([...sessoes.filter(s => s.id !== sessaoId), registro], new Set(perfis.keys()), idsBase, proximasAvaliacoes, agora, equipamentos);
      estado=proximoEstado;
      avaliacoes = proximasAvaliacoes;
      sessoes = proximasSessoes;
      return copiarSessao(registro);
    },
    /** Preferências profissionais pertencem ao mesmo backup cifrado. */
    preferenciasRelatorio(){return clonar(estado.configuracoes.relatorio||require('../relatorios/preferencias.cjs').padrao());},
    /** @param {unknown} entrada */
    salvarPreferenciasRelatorio(entrada){
      const relatorio=require('../relatorios/preferencias.cjs').validar(entrada);
      estado=require('../armazenamento/repositorio.cjs').validarEstado({...estado,revisao:estado.revisao+1,configuracoes:{...estado.configuracoes,relatorio}});
      return clonar(relatorio);
    },
    /** Captura um estado coerente para cifragem, sem persistir dados em texto aberto. */
    snapshot() { return validarCadastro({...(sessoes.length ? {formato:4,sessoes} : {formato:3}), fundacao: estado, perfis: [...perfis.values()], avaliacoes, equipamentos}, hoje()); },
    /** Evidência sem dados de perfil. */
    resumo() { return { ativos:[...perfis.values()].filter(r=>!r.arquivado).length, arquivados:[...perfis.values()].filter(r=>r.arquivado).length, reservados:Object.keys(estado.reservas).length, excluidos:estado.excluidos.length }; },
  });
}
module.exports = { criarCadastro };
