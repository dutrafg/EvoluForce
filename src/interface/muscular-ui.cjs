// @ts-check
'use strict';

const { gerarIdentidade } = require('../armazenamento/identidade.cjs');
const { geradorTemporario } = require('../avaliados/acesso-local.cjs');
const { MAX_TESTES, MAX_TENTATIVAS, PROTOCOLOS, calcular } = require('../muscular/contrato.cjs');
const { montarSeletor } = require('./equipamento-seletor.cjs');
const {modeloMuscular}=require('../sessoes/modelo.cjs');

/** @typedef {import('../muscular/contrato.cjs').Teste} Teste */
/** @typedef {import('../muscular/contrato.cjs').Tipo} Tipo */
/** @typedef {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} Cadastro */

const LADOS = [['direito','Direito'],['esquerdo','Esquerdo']];
const MAOS = [...LADOS,['ambidestro','Ambidestro'],['nao-informado','Não informado']];

/** @param {HTMLElement} destino @param {string} nome @param {()=>void} acao */
function botao(destino,nome,acao) {
  const b = destino.ownerDocument.createElement('button');
  b.type = 'button';
  b.className = 'secundario';
  b.textContent = nome;
  b.addEventListener('click',acao);
  destino.append(b);
  return b;
}

/** @param {HTMLElement} destino @param {string} nome @param {string} valor @param {(valor:string)=>void} alterar
 * @param {string[][]} [opcoes] @param {boolean} [decimal]
 */
function campo(destino,nome,valor,alterar,opcoes,decimal=false) {
  const doc=destino.ownerDocument, label=doc.createElement('label');
  const controle=opcoes ? doc.createElement('select') : doc.createElement('input');
  if (controle instanceof HTMLSelectElement && opcoes) {
    controle.append(new Option('Selecione',''));
    for (const [id,texto] of opcoes) controle.append(new Option(texto,id));
  }
  if (controle instanceof HTMLInputElement) {
    controle.maxLength=250;
    if (decimal) controle.inputMode='decimal';
  }
  controle.setAttribute('aria-label',nome);
  controle.value=valor;
  controle.addEventListener('input',()=>alterar(controle.value));
  label.append(nome,controle);
  destino.append(label);
  return controle;
}

/** Renderiza testes e tentativas de uma sessão. Equipamentos fornecem proveniência para ensaio sintético.
 * @param {HTMLElement} destino @param {Tipo} tipo @param {Teste[]} testes
 * @param {Cadastro} cadastro @param {string} data @param {()=>void} alterou @param {()=>void} atualizar
 * @param {import('../sessoes/contrato.cjs').Sessao|null} modelo
 */
