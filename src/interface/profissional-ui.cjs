// @ts-check
'use strict';
const {exigirElemento}=require('./dom.cjs');
const {dimensoesImagem,LIMITE_PIXELS}=require('./imagem-local.cjs');
const {padrao}=require('../relatorios/preferencias.cjs');
/** Configura identificação de relatórios no armazenamento cifrado do cadastro.
 * @param {Document} doc @param {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} cadastro
 */
function iniciarProfissional(doc,cadastro){
  const raiz=exigirElemento(doc,'profissional',HTMLElement);
  const atualizar=()=>{
    raiz.replaceChildren();
    const p=cadastro.preferenciasRelatorio()||padrao();
    const previa=doc.createElement('section');previa.className='relatorio-previa';previa.setAttribute('aria-label','Prévia do cabeçalho do relatório');
    const titulo=doc.createElement('small');titulo.textContent='PRÉVIA DO RELATÓRIO';
    const nomePrev=doc.createElement('strong'),dadosPrev=doc.createElement('p'),logoPrev=doc.createElement('small'),imagemPrev=doc.createElement('img');
    imagemPrev.alt='Logotipo do profissional';imagemPrev.width=160;imagemPrev.height=80;imagemPrev.hidden=true;
    const ns='http://www.w3.org/2000/svg',faixa=doc.createElementNS(ns,'svg'),cor=doc.createElementNS(ns,'rect');
    faixa.setAttribute('viewBox','0 0 300 5');faixa.setAttribute('preserveAspectRatio','none');faixa.setAttribute('aria-hidden','true');cor.setAttribute('width','300');cor.setAttribute('height','5');faixa.append(cor);
    previa.append(titulo,faixa,imagemPrev,nomePrev,dadosPrev,logoPrev);
    function atualizarPrevia(){nomePrev.textContent=p.nome||'Nome do profissional';dadosPrev.textContent=[p.cref&&'CREF '+p.cref,p.estabelecimento,p.contato].filter(Boolean).join(' · ')||'Identificação profissional';logoPrev.textContent=p.logo?'Logotipo selecionado · incluído no PDF':'Sem logotipo';imagemPrev.hidden=!p.logo;if(p.logo)imagemPrev.src='data:image/jpeg;base64,'+p.logo;else imagemPrev.removeAttribute('src');cor.setAttribute('fill',/^#[0-9a-f]{6}$/i.test(p.cor)?p.cor:'#0d5c7d');}
    atualizarPrevia();
    for(const [chave,nome] of /** @type {Array<[keyof typeof p,string]>} */ ([['nome','Nome do profissional'],['cref','CREF'],['estabelecimento','Estabelecimento'],['contato','Contato opcional'],['cor','Cor do relatório']])){
      const l=doc.createElement('label'),i=doc.createElement('input');i.type=chave==='cor'?'color':'text';i.maxLength=150;i.value=p[chave];
      i.oninput=()=>{p[chave]=i.value;atualizarPrevia();};l.append(nome,i);raiz.append(l);
    }
    const l=doc.createElement('label'),f=doc.createElement('input');f.type='file';f.accept='image/png,image/jpeg';l.append('Logotipo opcional',f);raiz.append(l);
    const status=doc.createElement('p');status.setAttribute('role','status');
    const salvar=doc.createElement('button');salvar.type='button';salvar.textContent='Salvar identificação profissional';
    let geracaoImagem=0;
    f.onchange=async()=>{
      const ciclo=++geracaoImagem;
      const arquivo=f.files?.[0];if(!arquivo)return;
      if(arquivo.size>2_000_000){status.textContent='Imagem acima de 2 MB.';return;}
      /** @type {ImageBitmap|HTMLImageElement|null} */ let imagem=null;
      let url='';
      try{
        if(!dimensoesImagem(new Uint8Array(await arquivo.arrayBuffer())))throw Error('IMAGEM_INVALIDA');
        if(ciclo!==geracaoImagem||!raiz.contains(f))return;
        if(typeof createImageBitmap==='function')try{imagem=await createImageBitmap(arquivo);}catch{/* Usa o decodificador local abaixo. */}
        if(!imagem){
          const local=doc.createElement('img');url=URL.createObjectURL(arquivo);
          await new Promise((resolve,reject)=>{local.onload=resolve;local.onerror=reject;local.src=url;});imagem=local;
        }
        if(ciclo!==geracaoImagem||!raiz.contains(f))return;
        if(imagem.width<=0||imagem.height<=0||imagem.width*imagem.height>LIMITE_PIXELS)throw Error('IMAGEM_INVALIDA');
        const canvas=doc.createElement('canvas');canvas.width=160;canvas.height=80;
        const ctx=canvas.getContext('2d');if(!ctx)throw Error();
        ctx.fillStyle='white';ctx.fillRect(0,0,160,80);
        const escala=Math.min(160/imagem.width,80/imagem.height),w=imagem.width*escala,h=imagem.height*escala;
        ctx.drawImage(imagem,(160-w)/2,(80-h)/2,w,h);p.logo=canvas.toDataURL('image/jpeg',0.8).split(',')[1];
        atualizarPrevia();status.textContent='Logotipo preparado. Salve para confirmar.';
      }catch{if(ciclo===geracaoImagem)status.textContent='Não foi possível ler a imagem. Use PNG ou JPEG válido, de até 2 MB e 16 megapixels.';}finally{if(imagem&&'close' in imagem)imagem.close();if(url)URL.revokeObjectURL(url);}
    };
    const remover=doc.createElement('button');remover.type='button';remover.className='secundario';remover.textContent='Remover logotipo';remover.onclick=()=>{geracaoImagem++;p.logo='';f.value='';atualizarPrevia();status.textContent='Logotipo removido da edição.';};
    salvar.onclick=async()=>{try{await cadastro.salvarPreferenciasRelatorio(p);status.textContent='Identificação salva.';}catch{status.textContent='Abra o cadastro local ou confira o armazenamento antes de salvar.';}};
    const acoes=doc.createElement('div');acoes.className='actions';acoes.append(remover,salvar);raiz.append(previa,acoes,status);
  };
  return {atualizar};
}
module.exports={iniciarProfissional};
