// @ts-check
'use strict';

const { TIPOS, UNIDADES, situacao } = require('../equipamentos/contrato.cjs');

/** @typedef {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} Cadastro */
/** @typedef {import('../equipamentos/contrato.cjs').Tipo} Tipo */

/** Permite selecionar ou cadastrar uma edição sem sair da avaliação.
 * @param {HTMLElement} destino @param {Cadastro} cadastro @param {Tipo} tipo
 * @param {string} data @param {string} id @param {(id:string,nome:string)=>void} selecionar
 */
function montarSeletor(destino, cadastro, tipo, data, id, selecionar) {
  const doc = destino.ownerDocument;
  const bloco = doc.createElement('div');
  const rotulo = doc.createElement('label');
  const lista = doc.createElement('select');
  rotulo.append(TIPOS[tipo] + ' do catálogo',lista);
  function preencher(/** @type {string} */ atual) {
    lista.replaceChildren(new Option('Sem vínculo',''));
    const edicoes = cadastro.equipamentos().filter(e => e.tipo === tipo && !e.arquivado);
    const antiga = cadastro.equipamentos(true).find(e => e.id === atual);
    if (antiga && !edicoes.some(e=>e.id===atual)) {
      lista.append(new Option(antiga.nome + ' · edição anterior',antiga.id,true,true));
    }
    for (const e of edicoes) {
      lista.append(new Option([e.nome, e.modelo, situacao(e,data)].filter(Boolean).join(' · '),e.id,false,e.id===atual));
    }
  }
  preencher(id);
  lista.addEventListener('change',()=>{
    const e = cadastro.equipamentos(true).find(r=>r.id===lista.value);
    selecionar(e?.id || '',e ? [e.nome,e.modelo].filter(Boolean).join(' · ').slice(0,120) : '');
  });
  const cadastroRapido = doc.createElement('details');
  const titulo = doc.createElement('summary');
  titulo.textContent = 'Cadastrar ' + TIPOS[tipo].toLocaleLowerCase('pt-BR');
  const form = doc.createElement('form');
  const campos = doc.createElement('div');
  campos.className = 'grid';
  const nome = doc.createElement('input'), modelo = doc.createElement('input'), unidade = doc.createElement('select');
  nome.required = true;
  nome.maxLength = 80;
  modelo.maxLength = 120;
  for (const valor of UNIDADES[tipo]) unidade.append(new Option(valor,valor));
  for (const [texto, controle] of /** @type {const} */ ([['Nome de identificação',nome],['Marca e modelo',modelo],['Unidade exibida',unidade]])) {
    const label = doc.createElement('label');
    label.append(texto,controle);
    campos.append(label);
  }
  const detalhes=doc.createElement('details'),leg=doc.createElement('summary');leg.textContent='Documentação do equipamento';detalhes.append(leg);
  /** @type {Record<string,HTMLInputElement>} */ const documentos={};
  for(const [chave,texto,tipoCampo] of [['capacidade','Capacidade na unidade exibida','number'],['resolucao','Resolução','number'],
    ['verificacao','Data da verificação','date'],['validade','Validade da verificação','date'],
    ['evidencia','Referência da verificação','text'],['manual','Referência do manual','text']]){
    const l=doc.createElement('label'),i=doc.createElement('input');i.type=tipoCampo;i.maxLength=200;
    if(tipoCampo==='number'){i.min='0';i.step='any';}
    l.append(texto,i);detalhes.append(l);documentos[chave]=i;
  }
  campos.append(detalhes);
  const botao = doc.createElement('button'), status = doc.createElement('p');
  botao.textContent = 'Salvar equipamento';
  status.setAttribute('role','status');
  form.append(campos,botao,status);
  cadastroRapido.append(titulo,form);
  bloco.append(rotulo,cadastroRapido);
  destino.append(bloco);
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (botao.disabled) return;
    botao.disabled = true;
    void cadastro.salvarEquipamento({tipo,nome:nome.value,modelo:modelo.value,unidade:unidade.value,
      serie:'',capacidade:documentos.capacidade.value||null,resolucao:documentos.resolucao.value||null,
      verificacao:documentos.verificacao.value,validade:documentos.validade.value,evidencia:documentos.evidencia.value,manual:documentos.manual.value,
      pico:'desconhecido',ancoragem:'',arquivado:false},null).then(r=>{
      preencher(r.id);
      selecionar(r.id,[r.nome,r.modelo].filter(Boolean).join(' · ').slice(0,120));
      form.reset();
      cadastroRapido.open = false;
      lista.focus();
    }).catch(()=>{status.textContent='Cadastro não confirmado. Confira o nome ou tente novamente após o salvamento do rascunho.';})
      .finally(()=>{botao.disabled=false;});
  });
}

module.exports = { montarSeletor };