function montarMuscular(destino,tipo,testes,cadastro,data,alterou,atualizar,modelo=null) {
  const doc=destino.ownerDocument, preensao=tipo==='preensao';
  const aviso=doc.createElement('p');
  aviso.className='muted';
  aviso.textContent=preensao?'Preensão palmar com dinamômetro. Coleta real ainda não homologada.':'Força isométrica dos membros inferiores. Coleta real ainda não homologada: equipamento e ancoragem devem ser qualificados.';
  destino.append(aviso);
  const instrucao=doc.createElement('p');instrucao.className='muted';instrucao.textContent='Preencha o lado avaliado e os dados obrigatórios do teste. Deixe o outro lado vazio se não for medido.';destino.append(instrucao);
  const usados=new Set(testes.flatMap(t=>[t.id,...t.tentativas.map(p=>p.id)]));
  /** Gera identidade sem repetir IDs, inclusive formulários ainda vazios. */
  function novoId() {
    const id=gerarIdentidade(geradorTemporario(globalThis.crypto).randomUUID,usados);
    usados.add(id);
    return id;
  }
  function novaTentativa() {
    return {id:novoId(),valor:'',descanso:'',desconforto:'',interrupcao:''};
  }
  function mudouEstrutura() { alterou(); atualizar(); }
  /** Formulário de um lado, com IDs exclusivos e inclusão somente quando preenchido. @param {string} lado @returns {Teste} */
  function novoTeste(lado){
    return {id:novoId(),tipo,modo:'sintetico',campos:{protocolo:PROTOCOLOS[tipo],unidade:'N',lado,...modeloMuscular(modelo,tipo,lado,new Set(cadastro.equipamentos().filter(e=>!e.arquivado).map(e=>e.id)))},tentativas:[novaTentativa()]};
  }
  const pares=doc.createElement('div');pares.className='forca-lados';destino.append(pares);
  /** Apresenta os dois lados, sem criar registros para o lado não avaliado. @param {string} lado @param {string} titulo */
  function montarLado(lado,titulo){
    const coluna=doc.createElement('section');coluna.className='forca-lado';coluna.dataset.lado=lado;
    const h=doc.createElement('h3');h.textContent=titulo;coluna.append(h);pares.append(coluna);
    const existentes=testes.filter(t=>t.tipo===tipo&&t.campos.lado===lado);
    const podeCriar=['direito','esquerdo'].includes(lado);
    const exibidos=existentes.length||!podeCriar||testes.length>=MAX_TESTES?existentes:[novoTeste(lado)];
    exibidos.forEach((teste,i)=>montarTeste(coluna,teste,i));
    if(podeCriar){
      const adicionar=botao(coluna,'Adicionar teste · '+titulo,()=>{if(testes.length>=MAX_TESTES)return;testes.push(novoTeste(lado));mudouEstrutura();});
      adicionar.disabled=testes.length>=MAX_TESTES;
    }
  }
  /** Ativa a ficha apenas na primeira edição, mantendo as tentativas por lado.
   * @param {HTMLElement} coluna @param {Teste} teste @param {number} i */
  function montarTeste(coluna,teste,i){
    function registrar(){if(!testes.includes(teste)){if(testes.length>=MAX_TESTES){atualizar();return;}testes.push(teste);}alterou();}
    const grupo=doc.createElement('fieldset'), legenda=doc.createElement('legend');
    legenda.textContent='Teste '+(i+1);
    grupo.append(legenda);
    const grade=doc.createElement('div');
    grade.className='grid';
    const metadados=doc.createElement('details'),resumo=doc.createElement('summary');
    resumo.textContent='Dados obrigatórios do teste';metadados.append(resumo,grade);
    const c=teste.campos;
    const editar=(/** @type {string} */ chave)=>(/** @type {string} */ v)=>{c[chave]=v;registrar();};
    if (preensao) {
      campo(grade,'Mão dominante',c.dominante||'',editar('dominante'),MAOS);
      campo(grade,'Ajuste do dinamômetro',c.ajuste||'',editar('ajuste'));
      campo(grade,'Posição corporal',c.posicao||'',editar('posicao'));
    } else {
      campo(grade,'Movimento de membro inferior',c.movimento||'',editar('movimento'));
      campo(grade,'Grupo muscular',c.grupo||'',editar('grupo'));
      campo(grade,'Posição corporal',c.posicao||'',editar('posicao'));
    }
    if(!['direito','esquerdo'].includes(c.lado))campo(grade,preensao?'Mão testada':'Lateralidade',c.lado||'',v=>{editar('lado')(v);atualizar();},preensao?LADOS:[...LADOS,['bilateral','Bilateral']]);
    const equipamento=campo(grade,'Identificação do equipamento',c.equipamento||'',v=>{
      c.equipamento=v;
      registrar();
    });
    if (equipamento instanceof HTMLInputElement) equipamento.readOnly=!!c.equipamentoId;
    montarSeletor(grade,cadastro,preensao?'preensao':'suspensao',data,c.equipamentoId||'',(id,nome)=>{
      c.equipamentoId=id;
      if (equipamento instanceof HTMLInputElement) equipamento.readOnly=!!id;
      if (id) {
        c.equipamento=nome;
        equipamento.value=nome;
      }
      registrar();
    });
    campo(grupo,'Unidade da força',c.unidade||'',editar('unidade'),[['N','N'],['kgf','kgf']]);
    campo(grade,'Observações',c.observacoes||'',editar('observacoes'));
    teste.tentativas.forEach((t,j)=>{
      const bloco=doc.createElement('fieldset'), titulo=doc.createElement('legend');
      titulo.textContent='Tentativa '+(j+1);
      bloco.append(titulo);
      campo(bloco,'Força registrada',t.valor,v=>{t.valor=v;registrar();},undefined,true);
      const detalhes=doc.createElement('details'),resumoTentativa=doc.createElement('summary');
      resumoTentativa.textContent='Descanso, desconforto e interrupção';detalhes.append(resumoTentativa);
      for (const [chave,rotulo] of /** @type {const} */ ([
        ['descanso','Descanso anterior (s)'],['desconforto','Dor ou desconforto'],['interrupcao','Motivo de interrupção'],
      ])) campo(detalhes,rotulo,t[chave],v=>{t[chave]=v;registrar();},undefined,chave==='descanso');
      bloco.append(detalhes);
      botao(bloco,'Remover tentativa',()=>{if(testes.includes(teste)){teste.tentativas.splice(j,1);mudouEstrutura();}});
      grupo.append(bloco);
    });
    const mais=botao(grupo,'Adicionar tentativa',()=>{teste.tentativas.push(novaTentativa());registrar();atualizar();});
    mais.disabled=teste.tentativas.length>=MAX_TENTATIVAS;
    grupo.append(metadados);
    botao(grupo,'Limpar / remover teste',()=>{const pos=testes.indexOf(teste);if(pos>=0)testes.splice(pos,1);mudouEstrutura();});
    coluna.append(grupo);
  }
  montarLado('direito','Lado direito');montarLado('esquerdo','Lado esquerdo');
  for(const lado of new Set(testes.filter(t=>t.tipo===tipo&&!['direito','esquerdo'].includes(t.campos.lado)).map(t=>t.campos.lado)))montarLado(lado,'Registros anteriores · '+(lado||'lado não informado'));
}

