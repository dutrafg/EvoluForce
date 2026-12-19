// @ts-check
'use strict';
const {el,botao}=require('./componentes.cjs');
const {indexarOpcoes,janelaOpcoes}=require('../nucleo/selecao.cjs');
/** Seletor acessível com pesquisa e paginação apenas em listas extensas.
 * @param {string} nome @param {string} label @param {string} atual @param {string[][]} opcoes @param {string} vazio */
function seletorPesquisa(nome,label,atual,opcoes,vazio){
  const select=el('select',{name:nome}),busca=el('input',{type:'search',autocomplete:'off',placeholder:'Pesquisar '+label.toLocaleLowerCase('pt-BR')}),status=el('small',{role:'status',class:'muted'});
  let indice=indexarOpcoes(opcoes),pagina=0;
  const anterior=botao('Anterior',()=>{pagina--;renderizar(select.value);}),proximo=botao('Próxima',()=>{pagina++;renderizar(select.value);});
  const pesquisa=el('div',{class:'pilha'},el('label',{class:'campo'},'Filtrar '+label.toLocaleLowerCase('pt-BR'),busca),el('div',{class:'linha seletor-paginacao'},anterior,status,proximo));
  const elemento=el('div',{class:'pilha seletor-pesquisa'},pesquisa,el('label',{class:'campo'},label,select));
  /** Atualiza apenas opções visíveis; nenhum resultado é selecionado implicitamente. @param {string} escolhido */
  function renderizar(escolhido){
    const r=janelaOpcoes(indice,busca.value,pagina,escolhido);pagina=r.pagina;
    select.replaceChildren(el('option',{value:''},vazio),...r.opcoes.map(o=>el('option',{value:o.id},o.rotulo)));
    select.value=r.selecionado;pesquisa.hidden=indice.length<=100;anterior.disabled=pagina===0;proximo.disabled=pagina===r.paginas-1;
    status.textContent=r.total+' registros · '+(pagina+1)+'/'+r.paginas+(r.preservada?' · seleção mantida':'');
  }
  // A pesquisa não modifica o valor selecionado nem dispara consultas do formulário pai.
  busca.addEventListener('input',e=>{e.stopPropagation();pagina=0;renderizar(select.value);});
  busca.addEventListener('change',e=>e.stopPropagation());
  /** Troca a coleção e elimina seleção antiga, salvo quando explicitamente solicitada. @param {string[][]} novas @param {string} [escolhido] */
  function atualizar(novas,escolhido=''){indice=indexarOpcoes(novas);pagina=0;busca.value='';renderizar(escolhido);}
  renderizar(atual);return {elemento,atualizar};
}
module.exports={seletorPesquisa};
