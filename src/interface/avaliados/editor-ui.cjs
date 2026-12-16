// @ts-check
'use strict';
const {exigirElemento}=require('../dom.cjs');
const {CAMPOS}=require('../../avaliados/contrato.cjs');
/** @typedef {import('../../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** Editor isolado: mantém somente os campos transitórios e a revisão selecionada.
 * @param {Document} doc @param {()=>boolean} podeAbrir @param {()=>void} fecharPerfil
 * @param {(entrada:Record<string,string>,alvo:Avaliado|null)=>void} salvar
 */
function criarEditor(doc,podeAbrir,fecharPerfil,salvar){
  const el=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLElement);
  const inp=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLInputElement);
  const form=exigirElemento(doc,'av-form',HTMLFormElement),titulo=el('form-titulo'),status=el('status'),nome=inp('nome');
  /** @type {Avaliado|null} */ let selecionado=null;
  // O editor usa um diálogo dedicado; os mesmos campos e ouvintes permanecem ativos.
  const editor=doc.createElement('dialog');editor.className='av-editor';
  form.before(editor);editor.append(form);
  editor.addEventListener('cancel',evento=>{evento.preventDefault();fechar();});
  const campos = CAMPOS.map(chave => {
    const campo = doc.getElementById('av-'+chave);
    if (!(campo instanceof HTMLInputElement || campo instanceof HTMLSelectElement || campo instanceof HTMLTextAreaElement)) throw new Error('CONTRATO_CADASTRO');
    return {chave,el:campo};
  });
  function limparErroNome() { nome.removeAttribute('aria-invalid'); el('nome-erro').textContent=''; }
  nome.addEventListener('input',limparErroNome);
  /** Fecha o editor e remove dados transitórios dos campos. */
  function fechar() { if(editor.open)editor.close();form.reset(); form.hidden = true; selecionado = null; limparErroNome(); el('identidade').textContent = ''; }
  /** Abre uma inclusão ou edição identificada pela revisão selecionada. @param {Avaliado|null} registro */
  function abrir(registro) {
    if (!podeAbrir()) return;
    fechar(); fecharPerfil(); selecionado = registro;
    titulo.textContent = registro ? 'Editar cadastro' : 'Novo avaliado';
    for (const {chave,el:c} of campos) c.value = registro ? (registro.perfil[/** @type {keyof typeof registro.perfil} */ (chave)] || '') : '';
    el('identidade').textContent = registro ? 'Editando cadastro' : 'Novo cadastro';
    form.querySelectorAll('details.cadastro-secao').forEach((secao,i)=>{if(secao instanceof HTMLDetailsElement)secao.open=i===0;});
    form.hidden = false;editor.showModal();nome.focus();
  }
  form.addEventListener('submit',evento=>{
    evento.preventDefault();
    if(!podeAbrir())return;
    if(nome.value.trim().length<2){nome.setAttribute('aria-invalid','true');el('nome-erro').textContent='Informe pelo menos dois caracteres.';status.textContent='Informe um nome com pelo menos dois caracteres.';nome.focus();return;}
    salvar(Object.fromEntries(campos.map(({chave,el:c})=>[chave,c.value])),selecionado);
  });
  return Object.freeze({form,editor,campos,abrir,fechar});
}
module.exports={criarEditor};