/** Apresenta resultados sintéticos com unidades explícitas, reutilizado no histórico.
 * @param {HTMLElement} destino @param {Teste[]} testes @param {unknown} peso
 */
function mostrarMuscular(destino,testes,peso) {
  const doc=destino.ownerDocument;
  const fmt=(/** @type {number} */ n)=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
  testes.forEach(t=>{
    const item=doc.createElement('p'), resultado=calcular(t,peso);
    const nome=t.tipo==='isometria' ? t.campos.movimento||'Força isométrica' : 'Preensão palmar';
    const descricao=[nome,t.campos.lado,t.campos.equipamento].filter(Boolean).join(' · ');
    const dados=resultado ? [
      'Máxima '+fmt(resultado.maximo)+' N', 'Média '+fmt(resultado.media)+' N', 'Mínima '+fmt(resultado.minimo)+' N',
      resultado.amplitude===null?'':'Variação '+fmt(resultado.amplitude)+' N',
      resultado.relativa===null?'':'Força relativa '+fmt(resultado.relativa)+' N/kg',
    ].filter(Boolean).join(' · ') : 'Sem tentativa válida para cálculo';
    item.textContent=descricao+' · '+dados+' · Simulação';
    const detalhes=doc.createElement('details'), titulo=doc.createElement('summary');
    titulo.textContent='Tentativas · '+nome;
    detalhes.append(titulo);
    t.tentativas.forEach((tentativa,i)=>{
      const nota=doc.createElement('p');
      const partes=['Tentativa '+(i+1), tentativa.valor && tentativa.valor+' '+t.campos.unidade,
        tentativa.descanso && 'Descanso '+tentativa.descanso+' s', tentativa.desconforto && 'Desconforto · '+tentativa.desconforto,
        tentativa.interrupcao && 'Interrompida · '+tentativa.interrupcao];
      nota.textContent=partes.filter(Boolean).join(' · ');
      detalhes.append(nota);
    });
    destino.append(item,detalhes);
  });

}

module.exports={montarMuscular,mostrarMuscular};
