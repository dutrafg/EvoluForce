// @ts-check
'use strict';
const {estadoApp}=require('./contexto.cjs');

/** @param {unknown} erro */
function mensagem(erro){return erro instanceof Error?erro.message:'Operação não concluída.';}

/** @typedef {string|number|boolean|null|undefined|Node|Array<string|number|boolean|null|undefined|Node|Node[]>} Filho */

/** Cria elementos seguros; conteúdo do avaliado sempre tratado como texto.
 * @template {keyof HTMLElementTagNameMap} K @param {K} tag @param {Record<string,unknown>} [atributos] @param {...Filho} filhos @returns {HTMLElementTagNameMap[K]} */
function el(tag,atributos={},...filhos){
  const n=document.createElement(tag);
  for(const [k,v] of Object.entries(atributos)){
    if(k.startsWith('on')&&typeof v==='function')n.addEventListener(k.slice(2),/** @type {EventListener} */(v));
    else if(k==='class')n.className=String(v);
    else if(k==='value'&&(n instanceof HTMLInputElement||n instanceof HTMLSelectElement||n instanceof HTMLOptionElement||n instanceof HTMLTextAreaElement))n.value=String(v);
    else if(k==='checked'&&n instanceof HTMLInputElement)n.checked=Boolean(v);
    else if(v!==false&&v!==null&&v!==undefined)n.setAttribute(k,v===true?'':String(v));
  }
  /** Expande filhos sem coerção de elementos nem HTML interpretado. @param {Filho} f */
  function anexar(f){if(Array.isArray(f))f.forEach(anexar);else if(f!==null&&f!==undefined&&f!==false)n.append(f instanceof Node?f:document.createTextNode(String(f)));}
  filhos.forEach(anexar);
  return n;
}

/** Botão padronizado, sem submissão acidental.
 * @param {string} nome @param {()=>unknown} acao @param {string} [classe] */
function botao(nome,acao,classe=''){return el('button',{type:'button',class:'botao '+classe,onclick:acao},nome);}

/** Agrupa informações e campos em painel consistente.
 * @param {string} titulo @param {...Filho} filhos */
function card(titulo,...filhos){return el('section',{class:'card'},el('h2',{},titulo),...filhos);}

/** Campo de formulário associado ao rótulo nativo.
 * @param {string} nome @param {string} label @param {string} [valor] @param {string} [tipo] @param {boolean} [obrigatorio] */
function campo(nome,label,valor='',tipo='text',obrigatorio=false){
  // O nome acessível não incorpora a mensagem de erro inserida no label:
  // ela é anunciada separadamente por aria-describedby, sem duplicidade.
  const controle=tipo==='textarea'?el('textarea',{name:nome,required:obrigatorio,'aria-label':label},valor):el('input',{name:nome,type:tipo,value:valor,required:obrigatorio,'aria-label':label,autocomplete:tipo==='password'?'current-password':'off'});
  return el('label',{class:'campo'},label,controle);
}

 /** Mensagem local vinculada ao campo; não remove outras descrições de acessibilidade.
 * @param {HTMLInputElement|HTMLTextAreaElement} input @param {string} mensagem */
function erroCampo(input,mensagem){
  const id='erro-'+input.name;let no=input.parentElement?.querySelector('[data-erro-campo]');
  if(!no){no=el('small',{id,'data-erro-campo':true,class:'erro-campo'});input.after(no);}
  no.textContent=mensagem;no.toggleAttribute('hidden',!mensagem);input.setAttribute('aria-invalid',String(!!mensagem));
  const ids=new Set((input.getAttribute('aria-describedby')||'').split(' ').filter(Boolean));if(mensagem)ids.add(id);else ids.delete(id);if(ids.size)input.setAttribute('aria-describedby',[...ids].join(' '));else input.removeAttribute('aria-describedby');
}
/** Seletor nativo com valores explícitos.
 * @param {string} nome @param {string} label @param {string} atual @param {string[][]} opcoes */
function seletor(nome,label,atual,opcoes){
  const select=el('select',{name:nome},opcoes.map(([v,l])=>el('option',{value:v},l)));select.value=atual;return el('label',{class:'campo'},label,select);
}

/** Formulário com ação assíncrona e confirmação após gravação.
 * @param {(dados:Record<string,string>)=>Promise<unknown>} acao @param {string} titulo @param {...Filho} campos */
function formulario(acao,titulo,...campos){
  const f=el('form',{class:'pilha'},el('div',{class:'formgrade'},...campos),el('button',{type:'submit',class:'botao primario'},titulo));
  f.addEventListener('submit',async e=>{e.preventDefault();if(estadoApp.executando)return;estadoApp.executando=true;const b=f.querySelector('button');if(!b){estadoApp.executando=false;return;}const dados=Object.fromEntries([...new FormData(f)].map(([k,v])=>[k,typeof v==='string'?v:v.name]));const controles=[...f.querySelectorAll('input,select,textarea,button')].map(n=>/** @type {HTMLInputElement} */(n));const estados=controles.map(c=>c.disabled);controles.forEach(c=>c.disabled=true);f.setAttribute('aria-busy','true');try{await acao(dados);}catch(err){require('../nucleo/eventos.cjs').registrarEvento('GRAVACAO_FALHOU');if(f.isConnected)avisar(mensagem(err),true);}finally{estadoApp.executando=false;controles.forEach((c,i)=>c.disabled=estados[i]);f.removeAttribute('aria-busy');}});
  return f;
}

