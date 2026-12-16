// @ts-check
'use strict';
const { confirmarAcao } = require('./dialogos.cjs');
const { exigirElemento } = require('./dom.cjs');
const { normalizar, calcular, DOBRAS, CIRC, CAMPOS_BIA, idadeCivil, idadeCompativel, idsSuperados, normalizarMotivo, avaliacoesVigentes } = require('../fisica/contrato.cjs');
const {situacao,referencias,validarVinculos}=require('../equipamentos/contrato.cjs');
const { hojeCivil } = require('../avaliados/contrato.cjs');
/** @typedef {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} Cadastro */
const NOMES = Object.freeze({peso:'Peso (kg)',estatura:'Estatura (cm)',gordura:'Gordura corporal informada (%)',muscularKg:'Massa muscular informada (kg)',agua:'Água corporal informada (%)',muscularPct:'Músculo informado (%)',idadeMetabolica:'Idade metabólica informada (anos)',tmbInformada:'TMB informada (kcal/dia)',indiceVisceral:'Índice de gordura visceral (escala do aparelho)',biceps:'Bíceps',panturrilha:'Panturrilha',ombros:'Ombros',peitoral:'Peitoral',axilar:'Axilar média',triceps:'Tríceps',subescapular:'Subescapular',abdominal:'Abdominal',suprailiaca:'Suprailíaca',coxa:'Coxa',cintura:'Cintura',quadril:'Quadril',torax:'Tórax',abdomen:'Abdômen',bracoD:'Braço direito',bracoE:'Braço esquerdo',bracoFlexD:'Braço flexionado direito',bracoFlexE:'Braço flexionado esquerdo',antebracoD:'Antebraço direito',antebracoE:'Antebraço esquerdo',coxaD:'Coxa direita',coxaE:'Coxa esquerda',panturrilhaD:'Panturrilha direita',panturrilhaE:'Panturrilha esquerda'});
/** @param {string} k */
function rotulo(k) { return (NOMES[/** @type {keyof typeof NOMES} */(k)] || k) + (DOBRAS.includes(k) ? ' (mm)' : CIRC.includes(k) ? ' (cm)' : ''); }
/** @param {number|null} n */
function mostrar(n) { return n === null ? 'Não informado' : n.toLocaleString('pt-BR',{maximumFractionDigits:2}); }
/** Conecta a avaliação à sessão existente; limpa todos os campos no bloqueio.
 * @param {Document} doc @param {Cadastro} cadastro @param {(id:string)=>void} [voltarPerfil]
 */
