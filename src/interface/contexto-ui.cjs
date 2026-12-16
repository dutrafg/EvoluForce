// @ts-check
'use strict';
const {REGIOES,VISTAS,LADOS,TIPOS,POSTURA,TIPOS_RESPOSTA}=require('../contexto.cjs');
/** @typedef {import('../contexto.cjs').Contexto} Contexto */

/** Mostra os registros descritivos sem interpretar localização como diagnóstico.
 * @param {HTMLElement} raiz @param {number} etapa @param {Contexto} c
 * @param {()=>string} novoId @param {()=>void} alterou @param {()=>void} renderizar
 */
function montarContexto(raiz,etapa,c,novoId,alterou,renderizar){
  const doc=raiz.ownerDocument;
  /** Cria controles associados a rótulos visíveis. */
  /** @param {string} nome @param {readonly string[]} valores @param {string} atual @param {(v:string)=>void} definir */
  function lista(nome,valores,atual,definir){
    const l=doc.createElement('label'),s=doc.createElement('select');
    s.setAttribute('aria-label',nome);
    for(const v of valores)s.append(new Option(v,v,false,v===atual));
    s.addEventListener('change',()=>{definir(s.value);alterou();});
    l.append(nome,s);raiz.append(l);return s;
  }
  /** @param {string} nome @param {string} atual @param {(v:string)=>void} definir */
  function texto(nome,atual,definir){
    const l=doc.createElement('label'),i=doc.createElement('input');
    i.maxLength=500;i.value=atual;i.addEventListener('input',()=>{definir(i.value);alterou();});
    l.append(nome,i);raiz.append(l);
  }
  /** @param {string} nome @param {()=>void} acao */
  function botao(nome,acao){
    const b=doc.createElement('button');b.type='button';b.className='secundario';b.textContent=nome;
    b.addEventListener('click',acao);raiz.append(b);
  }
  if(etapa===11){
    const aviso=doc.createElement('p');aviso.textContent='Selecione uma região no desenho ou na lista. A intensidade de 0 a 10 é relatada pelo avaliado.';raiz.append(aviso);
    let regiao=REGIOES[0],vista=VISTAS[0],lado=LADOS[0],tipo=TIPOS[0],intensidade='',observacao='';
    const desenho=doc.createElementNS('http://www.w3.org/2000/svg','svg');
    desenho.setAttribute('viewBox','0 0 160 300');desenho.setAttribute('role','img');desenho.setAttribute('aria-label','Mapa corporal esquemático. Use a lista de regiões para seleção por teclado.');
    desenho.setAttribute('class','mapa-corporal');
    const base=doc.createElementNS(desenho.namespaceURI,'path');
    base.setAttribute('d','M80 12 C58 12 59 42 70 51 L68 58 L44 66 L30 119 L19 165 L31 170 L49 128 L57 100 L59 150 L56 178 L60 224 L57 268 L47 282 L69 282 L75 230 L80 187 L85 230 L91 282 L113 282 L103 268 L100 224 L104 178 L101 150 L103 100 L111 128 L129 170 L141 165 L130 119 L116 66 L92 58 L90 51 C101 42 102 12 80 12 Z');
    base.setAttribute('class','corpo-base');desenho.append(base);
    const coords=[[80,36],[49,75],[80,100],[80,130],[80,161],[39,102],[30,142],[25,165],[66,198],[64,222],[64,245],[63,266],[60,280]];
    const marcador=doc.createElementNS(desenho.namespaceURI,'circle');
    marcador.setAttribute('r','7');marcador.setAttribute('class','corpo-marcador');
    const pintar=()=>{const [x,y]=coords[REGIOES.indexOf(regiao)];marcador.setAttribute('cx',String(x));marcador.setAttribute('cy',String(y));};
    desenho.append(marcador);raiz.append(desenho);pintar();
    const seletor=lista('Região',REGIOES,regiao,v=>{regiao=v;pintar();});
    desenho.addEventListener('click',evento=>{
      if(!(evento instanceof MouseEvent))return;
      const matriz=desenho.getScreenCTM();if(!matriz)return;
      const ponto=desenho.createSVGPoint();ponto.x=evento.clientX;ponto.y=evento.clientY;const local=ponto.matrixTransform(matriz.inverse());
      const distancia=(/** @type {number} */ i)=>Math.hypot(coords[i][0]-local.x,coords[i][1]-local.y);
      let melhor=0;for(let i=1;i<coords.length;i++)if(distancia(i)<distancia(melhor))melhor=i;
      regiao=REGIOES[melhor];seletor.value=regiao;pintar();
    });
    lista('Vista',VISTAS,vista,v=>{
      vista=v;
      base.setAttribute('d',v==='lateral'?'M80 12 C60 12 59 40 74 51 L68 64 L61 103 L71 148 L68 185 L77 232 L72 275 L94 282 L97 276 L87 265 L91 223 L88 180 L96 141 L90 106 L104 123 L117 161 L130 158 L116 110 L99 68 L88 55 L91 43 L103 38 L94 24 Z':
        'M80 12 C58 12 59 42 70 51 L68 58 L44 66 L30 119 L19 165 L31 170 L49 128 L57 100 L59 150 L56 178 L60 224 L57 268 L47 282 L69 282 L75 230 L80 187 L85 230 L91 282 L113 282 L103 268 L100 224 L104 178 L101 150 L103 100 L111 128 L129 170 L141 165 L130 119 L116 66 L92 58 L90 51 C101 42 102 12 80 12 Z');
      desenho.setAttribute('aria-label','Mapa esquemático · '+v+'. Use a lista para seleção por teclado.');
    });
    lista('Lateralidade',LADOS,lado,v=>{lado=v;});
    lista('Registro',TIPOS,tipo,v=>{tipo=v;});
    texto('Intensidade relatada (0 a 10, opcional)',intensidade,v=>{intensidade=v;});
    texto('Observações',observacao,v=>{observacao=v;});
    botao('Adicionar ao mapa',()=>{
      if(intensidade!==''&&!/^(?:[0-9]|10)$/.test(intensidade)){aviso.textContent='Informe uma intensidade inteira de 0 a 10.';return;}
      if(c.marcas.length>=100)return;
      if(!c.mapaId)c.mapaId=novoId();
      c.marcas.push({regiao,vista,lado,tipo,intensidade,observacao});alterou();renderizar();
    });
    c.marcas.forEach((m,i)=>{const p=doc.createElement('p');p.textContent=[m.regiao,m.vista,m.lado,m.tipo,m.intensidade,m.observacao].filter(Boolean).join(' · ');raiz.append(p);
      botao('Remover registro '+(i+1),()=>{c.marcas.splice(i,1);if(!c.marcas.length)c.mapaId='';alterou();renderizar();});});
  }else if(etapa===12){
    let regiao=POSTURA[0],vista=VISTAS[0],lado=LADOS[0],posicao='',observacao='',limitacao='';
    lista('Região observada',POSTURA,regiao,v=>{regiao=v;});lista('Vista',VISTAS,vista,v=>{vista=v;});
    lista('Lateralidade',LADOS,lado,v=>{lado=v;});texto('Posição observada',posicao,v=>{posicao=v;});
    texto('Observação profissional',observacao,v=>{observacao=v;});texto('Limitações da observação',limitacao,v=>{limitacao=v;});
    botao('Adicionar observação postural',()=>{
      if(!posicao.trim()&&!observacao.trim()&&!limitacao.trim())return;
      if(c.postura.length>=100)return;
      if(!c.posturaId)c.posturaId=novoId();
      c.postura.push({regiao,vista,lado,posicao,observacao,limitacao});alterou();renderizar();
    });
    c.postura.forEach((m,i)=>{const p=doc.createElement('p');p.textContent=Object.values(m).filter(Boolean).join(' · ');raiz.append(p);
      botao('Remover observação '+(i+1),()=>{c.postura.splice(i,1);if(!c.postura.length)c.posturaId='';alterou();renderizar();});});
  }else{
    const aviso=doc.createElement('p');aviso.textContent='Formulários personalizados, sem validação clínica. Registre perguntas próprias.';raiz.append(aviso);
    botao('Adicionar questionário personalizado',()=>{
      if(c.questionarios.length>=30)return;
      c.questionarios.push({id:novoId(),versao:'personalizado-v1',titulo:'',respostas:[]});alterou();renderizar();
    });
    c.questionarios.forEach((q,i)=>{
      texto('Título do questionário '+(i+1),q.titulo,v=>{q.titulo=v;});
      for(const r of q.respostas){
        texto('Pergunta',r.pergunta,v=>{r.pergunta=v;});
        lista('Tipo de resposta',TIPOS_RESPOSTA,r.tipo,v=>{r.tipo=v;r.valor='';renderizar();});
        if(r.tipo==='escolha')texto('Opções separadas por |',r.opcoes,v=>{r.opcoes=v;});
        if(r.tipo==='sim-nao')lista('Resposta',['','sim','não'],r.valor,v=>{r.valor=v;});
        else if(r.tipo==='escala')lista('Escala subjetiva de 0 a 10',['',...Array.from({length:11},(_,n)=>String(n))],r.valor,v=>{r.valor=v;});
        else texto('Resposta',r.valor,v=>{r.valor=v;});
      }
      botao('Adicionar pergunta',()=>{if(q.respostas.length>=100)return;q.respostas.push({pergunta:'',tipo:'texto',opcoes:'',valor:''});alterou();renderizar();});
      botao('Remover questionário '+(i+1),()=>{c.questionarios.splice(i,1);alterou();renderizar();});
    });
  }
}
module.exports={montarContexto};