/** Mensagem de estado anunciada a tecnologias assistivas.
 * @param {string} s @param {boolean} [erro] */
function avisar(s,erro=false){const n=document.getElementById('status');if(n){delete n.dataset.avisoArquivo;n.className='alerta'+(erro?' erro':'');n.textContent=s+(estadoApp.repositorio?.avisoBackup?' '+estadoApp.repositorio.avisoBackup:'');n.hidden=false;if(erro&&s.startsWith('Outra aba alterou os dados'))n.append(el('div',{class:'linha'},botao('Atualizar dados sem apagar formulário',async()=>{try{await estadoApp.repositorio.atualizarLeitura();avisar('Dados atualizados. Confira o formulário e tente salvar novamente. Se o mesmo registro mudou em outra aba, abra a versão atual antes de editar.');}catch(e){avisar(mensagem(e),true);}})));}}

/** Informa estado vazio sem criar indicadores decorativos.
 * @param {string} s */
function vazio(s){return el('p',{class:'muted'},s);}

/** Pagina listas extensas sem criar milhares de nós DOM.
 * @template T @param {T[]} itens @param {(item:T)=>Node} renderItem @param {number} [tamanho] @param {string} [layout] */
function paginado(itens,renderItem,tamanho=30,layout='pilha'){
  let pagina=0;const total=Math.max(1,Math.ceil(itens.length/tamanho)),lista=el('div',{class:layout}),rotulo=el('span',{class:'muted',role:'status','aria-live':'polite'});
  const anterior=botao('Anterior',()=>{pagina=Math.max(0,pagina-1);atualizarPagina();}),proximo=botao('Próxima',()=>{pagina=Math.min(total-1,pagina+1);atualizarPagina();});
  /** Renderiza somente o recorte atual e atualiza os controles. */
  function atualizarPagina(){lista.replaceChildren(...itens.slice(pagina*tamanho,(pagina+1)*tamanho).map(renderItem));rotulo.textContent='Página '+(pagina+1)+' de '+total+' · '+itens.length+' registros';anterior.disabled=pagina===0;proximo.disabled=pagina===total-1;}
  atualizarPagina();return el('div',{class:'pilha'},lista,total>1?el('div',{class:'linha'},anterior,rotulo,proximo):null);
}
/** Selo textual de estado; ícone e cor reforçam, sem substituir o texto. @param {string} estado */
function selo(estado){const nomes={rascunho:'Rascunho',concluida:'Concluída',superada:'Superada',provisorio:'Sem cadastro','data-futura':'Data futura',anulada:'Anulada',descartada:'Descartada',arquivado:'Arquivado',ativo:'Ativo'};const simbolos={rascunho:'◷',concluida:'✓',superada:'↺',provisorio:'•','data-futura':'!',anulada:'×',descartada:'×',arquivado:'▣',ativo:'●'};const k=/** @type {keyof typeof nomes} */(estado);return el('span',{class:'selo','data-estado':estado},el('span',{'aria-hidden':'true'},simbolos[k]||'•'),nomes[k]||estado);}
/** Diálogo modal acessível de confirmação; substitui window.confirm().
 * @param {string} mensagemTexto @param {{titulo?:string,confirmarTexto?:string,cancelarTexto?:string,perigo?:boolean}} [opcoes]
 * @returns {Promise<boolean>} */
function confirmarAcao(mensagemTexto,opcoes={}){
  if(estadoApp.confirmando)return Promise.resolve(false);
  estadoApp.confirmando=true;
  return new Promise(resolve=>{
    const anterior=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const tituloId='modal-titulo',descricaoId='modal-descricao';
    let encerrado=false;
    /** Finaliza exatamente uma vez e restaura o foco. @param {boolean} resposta */
    function fechar(resposta){
      if(encerrado)return;
      encerrado=true;estadoApp.confirmando=false;
      if(caixa.open)caixa.close();
      caixa.remove();
      if(anterior?.isConnected)anterior.focus();
      resolve(resposta);
    }
    const btnCancelar=botao(opcoes.cancelarTexto||'Cancelar',()=>fechar(false));
    const btnConfirmar=botao(opcoes.confirmarTexto||'Confirmar',()=>fechar(true),opcoes.perigo?'perigo':'primario');
    const caixa=el('dialog',{class:'modal-caixa','aria-modal':'true','aria-labelledby':tituloId,'aria-describedby':descricaoId},
      el('h2',{id:tituloId},opcoes.titulo||'Confirmar ação'),
      el('p',{id:descricaoId,class:'modal-mensagem'},mensagemTexto),
      el('div',{class:'modal-acoes'},btnCancelar,btnConfirmar));
    caixa.addEventListener('cancel',e=>{e.preventDefault();fechar(false);});
    caixa.addEventListener('close',()=>fechar(false));
    caixa.addEventListener('click',e=>{if(e.target===caixa){const r=caixa.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)fechar(false);}});
    caixa.addEventListener('keydown',e=>{if(e.key!=='Tab')return;if(e.shiftKey&&document.activeElement===btnCancelar){e.preventDefault();btnConfirmar.focus();}else if(!e.shiftKey&&document.activeElement===btnConfirmar){e.preventDefault();btnCancelar.focus();}});
    document.body.append(caixa);
    try{caixa.showModal();btnCancelar.focus();}catch{fechar(false);}
  });
}
module.exports={confirmarAcao,erroCampo,selo,mensagem,el,botao,card,campo,seletor,formulario,avisar,vazio,paginado};

