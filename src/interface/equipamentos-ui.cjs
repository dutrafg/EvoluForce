// @ts-check
'use strict';
const { confirmarAcao } = require('./dialogos.cjs');
const {exigirElemento}=require('./dom.cjs');
const {TIPOS,UNIDADES,normalizarEquipamento,situacao}=require('../equipamentos/contrato.cjs');
const {PROTOCOLOS}=require('../equipamentos/protocolos.cjs');
const {hojeCivil}=require('../avaliados/contrato.cjs');
/** @typedef {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} Cadastro */
/** @typedef {import('../equipamentos/contrato.cjs').Equipamento} Equipamento */
/** Gerencia equipamentos na sessão do cadastro, sem acesso direto ao banco. @param {Document} doc @param {Cadastro} cadastro */
function iniciarEquipamentos(doc,cadastro){
  const el=(/** @type {string} */ id)=>exigirElemento(doc,'eq-'+id,HTMLElement), inp=(/** @type {string} */ id)=>exigirElemento(doc,'eq-'+id,HTMLInputElement), sel=(/** @type {string} */ id)=>exigirElemento(doc,'eq-'+id,HTMLSelectElement);
  const form=exigirElemento(doc,'eq-form',HTMLFormElement),tipo=sel('tipo'),unidade=sel('unidade'),status=el('status'),lista=el('lista'),busca=inp('busca');
  const hoje=()=>hojeCivil(new Date());const campos=['nome','modelo','serie','capacidade','resolucao','verificacao','validade','evidencia','manual','ancoragem'];
  /** @type {Equipamento|null} */ let alvo=null;let historico=false,ocupado=false,geracao=0;
  /** @param {HTMLSelectElement} s @param {string} v @param {string} n */
  function opcao(s,v,n){const o=doc.createElement('option');o.value=v;o.textContent=n;s.append(o);}
  for(const [k,v] of Object.entries(TIPOS))opcao(tipo,k,v);
  function unidades(){unidade.replaceChildren();for(const u of UNIDADES[/** @type {keyof typeof UNIDADES} */(tipo.value)]||[])opcao(unidade,u,u);}
  tipo.addEventListener('change',unidades);unidades();
  for(const p of PROTOCOLOS){const a=doc.createElement('article');a.className='eq-item';const h=doc.createElement('h3');h.textContent=p.nome;const meta=doc.createElement('p');meta.className='muted';meta.textContent=`${p.id} · ${p.estado} · ${p.tipos} · ${p.unidades}`;const d=doc.createElement('p');d.textContent=p.descricao;a.append(h,meta,d);el('protocolos').append(a);}
  function limpar(){alvo=null;form.reset();tipo.disabled=false;unidades();form.hidden=true;}
  /** @param {Equipamento|null} r */
  function abrir(r){if(ocupado)return;limpar();alvo=r;el('titulo').textContent=r?'Nova edição de '+r.nome:'Novo equipamento';if(r){tipo.value=r.tipo;tipo.disabled=true;unidades();unidade.value=r.unidade;sel('pico').value=r.pico;for(const k of campos){const v=r[/** @type {keyof Equipamento} */(k)];inp(k).value=v===null?'':String(v);}}form.hidden=false;inp('nome').focus();}
  /** @param {unknown} entrada @param {string|null} anterior */
  async function salvar(entrada,anterior){if(ocupado)return;const ciclo=geracao;ocupado=true;try{await cadastro.salvarEquipamento(entrada,anterior);if(cadastro.aberta()){limpar();renderizar();status.textContent='Edição registrada. Histórico preservado.';}}catch{if(ciclo===geracao)status.textContent='Não foi possível salvar. Confira os campos ou atualize a sessão.';}finally{ocupado=false;}}
  /** @param {Equipamento} r @param {boolean} arq */
  async function arquivar(r,arq){const {id,anteriorId,registradoEm,...dados}=r;if(await confirmarAcao(doc,arq?'Arquivar equipamento? As avaliações anteriores serão preservadas.':'Reativar equipamento com os dados documentais anteriores?'))void salvar({...dados,arquivado:arq},id);}
  function renderizar(){lista.replaceChildren();const ativos=new Set(cadastro.equipamentos().map(r=>r.id));const termo=busca.value.trim().toLocaleLowerCase('pt-BR');const registros=cadastro.equipamentos(historico).filter(r=>[r.nome,TIPOS[r.tipo],r.modelo].join(' ').toLocaleLowerCase('pt-BR').includes(termo));for(const r of registros){const a=doc.createElement('article');a.className='eq-item';const h=doc.createElement('h3');h.textContent=r.nome;const p=doc.createElement('p');p.textContent=`${TIPOS[r.tipo]} · ${r.modelo||'Modelo não informado'} · ${situacao(r,hoje())}`;const m=doc.createElement('p');m.className='av-id muted';m.textContent=`Edição ${r.id} · ${r.registradoEm} · Capacidade: ${r.capacidade??'—'} ${r.unidade} · Resolução: ${r.resolucao??'—'} · Validade: ${r.validade||'—'}`;a.append(h,p,m);if(r.anteriorId){const t=doc.createElement('p');t.className='av-id muted';t.textContent='Edição anterior: '+r.anteriorId;a.append(t);}if(ativos.has(r.id)){const b=doc.createElement('button');b.type='button';b.className='secundario';b.textContent='Revisar equipamento';b.addEventListener('click',()=>abrir(r));const ar=doc.createElement('button');ar.type='button';ar.className='secundario';ar.textContent=r.arquivado?'Reativar':'Arquivar';ar.addEventListener('click',()=>arquivar(r,!r.arquivado));a.append(b,ar);}else{const t=doc.createElement('p');t.textContent='Edição histórica';a.append(t);}lista.append(a);}if(!registros.length)lista.textContent=termo?'Nenhum equipamento corresponde à busca.':'Nenhum equipamento cadastrado.';}
  busca.addEventListener('input',renderizar);
  el('novo').addEventListener('click',()=>abrir(null));el('cancelar').addEventListener('click',limpar);el('historico').addEventListener('click',()=>{historico=!historico;el('historico').setAttribute('aria-pressed',String(historico));el('historico').textContent=historico?'Mostrar somente edições atuais':'Mostrar edições anteriores';renderizar();});
  form.addEventListener('submit',ev=>{ev.preventDefault();const e={...Object.fromEntries(campos.map(k=>[k,inp(k).value])),tipo:tipo.value,unidade:unidade.value,pico:sel('pico').value,arquivado:alvo?.arquivado??false};const n=normalizarEquipamento(e,hoje());if(!n){status.textContent='Confira capacidade, resolução, unidade e datas da documentação.';return;}void salvar(n,alvo?.id??null);});
  function atualizar(){geracao++;limpar();status.textContent='';lista.replaceChildren();const aberta=cadastro.aberta();el('acesso').hidden=aberta;el('conteudo').hidden=!aberta;if(aberta)renderizar();else{busca.value='';historico=false;el('historico').setAttribute('aria-pressed','false');el('historico').textContent='Mostrar edições anteriores';}}
  atualizar();return atualizar;
}
module.exports={iniciarEquipamentos};
