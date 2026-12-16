// @ts-check
'use strict';
const {exigirElemento}=require('./dom.cjs');
const {criarAbas}=require('./abas.cjs');
/** Separa configurações por assunto sem alterar o estado próprio dos controles.
 * @param {Document} doc
 */
function iniciarPreferencias(doc){
  const nav=/** @type {HTMLElement} */(doc.querySelector('.config-navegacao'));
  const grupos=[['relatorios','Relatórios'],['aparencia','Aparência'],['dados','Dados e segurança'],['aplicativo','Aplicativo'],['diagnostico','Diagnóstico']];
  criarAbas(doc,nav,grupos.map(([chave,nome])=>({nome,painel:/** @type {HTMLElement} */(doc.querySelector(`[data-grupo="${chave}"]`))})),{orientacao:'vertical'});
  // O seletor original continua sendo a fonte única da preferência.
  const tema=exigirElemento(doc,'tema',HTMLSelectElement),barra=doc.createElement('div');barra.className='tema-segmentado';barra.setAttribute('role','group');barra.setAttribute('aria-label','Tema visual');
  const opcoes=Array.from(tema.options).map(o=>{const b=doc.createElement('button');b.type='button';b.className='secundario';b.textContent=o.value==='sistema'?'Sistema':o.textContent;b.onclick=()=>{tema.value=o.value;tema.dispatchEvent(new Event('change'));};barra.append(b);return [b,o.value];});
  const atualizar=()=>{for(const [b,v] of opcoes)if(b instanceof HTMLButtonElement)b.setAttribute('aria-pressed',String(tema.value===v));};
  tema.after(barra);tema.hidden=true;const rotulo=doc.querySelector('label[for="tema"]');if(rotulo instanceof HTMLElement)rotulo.hidden=true;tema.addEventListener('change',atualizar);atualizar();
}
/** Seleciona o avaliado pelo UUID e inicia a sessão pelo fluxo já existente.
 * @param {Document} doc @param {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} cadastro @param {(id:string)=>void} abrir
 */
function iniciarSeletor(doc,cadastro,abrir){
  const modal=exigirElemento(doc,'selecionar-avaliado',HTMLDialogElement),busca=exigirElemento(doc,'seletor-busca',HTMLInputElement),lista=exigirElemento(doc,'seletor-lista',HTMLElement);
  function renderizar(){lista.replaceChildren();const todos=cadastro.listar().filter(a=>!a.arquivado);const termo=busca.value.trim().toLocaleLowerCase('pt-BR');const encontrados=todos.filter(a=>a.perfil.nome.toLocaleLowerCase('pt-BR').includes(termo));
    for(const a of encontrados.slice(0,50)){const b=doc.createElement('button');b.type='button';b.className='secundario';const duplicado=todos.filter(x=>x.perfil.nome===a.perfil.nome).length>1;b.textContent=a.perfil.nome+(duplicado?' · '+(a.perfil.nascimento||'Nascimento não informado')+' · Ficha '+a.id.slice(-6).toUpperCase():'');b.onclick=()=>{modal.close();abrir(a.id);};lista.append(b);}
    if(encontrados.length>50){const p=doc.createElement('p');p.textContent='Refine a busca para encontrar outros avaliados.';lista.append(p);}
    if(!encontrados.length){const p=doc.createElement('p');p.textContent=todos.length?'Nenhum avaliado encontrado.':'Cadastre um avaliado para começar.';lista.append(p);if(!todos.length){const a=doc.createElement('a');a.className='botao';a.href='#avaliados';a.textContent='Abrir Avaliados';a.onclick=()=>modal.close();lista.append(a);}}
  }
  function iniciar(){if(modal.open)return;busca.value='';renderizar();try{modal.showModal();busca.focus();}catch{location.hash='avaliados';}}
  busca.addEventListener('input',renderizar);exigirElemento(doc,'seletor-fechar',HTMLButtonElement).onclick=()=>modal.close();
  return iniciar;
}
/** Centraliza a ação: uma avaliação aberta é retomada, nunca substituída pelo menu.
 * @param {()=>boolean} aberta @param {()=>void} retomar @param {()=>void} selecionar
 */
function criarAcaoNovaAvaliacao(aberta,retomar,selecionar){
  return ()=>{if(aberta())retomar();else selecionar();};
}
/** Recolhe somente a apresentação do menu em telas largas. Os links mantêm nome acessível.
 * @param {Document} doc
 */
function iniciarLateral(doc){
  const botao=exigirElemento(doc,'lateral-recolher',HTMLButtonElement);
  const elemento=botao.closest('.shell');if(!(elemento instanceof HTMLElement))return;const shell=elemento;
  /** @param {boolean} recolhida */
  function aplicar(recolhida){
    shell.dataset.lateral=recolhida?'recolhida':'aberta';
    const rotulo=recolhida?'Expandir menu':'Recolher menu';
    botao.setAttribute('aria-expanded',String(!recolhida));botao.setAttribute('aria-label',rotulo);botao.title=rotulo;
    const texto=botao.querySelector('span');if(texto)texto.textContent=rotulo;
  }
  const chave='evoluforce.lateral.v1';
  try{aplicar(localStorage.getItem(chave)==='recolhida');}catch{aplicar(false);}
  botao.addEventListener('click',()=>{const recolhida=shell.dataset.lateral!=='recolhida';aplicar(recolhida);try{localStorage.setItem(chave,recolhida?'recolhida':'aberta');}catch{/* Preferência só nesta sessão. */}});
}
module.exports={iniciarPreferencias,iniciarSeletor,iniciarLateral,criarAcaoNovaAvaliacao};
