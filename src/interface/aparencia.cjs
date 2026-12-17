// @ts-check
'use strict';

const { exigirElemento } = require('./dom.cjs');

// Somente a preferência de aparência é armazenada; nenhuma medição é persistida.
const CHAVE = 'evoluforce.aparencia.v1';
const TEMAS = Object.freeze(['sistema', 'claro', 'escuro']);
/** Preferência somente visual, nunca uma autorização ou mudança de validação. @param {unknown} valor */
function normalizarModo(valor){return valor==='avancado'?'avancado':'essencial';}

/** Normaliza preferências desconhecidas para o tema do sistema. */
/** @param {unknown} valor */
function normalizarTema(valor) {
  return typeof valor === 'string' && TEMAS.includes(valor) ? valor : 'sistema';
}

/** Lê a preferência mesmo em navegadores que bloqueiam o armazenamento. */
/** @param {Pick<Storage,'getItem'|'setItem'>|null|undefined} armazenamento */
function lerTema(armazenamento) {
  try { return normalizarTema(armazenamento?.getItem(CHAVE)); }
  catch { return 'sistema'; }
}

/** Persiste exclusivamente um valor da lista permitida; informa falhas sem lançar exceções. */
/** @param {Pick<Storage,'getItem'|'setItem'>|null|undefined} armazenamento @param {unknown} valor */
function salvarTema(armazenamento, valor) {
  if (!armazenamento || typeof valor !== 'string' || !TEMAS.includes(valor)) return false;
  try {
    armazenamento.setItem(CHAVE, valor);
    return armazenamento.getItem(CHAVE) === valor;
  } catch { return false; }
}

/** Conecta controles de aparência e mantém o tema sincronizado com o documento. */
/** @param {Document} doc @param {Window} ambiente */
function iniciarAparencia(doc, ambiente) {
  /** @type {Pick<Storage,'getItem'|'setItem'>|null|undefined} */
  let armazenamento;
  try { armazenamento = ambiente.localStorage; } catch { /* Sessão sem armazenamento. */ }
  const seletor = exigirElemento(doc, 'tema', HTMLSelectElement);
  const aviso = exigirElemento(doc, 'tema-aviso', HTMLElement);
  /** @param {string} valor */
  const aplicar = (valor) => {
    doc.documentElement.dataset.tema = valor;
    seletor.value = valor;
  };
  aplicar(lerTema(armazenamento));
  // Preferências visuais não contêm informações da avaliação nem dependem do cofre.
  for(const [id,chave,opcoes] of /** @type {Array<[string,string,string[]]>} */ ([['modo-interface','modo',['essencial','avancado']],['leitura','leitura',['normal','grande','maior']],['densidade','densidade',['confortavel','compacta']],['campo-externo','campo',['normal','externo']],['movimento','movimento',['sistema','reduzido']]])){
    const controle=exigirElemento(doc,id,HTMLSelectElement),key='evoluforce.aparencia.'+chave+'.v1';
    const aplicarPreferencia=(/** @type {unknown} */ v)=>{const valor=chave==='modo'?normalizarModo(v):typeof v==='string'&&opcoes.includes(v)?v:opcoes[0];doc.documentElement.dataset[chave]=valor;controle.value=valor;};
    try{aplicarPreferencia(armazenamento?.getItem(key));}catch{aplicarPreferencia(null);}
    controle.addEventListener('change',()=>{aplicarPreferencia(controle.value);try{armazenamento?.setItem(key,controle.value);}catch{/* Só nesta sessão. */}});
  }

  seletor.addEventListener('change', () => {
    const valor = normalizarTema(seletor.value);
    aplicar(valor);
    aviso.textContent = salvarTema(armazenamento, valor)
      ? 'Preferência salva neste navegador.'
      : 'Preferência aplicada somente nesta sessão.';
  });
}

module.exports = { CHAVE, TEMAS, normalizarTema, lerTema, salvarTema, normalizarModo, iniciarAparencia };