function iniciarFisica(doc,cadastro,voltarPerfil=()=>{}) {
  const el = (/** @type {string} */ id) => exigirElemento(doc,'fis-'+id,HTMLElement);
  const inp = (/** @type {string} */ id) => exigirElemento(doc,'fis-'+id,HTMLInputElement);
  const sel = (/** @type {string} */ id) => exigirElemento(doc,'fis-'+id,HTMLSelectElement);
  const form = exigirElemento(doc,'fis-form',HTMLFormElement), aluno=sel('aluno'), metodo=sel('metodo'), protocolo=sel('protocolo');
  const status=el('status'), historico=el('historico'), resultados=el('resultados');
  const salvar=exigirElemento(doc,'fis-salvar',HTMLButtonElement);
  /** @type {Map<string, HTMLInputElement>} */ const campos=new Map();
  for (const [grupo, chaves] of [['comuns',['peso','estatura']],['bia',CAMPOS_BIA],['dobras',DOBRAS],['circ',CIRC]]) {
    if (typeof grupo !== 'string' || typeof chaves === 'string') continue;
    for (const k of chaves) {
      const label=doc.createElement('label'), campo=doc.createElement('input');
      campo.id='fis-med-'+k; campo.inputMode='decimal'; campo.maxLength=16; campo.autocomplete='off';
      label.htmlFor=campo.id; label.append(doc.createTextNode(rotulo(k)+' '),campo); el(grupo).append(label); campos.set(k,campo);
    }
  }
  /** @type {Map<string,number>} */ let revisoes = new Map();
  /** @type {Map<string,string>} */ let nascimentos = new Map();
  /** @type {import('../fisica/contrato.cjs').Avaliacao|null} */ let alvo = null;
  const anterior = exigirElemento(doc,'fis-prev',HTMLButtonElement), proxima = exigirElemento(doc,'fis-next',HTMLButtonElement);
  let ocupado=false, geracao=0, pagina=0;
  /** Preenche idade pela data civil da avaliação, sem depender do fuso horário. */
  function atualizarIdade() {
    const nascimento=nascimentos.get(aluno.value) || '';
    const idade=idadeCivil(nascimento,inp('data').value);
    inp('idade').readOnly=!!nascimento;
    if(nascimento) inp('idade').value=idade===null?'':String(idade);
  }
  function limpar() { alvo=null; form.reset(); inp('data').value=hojeCivil(new Date()); inp('data').max=inp('data').value; metodo.disabled=false; el('revisao-box').hidden=true; el('revisao-info').textContent=''; salvar.textContent='Salvar avaliação'; atualizarIdade(); resultados.replaceChildren(); }
  function opcoesEquipamentos(){
    for(const [campo,tipo] of [['eq-bia','bioimpedancia'],['eq-adip','adipometro'],['eq-fita','fita']]){
      const s=sel(campo);s.replaceChildren();const vazio=doc.createElement('option');vazio.value='';vazio.textContent='Não vincular';s.append(vazio);
      for(const r of cadastro.equipamentos().filter(r=>r.tipo===tipo && situacao(r,inp('data').value)==='Documentação registrada — não homologado')){const o=doc.createElement('option');o.value=r.id;o.textContent=`${r.nome} · ${r.modelo} · ${r.id.slice(-8)}`;s.append(o);}
    }
    sel('eq-adip').disabled=metodo.value==='bia';sel('eq-fita').disabled=metodo.value==='bia';
  }
  function ajustar() {
    const bia=metodo.value==='bia'; el('bia').hidden=!bia; el('ant').hidden=bia;
    if(bia) protocolo.value='manual-v1';
    el('idade-box').hidden=bia||protocolo.value==='manual-v1';
    atualizarIdade(); opcoesEquipamentos(); resultados.replaceChildren();
  }
  /** @returns {unknown} */
  function entrada() {
    const bia=metodo.value==='bia';
    const medidas=Object.fromEntries([...campos].filter(([k,v])=>v.value.trim() && (['peso','estatura'].includes(k) || (bia?CAMPOS_BIA.includes(k):DOBRAS.includes(k)||CIRC.includes(k)))).map(([k,v])=>[k,v.value]));
    return {metodo:metodo.value,data:inp('data').value,equipamento:inp('equipamento').value,protocolo:bia?'manual-v1':protocolo.value,idade:bia||protocolo.value==='manual-v1'?null:inp('idade').value,medidas,observacao:exigirElemento(doc,'fis-observacao',HTMLTextAreaElement).value,...(bia&&Object.hasOwn(medidas,'indiceVisceral')?{escalaVisceral:inp('escala-visceral').value}:{})};
  }
  /** @param {import('../fisica/contrato.cjs').Entrada} e @param {HTMLElement} destino */
  function exibir(e,destino) {
    const r=calcular(e);
    const valores=[['IMC (kg/m²)',r.imc],['RCQ',r.rcq],['Gordura corporal (%)',r.gordura],['Massa gorda (kg)',r.massaGorda],['Massa livre de gordura (kg)',r.massaLivre],['Soma de 7 dobras (mm)',r.soma7],['Soma de 9 dobras (mm)',r.soma9],['Soma de 15 perímetros (cm)',r.soma15Perimetros],['Proporção das 9 dobras — MMSS (%)',r.distribuicao9?.mmss??null],['Proporção das 9 dobras — MMII (%)',r.distribuicao9?.mmii??null],['Proporção das 9 dobras — tronco (%)',r.distribuicao9?.tronco??null]];
    for (const [k,v] of (e.metodo==='bia'?valores.filter(([k])=>!String(k).includes('dobras')&&!String(k).includes('perímetros')):valores)) { const p=doc.createElement('p'); p.textContent=`${k}: ${typeof v==='number'?mostrar(v):'Não informado'}`; destino.append(p); }
  }
  /** Abre uma revisão sem alterar o registro armazenado. @param {import('../fisica/contrato.cjs').Avaliacao} r */
  function abrirRevisao(r) {
    if(ocupado || !revisoes.has(aluno.value)) return;
    limpar(); form.hidden=false; el('nova').hidden=true; alvo=r; metodo.value=r.metodo; metodo.disabled=true;
    protocolo.value=r.protocolo; inp('data').value=r.data; inp('equipamento').value=r.equipamento;
    inp('idade').value=r.idade===null?'':String(r.idade); inp('escala-visceral').value=r.escalaVisceral||'';
    for(const [k,v] of Object.entries(r.medidas)) { const campo=campos.get(k); if(campo) campo.value=String(v); }
    exigirElemento(doc,'fis-observacao',HTMLTextAreaElement).value=r.observacao;
    ajustar(); el('revisao-box').hidden=false; el('revisao-info').textContent='Revisão de medição anterior — original preservado.';
    salvar.textContent='Salvar correção'; inp('motivo').focus();
  }
  function renderHistorico() {
    historico.replaceChildren();
    const registros=cadastro.historico(aluno.value).reverse().sort((a,b)=>b.data.localeCompare(a.data));
    const vigentes=new Set(avaliacoesVigentes(registros,nascimentos.get(aluno.value)||'').map(r=>r.id));
    const superados=idsSuperados(registros), total=Math.max(1,Math.ceil(registros.length/50));
    pagina=Math.min(pagina,total-1);
    el('paginacao').hidden=total<=1; anterior.disabled=pagina===0; proxima.disabled=pagina>=total-1;
    el('pagina').textContent=`Página ${pagina+1} de ${total} · ${registros.length} registros`;
    for (const r of registros.slice(pagina*50,(pagina+1)*50)) {
      const item=doc.createElement('article'); item.className='av-item';
      const h=doc.createElement('h3'); h.textContent=`${r.data} · ${r.metodo==='bia'?'Bioimpedância':'Antropometria e dobras'}`;
      const meta=doc.createElement('p'); meta.className='av-id muted';
      const refs=referencias(r.equipamento), catalogo=cadastro.equipamentos(true);
      meta.textContent=`${refs?refs.map(id=>{const e=catalogo.find(e=>e.id===id);return e?`${e.nome} (${e.modelo})`:id;}).join(' / '):r.equipamento+' (descrição livre)'} · ${r.protocolo}`;
      item.append(h,meta); for (const [k,v] of Object.entries(r.medidas)) { const p=doc.createElement('p'); p.textContent=`${rotulo(k)}: ${mostrar(v)}`; item.append(p); }
      if(r.escalaVisceral){const p=doc.createElement('p');p.textContent='Escala visceral declarada: '+r.escalaVisceral;item.append(p);}
      if(r.observacao) { const p=doc.createElement('p'); p.textContent=r.observacao; item.append(p); }
      const estado=doc.createElement('p');
      estado.textContent=r.auditoria?.acao==='anulacao'?'Anulação — registro sem validade':superados.has(r.id)?'Registro original superado':r.auditoria?'Correção vigente':'Registro vigente';
      item.append(estado);
      if(r.auditoria){const p=doc.createElement('p');p.textContent=`${r.auditoria.dataRegistro} · Motivo: ${r.auditoria.motivo}`;item.append(p);}
      if(!idadeCompativel(r,nascimentos.get(r.avaliadoId)||'')){const p=doc.createElement('p');p.textContent='Idade histórica divergente do nascimento. Revise antes de utilizar os resultados.';item.append(p);}
      else if(vigentes.has(r.id)) exibir(r,item);
      if(revisoes.has(aluno.value) && !superados.has(r.id) && r.auditoria?.acao!=='anulacao'){
        const b=doc.createElement('button');b.type='button';b.className='secundario';b.textContent='Revisar avaliação';b.addEventListener('click',()=>abrirRevisao(r));item.append(b);
      }
      historico.append(item);
    }
    if(!registros.length) historico.textContent='Nenhuma medição anterior para este avaliado.';

  }
  function atualizar() {
    geracao++; pagina=0; nascimentos=new Map(); limpar(); ajustar(); aluno.replaceChildren(); revisoes=new Map(); historico.replaceChildren(); el('paginacao').hidden=true; el('pagina').textContent=''; status.textContent='';
    el('perfil-acoes').hidden=true; el('nova').hidden=true;
    const aberta=cadastro.aberta(); el('acesso').hidden=aberta; el('conteudo').hidden=!aberta;
    if(!aberta) return;
    const opcao=doc.createElement('option'); opcao.value=''; opcao.textContent='Selecione um avaliado'; aluno.append(opcao);
    for(const r of cadastro.listar()) { nascimentos.set(r.id,r.perfil.nascimento); const o=doc.createElement('option'); o.value=r.id; o.textContent=`${r.perfil.nome} — ${r.id}${r.arquivado?' (arquivado)':''}`; aluno.append(o); if(!r.arquivado) revisoes.set(r.id,r.revisao); }
    aluno.value=''; form.hidden=true; historico.textContent='Selecione o avaliado.';
  }
  /** Seleciona exclusivamente pelo UUID existente. Não conserva medidas do aluno anterior. @param {string} id @param {boolean} [somenteHistorico] */
  function selecionar(id,somenteHistorico=false){
    if(ocupado || !nascimentos.has(id)) return false;
    aluno.value=id; aluno.dispatchEvent(new Event('change'));
    if(somenteHistorico){form.hidden=true;el('nova').hidden=true;}
    return true;
  }
  aluno.addEventListener('change',()=>{geracao++; pagina=0; limpar(); ajustar(); form.hidden=true; el('perfil-acoes').hidden=!nascimentos.has(aluno.value); el('nova').hidden=true; el('unificada').hidden=!revisoes.has(aluno.value); renderHistorico(); status.textContent='';});
  el('voltar-perfil').addEventListener('click',()=>{if(!ocupado && nascimentos.has(aluno.value)) voltarPerfil(aluno.value);});
  // O fluxo físico anterior permanece exclusivamente para consultar e revisar medições existentes.
  metodo.addEventListener('change',()=>{for(const [k,v] of campos) if(!['peso','estatura'].includes(k)) v.value=''; inp('equipamento').value=''; inp('escala-visceral').value=''; protocolo.value='manual-v1'; inp('idade').value=''; ajustar();});
  protocolo.addEventListener('change',ajustar);
  inp('data').addEventListener('change',()=>{atualizarIdade();opcoesEquipamentos();});
  el('eq-usar').addEventListener('click',()=>{const ids=[sel('eq-bia'),sel('eq-adip'),sel('eq-fita')].filter(s=>!s.disabled&&s.value).map(s=>s.value);if(ids.length)inp('equipamento').value='eq:'+ids.join(',');else status.textContent='Selecione pelo menos um equipamento.';resultados.replaceChildren();});
  anterior.addEventListener('click',()=>{if(pagina>0){pagina--;renderHistorico();}});
  proxima.addEventListener('click',()=>{pagina++;renderHistorico();});
  el('cancelar').addEventListener('click',()=>{if(!ocupado){limpar();ajustar();status.textContent='Revisão cancelada.';}});
  form.addEventListener('input',()=>resultados.replaceChildren());
  el('calcular').addEventListener('click',()=>{resultados.replaceChildren(); const e=normalizar(entrada(),hojeCivil(new Date())); if(!e||!idadeCompativel(e,nascimentos.get(aluno.value)||'')){status.textContent='Confira a data, equipamento, unidades e os campos do protocolo.'; return;} try{validarVinculos(e,cadastro.equipamentos(true),!alvo||alvo.equipamento!==e.equipamento||alvo.data!==e.data);}catch{status.textContent='Confira os vínculos, a capacidade e a documentação dos equipamentos.';return;} exibir(e,resultados); status.textContent='Prévia calculada. Ainda não salva.';});
  /** Envia uma alteração pelo mesmo serviço transacional do cadastro. @param {boolean} anular */
  async function enviar(anular=false) {
    if(ocupado||!alvo)return;
    const id=aluno.value, revisao=revisoes.get(id), original=alvo, e=normalizar(entrada(),hojeCivil(new Date()));
    const motivo=normalizarMotivo(inp('motivo').value);
    if(revisao===undefined || (!anular && (!e || !idadeCompativel(e,nascimentos.get(id)||''))) || (original && !motivo) || (anular && !original)) {status.textContent='Confira os campos, a idade e o motivo da revisão.';return;}
    const antes=geracao;
    if(original && !await confirmarAcao(doc,`${anular?'Anular':'Corrigir'} avaliação? O original será preservado.`,anular?'Anular avaliação':'Corrigir avaliação',anular))return;
    if(ocupado || antes!==geracao || aluno.value!==id || alvo!==original)return;
    const ciclo=geracao; ocupado=true; salvar.disabled=true; aluno.disabled=true;
    const operacao=original&&motivo?cadastro.revisar(id,revisao,original.id,anular?'anulacao':'correcao',motivo,e):cadastro.registrar(id,revisao,e);
    void operacao.then(()=>{if(ciclo!==geracao)return; limpar(); ajustar(); pagina=0;renderHistorico(); status.textContent=original?(anular?'Avaliação anulada. Original preservado.':'Correção registrada. Original preservado.'):'Avaliação registrada.';}).catch(()=>{if(ciclo===geracao)status.textContent='Avaliação não confirmada. Confira os dados ou atualize a sessão em Avaliados.';}).finally(()=>{ocupado=false;salvar.disabled=false;aluno.disabled=false;});
  }
  form.addEventListener('submit',evento=>{evento.preventDefault();enviar();});
  el('anular').addEventListener('click',()=>enviar(true));
  atualizar(); return Object.freeze({atualizar,selecionar});
}
module.exports={ iniciarFisica, rotulo };
