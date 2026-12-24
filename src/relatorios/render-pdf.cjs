
// @ts-check
'use strict';
const {indicesGrafico}=require('../longitudinal/amostragem.cjs');
const {COR_RELATORIO,tintaPdf}=require('../preferencias/identidade-visual.cjs');

const fonteUnicode=require('./recurso-fonte.cjs');
// PDF 1.4 com fontes padrão e codificação WinAnsi. O conteúdo é gerado localmente.
// As coordenadas são em pontos A4 e cada página recebe cabeçalho e rodapé.
// WinAnsi tem lacunas. Símbolos científicos conhecidos recebem equivalentes legíveis;
// caracteres sem glifo recebem notação explícita, nunca interrogação silenciosa.
const extras=new Map([['€',128],['‚',130],['ƒ',131],['„',132],['…',133],['†',134],['‡',135],['ˆ',136],['‰',137],['Š',138],['‹',139],['Œ',140],['Ž',142],['‘',145],['’',146],['“',147],['”',148],['•',149],['–',150],['—',151],['˜',152],['™',153],['š',154],['›',155],['œ',156],['ž',158],['Ÿ',159]]);
const substitutos=new Map([['→','->'],['←','<-'],['₂','2'],['₀','0'],['≤','<='],['≥','>='],['−','-'],['×','x'],['✓','OK'],['\t',' ']]);
/** Normaliza antes de medir a largura; fallback explícito para Unicode não suportado. @param {string} texto */
function textoImprimivel(texto){return Array.from(texto.normalize('NFC').replace(/\r\n?|\u2028|\u2029/g,'\n'),c=>{
  if(substitutos.has(c))return substitutos.get(c);
  const n=c.codePointAt(0)||0;
  if(extras.has(c)||(n>=32&&n<=126)||(n>=160&&n<=255)||c==='\n'||c==='\r')return c;
  return '[U+'+n.toString(16).toUpperCase().padStart(4,'0')+']';
}).join('');}
/** Escapa texto para strings PDF WinAnsi. @param {string} texto */
function escapar(texto){return Array.from(textoImprimivel(texto),c=>{
    const n=extras.get(c)??c.codePointAt(0)??63;
    if(n===40||n===41||n===92)return '\\'+String.fromCharCode(n);
    if(n<32||n>126)return '\\'+n.toString(8).padStart(3,'0');
    return String.fromCharCode(n);
  }).join('');}
/** Quebra linhas longas inclusive palavras sem espaços. @param {string} texto @param {number} limite */
function quebrar(texto,limite){
  const linhas=[];
  for(const par of texto.split(/\r?\n/)){
    let restante=par;
    while(restante.length>limite){let n=restante.lastIndexOf(' ',limite);if(n<limite/2)n=limite;
      linhas.push(restante.slice(0,n));restante=restante.slice(n).trimStart();}
    linhas.push(restante);
  }
  return linhas;
}
/** Estima a largura de cada caractere em Helvetica com margem conservadora.
 * A normalização permite tratar caracteres portugueses como sua letra base.
 * @param {string} c */
function larguraGlifo(c){
  const base=c.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  if(/^\s$/.test(base))return .4;
  if(/^[ilI.,:;!|'`-]$/.test(base))return .42;
  if(/^[MWmw@%]$/.test(base))return 1.1;
  if(/^[A-Z]$/.test(base))return .85;
  if(/^[a-z0-9]$/.test(base))return .7;
  return 1.1;
}
// Métricas padrão WinAnsi de Helvetica/Helvetica-Bold (milésimos de em).
// A medida conservadora considera também o fallback Unicode e uma margem de segurança.
const METRICAS_HELVETICA=Object.freeze([
  1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,1000,
  278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,
  1015,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,
  333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,350,
  556,350,278,556,500,1000,556,556,333,1000,667,333,1000,350,611,350,350,278,278,500,500,350,556,1000,333,1000,556,333,944,350,500,667,
  278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,
  722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,
  556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]);
/** @param {string} c */
function larguraCompacta(c){
  const n=extras.get(c)??c.codePointAt(0)??0;
  const glifo=(/** @type {Record<string,number>} */(fonteUnicode.glifos))[String(c.codePointAt(0))];
  const cid=fonteUnicode.larguras[glifo]??0;
  return Math.max((METRICAS_HELVETICA[n]??1000)/1000,cid/1000)*1.05;
}
/** Quebra pela largura dos glifos visíveis, mantendo cada caractere original
 * junto do seu equivalente visual (inclusive tokens [U+...]).
 * @param {string} texto @param {number} pontos @param {number} tamanho @param {boolean} [compacto] */
function quebrarOriginal(texto,pontos,tamanho,compacto=false){
  const linhas=[];
  for(const par of texto.normalize('NFC').replace(/\r\n?|\u2028|\u2029/g,'\n').split('\n')){
    const chars=Array.from(par);let inicio=0;
    while(inicio<chars.length){
      let largura=0,n=inicio,espaco=-1;
      while(n<chars.length){
        const w=Array.from(textoImprimivel(chars[n])).reduce((a,c)=>a+(compacto?larguraCompacta(c):larguraGlifo(c))*tamanho,0);
        if(n>inicio&&largura+w>pontos)break;
        largura+=w;if(chars[n]===' ')espaco=n;n++;
      }
      if(n<chars.length&&espaco>inicio+(n-inicio)/2)n=espaco;
      linhas.push(chars.slice(inicio,n).join(''));inicio=n;while(chars[inicio]===' ')inicio++;
    }
    if(!par)linhas.push('');
  }
  return linhas;
}
/** Versão pública de medição, preserva a apresentação WinAnsi. @param {string} texto @param {number} pontos @param {number} tamanho */
function quebrarPontos(texto,pontos,tamanho){return quebrarOriginal(texto,pontos,tamanho).map(textoImprimivel);}
/** Codifica texto original em UTF-16BE para /ActualText. Não incorpora fontes.
 * @param {string} texto */
function textoRealHex(texto){let hex='FEFF';for(let i=0;i<texto.length;i++)hex+=texto.charCodeAt(i).toString(16).padStart(4,'0').toUpperCase();return hex;}
/** @typedef {{cabecalho:string[],linhas:string[][],pesos?:number[],alinhar?:number[],barras?:Array<number|null>,colunaEstado?:number,estados?:Array<'bom'|'atencao'|'neutro'>}} TabelaPdf */
/** @typedef {{titulo:string,linhas:string[],serieTemporal?:{pontos:{data:string,valor:number}[],unidade:string},barras?:Array<{rotulo:string,valor:number}>,tabela?:TabelaPdf,destaque?:boolean}} SecaoPdf */
/** Gera bytes de um PDF imprimível a partir de seções e gráficos opcionais.
 * @param {{titulo:string,subtitulo:string,indicadores?:Array<{rotulo:string,valor:string}>,compacto?:boolean,rodape?:string,secoes:SecaoPdf[]}} dados
 * @param {{nome:string,cref:string,estabelecimento:string,contato:string,cor:string,logo:string}} profissional
 */
function gerar(dados,profissional){
  /** @type {string[][]} */ const paginas=[];
  /** @type {string[]} */ let comandos=[];let y=0;
  /** @type {Map<number,number>} */ const glifosUsados=new Map();
  /** @param {string} texto @param {number} largura @param {number} tamanho */
  const quebrarRel=(texto,largura,tamanho)=>quebrarOriginal(texto,largura,tamanho,!!dados.compacto);
  const cor=/^#[0-9a-fA-F]{6}$/.test(profissional.cor)?profissional.cor:COR_RELATORIO;
  const rgb=[1,3,5].map(i=>parseInt(cor.slice(i,i+2),16)/255).join(' ');
  /** @param {string} t @param {number} x @param {number} pos @param {number} tamanho @param {boolean} [negrito] @param {string} [tinta] */
  function escrever(t,x,pos,tamanho,negrito=false,tinta=tintaPdf.texto){
    // Fonte local CID preserva visualmente símbolos fora do WinAnsi.
    // Um caractere ausente continua com o fallback explícito já existente.
    if(textoImprimivel(t)!==t&&Array.from(t).every(c=>Object.hasOwn(fonteUnicode.glifos,String(c.codePointAt(0))))){
      const codigos=Array.from(t,c=>{const cp=c.codePointAt(0)||0,gid=(/** @type {Record<string,number>} */(fonteUnicode.glifos))[String(cp)];glifosUsados.set(gid,cp);return gid.toString(16).padStart(4,'0');}).join('').toUpperCase();
      comandos.push(`BT /F3 ${tamanho} Tf ${tinta} rg 1 0 0 1 ${x} ${pos} Tm <${codigos}> Tj ET`);
      return;
    }
    const comando=`BT /F${negrito?2:1} ${tamanho} Tf ${tinta} rg 1 0 0 1 ${x} ${pos} Tm (${escapar(t)}) Tj ET`;
    // A aparência continua legível com fontes padrão; leitores compatíveis extraem o Unicode original.
    comandos.push(textoImprimivel(t)!==t?`/Span << /ActualText <${textoRealHex(t)}> >> BDC ${comando} EMC`:comando);
  }
  /** Evita que cabeçalhos extremos ocupem toda a área útil. @param {string[]} linhas @param {number} max */
  function limitarCabecalho(linhas,max){return linhas.length>max?[...linhas.slice(0,max-1),'[Cabeçalho abreviado]']:linhas;}
  // Cabeçalho institucional e faixa de identificação: composição vetorial offline,
  // inspirada no padrão EvoluFísico2, sem dependência de impressão do navegador.
  function pagina(){
    if(comandos.length)paginas.push(comandos);
    comandos=[`${rgb} rg 36 786 523 4 re f`];y=765;
    if(dados.compacto&&paginas.length){
      escrever('EvoluForce · Continuação',36,y,10,true);y-=16;
      for(const l of limitarCabecalho(quebrarRel(dados.subtitulo,455,9),3)){escrever(l,36,y,9);y-=12;}
      y=Math.min(y-10,profissional.logo?730:765);return;
    }
    const largura=profissional.logo?455:515;
    for(const l of limitarCabecalho(quebrarRel(profissional.estabelecimento||'EVOLUFORCE',largura,11),3)){escrever(l,36,y,11,true);y-=15;}
    for(const l of limitarCabecalho(quebrarRel([profissional.nome?'Avaliador: '+profissional.nome:'',profissional.cref,profissional.contato].filter(Boolean).join(' · '),largura,9),12)){if(l){escrever(l,36,y,9);y-=12;}}
    y=Math.min(y-8,profissional.logo?730:765);
    for(const l of limitarCabecalho(quebrarRel(dados.titulo,515,16),3)){escrever(l,36,y,16,true);y-=21;}
    const identificacao=limitarCabecalho(quebrarRel(dados.subtitulo,499,10),8),h=identificacao.length*14+12;
    comandos.push(`${tintaPdf.fundo} rg 36 ${y-h} 523 ${h} re f`,`${rgb} rg 36 ${y-h} 3 ${h} re f`);
    identificacao.forEach((l,i)=>escrever(l,46,y-14-i*14,10,true));y-=h+18;
  }
  /** @param {number} h */
  function espaco(h){if(y-h<55)pagina();}
  pagina();
  // Indicadores textuais mantêm a unidade e a ausência explícitas, sem cores clínicas inventadas.
  const indicadores=dados.indicadores||[];
  for(let i=0;i<indicadores.length;i+=3){
    const cards=indicadores.slice(i,i+3),w=(523-16)/3;
    const linhas=cards.map(c=>({r:quebrarRel(c.rotulo,w-20,9),v:quebrarRel(c.valor,w-20,14)}));
    const h=Math.max(58,...linhas.map(c=>c.r.length*12+c.v.length*18+20));espaco(h+8);
    linhas.forEach((c,j)=>{const x=36+j*(w+8);comandos.push(`${tintaPdf.elemento} rg ${x} ${y-h} ${w} ${h} re f`,`${tintaPdf.borda} RG ${x} ${y-h} ${w} ${h} re S`,`${rgb} rg ${x} ${y-h} 3 ${h} re f`);c.r.forEach((l,k)=>escrever(l,x+10,y-15-k*12,9));c.v.forEach((l,k)=>escrever(l,x+10,y-20-c.r.length*12-k*18,14,true));});y-=h+14;
  }
  for(const s of dados.secoes){
    const titulos=quebrarRel(s.titulo,515,12);
    espaco(Math.min(150,titulos.length*17+36));
    for(const titulo of titulos){espaco(22);comandos.push(`${tintaPdf.secao} rg 36 ${y-17} 523 22 re f`,`${rgb} rg 36 ${y-17} 3 22 re f`);escrever(titulo,45,y-9,12,true);y-=22;}
    y-=10;
    const partesDestaque=s.destaque?s.linhas.flatMap(l=>quebrarRel(l,499,10)):[];
    if(s.destaque&&partesDestaque.length<=22){
      const h=partesDestaque.length*13+16;espaco(h);
      comandos.push(`${tintaPdf.fundo} rg 36 ${y-h} 523 ${h} re f`,`${rgb} rg 36 ${y-h} 3 ${h} re f`);
      partesDestaque.forEach((l,i)=>escrever(l,46,y-13-i*13,10));y-=h;
    }
    for(const l of (s.destaque&&partesDestaque.length<=22?[]:s.linhas))for(const parte of quebrarRel(l,515,10)){
      if(y-13<55){pagina();for(const cab of limitarCabecalho(quebrarRel('Continuação · '+s.titulo,515,10),3)){escrever(cab,36,y,10,true);y-=13;}y-=5;}
      escrever(parte,38,y,10);y-=13;
    }
    // Mantém o painel gráfico HOM35, usando datas reais e não ordem de registro.
    if(s.serieTemporal?.pontos.length){
      const {pontos,unidade}=s.serieTemporal;
      espaco(150);
      const valores=pontos.map(p=>p.valor),datas=pontos.map(p=>Date.parse(p.data));
      let min=Infinity,max=-Infinity,a=Infinity,b=-Infinity;
      for(let i=0;i<pontos.length;i++){min=Math.min(min,valores[i]);max=Math.max(max,valores[i]);a=Math.min(a,datas[i]);b=Math.max(b,datas[i]);}
      const indices=indicesGrafico(pontos);
      const x=(/** @type {number} */ i)=>a===b?297:86+(datas[i]-a)/(b-a)*451;
      const escala=Math.max(Math.abs(min),Math.abs(max),1);
      const yv=(/** @type {number} */ v)=>max===min?y-66:y-105+(v/escala-min/escala)/(max/escala-min/escala)*75;
      comandos.push(`${tintaPdf.elemento} rg 36 ${y-132} 523 142 re f`,`${tintaPdf.borda} RG 36 ${y-132} 523 142 re S`);
      escrever('Série temporal ('+unidade+')',46,y-8,10,true);
      for(const dy of [30,68,105])comandos.push(`${tintaPdf.separador} RG 86 ${y-dy} m 537 ${y-dy} l S`);
      // Não conecta pontos que compartilham a mesma data; preserva a regra de comparação.
      if(new Set(datas).size===datas.length&&pontos.length>1)comandos.push(`${rgb} RG `+indices.map((i,j)=>x(i).toFixed(2)+' '+yv(pontos[i].valor).toFixed(2)+' '+(j?'l':'m')).join(' ')+' S');
      indices.forEach(i=>{comandos.push(`${rgb} rg ${(x(i)-2).toFixed(2)} ${(yv(pontos[i].valor)-2).toFixed(2)} 4 4 re f`);});
      if(indices.length<pontos.length)escrever('Amostra visual: '+indices.length+' / '+pontos.length,378,y-8,8);
      escrever(String(max),42,yv(max)+2,8);
      if(min!==max)escrever(String(min),42,yv(min)+2,8);
      escrever(pontos[0].data,86,y-121,8);
      if(a!==b)escrever(pontos[pontos.length-1].data,490,y-121,8);
      y-=150;
    }
    // Tabelas com quebra por largura real, sem truncar células. Repetir cabeçalho ao paginar.
    if(s.tabela&&s.tabela.cabecalho.length>=2&&s.tabela.cabecalho.length<=6){
      const tabela=s.tabela,cols=tabela.cabecalho.length, pesos=tabela.pesos?.length===cols&&tabela.pesos.every(p=>p>0)&&Math.abs(tabela.pesos.reduce((a,b)=>a+b,0)-1)<.0001?tabela.pesos:cols===2?[.65,.35]:cols===3?[.46,.27,.27]:cols===4?[.36,.22,.22,.20]:cols===5?[.32,.17,.17,.17,.17]:[.25,.15,.15,.15,.15,.15];
      const larguras=pesos.map(p=>523*p),xs=larguras.map((_,i)=>36+larguras.slice(0,i).reduce((a,b)=>a+b,0));
      const cab=tabela.cabecalho.map((t,i)=>quebrarRel(t,larguras[i]-12,9));
      const alturaCab=Math.max(...cab.map(l=>l.length))*12+10;
      function cabecalho(){
        espaco(alturaCab+18);
        comandos.push(`${tintaPdf.secao} rg 36 ${y-alturaCab} 523 ${alturaCab} re f`);
        cab.forEach((ls,i)=>ls.forEach((l,j)=>escrever(l,xs[i]+6,y-12-j*12,9,true)));
        y-=alturaCab;
      }
      cabecalho();
      for(const [ri,linha] of s.tabela.linhas.entries()){
        const celulas=cab.map((_,i)=>quebrarRel(linha[i]??'',larguras[i]-12,9));
        const total=Math.max(...celulas.map(l=>l.length));
        // Linhas comuns não separam o nome do teste de seus valores entre páginas.
        const percentual=tabela.barras?.[ri];
        const temBarra=typeof percentual==='number'&&Number.isFinite(percentual)&&percentual>=0&&percentual<=100;
        const reserva=temBarra&&total<2?10:0;
        const estado=tabela.estados?.[ri],tinta=estado==='bom'?tintaPdf.sucesso:estado==='atencao'?tintaPdf.alerta:tintaPdf.texto;
        const alturaTotal=total*12+8+reserva;
        if(alturaTotal<=360&&y-alturaTotal<55){pagina();cabecalho();}
        let inicio=0;
        while(inicio<total){
          if(y-22-reserva<55){pagina();cabecalho();}
          const quantidade=Math.min(total-inicio,Math.max(1,Math.floor((y-65-reserva)/12)));
          const altura=quantidade*12+8+(inicio+quantidade===total?reserva:0);
          if(ri%2===1)comandos.push(`${tintaPdf.elemento} rg 36 ${y-altura} 523 ${altura} re f`);
          celulas.forEach((ls,i)=>ls.slice(inicio,inicio+quantidade).forEach((l,j)=>{
            const medida=Array.from(textoImprimivel(l)).reduce((a,c)=>a+(dados.compacto?larguraCompacta(c):larguraGlifo(c))*9,0);
            const x=tabela.alinhar?.includes(i)?Math.max(xs[i]+6,xs[i]+larguras[i]-6-medida):xs[i]+6;
            escrever(l,x,y-12-j*12,9,i===tabela.colunaEstado,i===tabela.colunaEstado?tinta:undefined);
          }));
          if(temBarra&&inicio+quantidade===total){const bx=xs[cols-1]+6,bw=larguras[cols-1]-12,by=inicio===0?Math.max(y-altura+4,y-25):y-altura+4;comandos.push(`${tintaPdf.secao} rg ${bx} ${by} ${bw} 5 re f`,`${estado==='neutro'?rgb:tinta} rg ${bx} ${by} ${(bw*percentual/100).toFixed(2)} 5 re f`);}
          comandos.push(`${tintaPdf.borda} RG 36 ${y-altura} m 559 ${y-altura} l S`);
          y-=altura;inicio+=quantidade;
          if(inicio<total){pagina();cabecalho();}
        }
      }
      y-=8;
    }
    // Barras independentes: não ligamos testes de unidades diferentes por uma linha.
    for(const barra of s.barras||[]){
      if(!Number.isFinite(barra.valor)||barra.valor<0||barra.valor>100)continue;
      const rotulos=quebrarRel(barra.rotulo,515,9);espaco(rotulos.length*12+22);
      for(const rotulo of rotulos){espaco(12);escrever(rotulo,38,y,9);y-=12;}espaco(22);
      comandos.push(`${tintaPdf.secao} rg 38 ${y-8} 440 8 re f`);
      comandos.push(`${rgb} rg 38 ${y-8} ${(440*barra.valor/100).toFixed(2)} 8 re f`);
      escrever(barra.valor.toLocaleString('pt-BR')+'%',488,y-7,9,true);y-=20;
    }
    y-=10;
  }
  if(comandos.length)paginas.push(comandos);
  paginas.forEach((p,i)=>{comandos=p;comandos.push(`${tintaPdf.borda} RG 36 44 m 559 44 l S`);escrever(dados.rodape?(quebrarRel(dados.rodape,405,9)[0]+(quebrarRel(dados.rodape,405,9).length>1?'…':'')):'EvoluForce',36,28,9);escrever('Página '+(i+1)+' de '+paginas.length,478,28,9);});
  const objetos=['','', '/Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding',
    '/Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding'];
  let fonteId=0;
  if(glifosUsados.size){
    // A fonte é compactada na geração do recurso, não a cada PDF.
    // ASCII85 mantém os offsets do PDF em bytes ASCII; FlateDecode recupera o TTF original.
    const compactado=fonteUnicode.dadosCompactados;
    const arquivo=objetos.length+1;
    objetos.push(`<< /Length ${compactado.length} /Length1 ${fonteUnicode.tamanhoOriginal} /Filter [/ASCII85Decode /FlateDecode] >>\nstream\n${compactado}\nendstream`);
    const descriptor=objetos.length+1;
    objetos.push(`<< /Type /FontDescriptor /FontName /EvoluForceUnicode /Flags 32 /FontBBox [-1021 -463 1793 1233] /ItalicAngle 0 /Ascent 928 /Descent -236 /CapHeight 729 /StemV 80 /FontFile2 ${arquivo} 0 R >>`);
    const cid=objetos.length+1;
    const larguras=[...glifosUsados.keys()].sort((a,b)=>a-b).map(g=>`${g} [${fonteUnicode.larguras[g]??1000}]`).join(' ');
    objetos.push(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /EvoluForceUnicode /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${descriptor} 0 R /CIDToGIDMap /Identity /DW 1000 /W [${larguras}] >>`);
    const cmap=objetos.length+1,pares=[...glifosUsados].sort((a,b)=>a[0]-b[0]);
    const grupos=[];for(let i=0;i<pares.length;i+=100){const parte=pares.slice(i,i+100);grupos.push(`${parte.length} beginbfchar\n${parte.map(([g,cp])=>`<${g.toString(16).padStart(4,'0')}> <${String.fromCodePoint(cp).split('').map(c=>c.charCodeAt(0).toString(16).padStart(4,'0')).join('')}>`).join('\n')}\nendbfchar`);}
    const mapa=`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /EvoluForceUnicode def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${grupos.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
    objetos.push(`<< /Length ${mapa.length} >>\nstream\n${mapa}\nendstream`);
    fonteId=objetos.length+1;
    objetos.push(`<< /Type /Font /Subtype /Type0 /BaseFont /EvoluForceUnicode /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${cmap} 0 R >>`);
  }
  let imagemId=0;
  if(profissional.logo && /^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(profissional.logo)){
    const hex=Array.from(atob(profissional.logo),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')+'>';
    imagemId=objetos.length+1;
    objetos.push(`<< /Type /XObject /Subtype /Image /Width 160 /Height 80 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${hex.length} >>\nstream\n${hex}\nendstream`);
  }
  const refs=[];
  for(const p of paginas){
    if(imagemId)p.push('q 48 0 0 24 510 750 cm /Im1 Do Q');
    const stream=p.join('\n')+'\n',sid=objetos.length+1;
    objetos.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
    const pid=objetos.length+1;refs.push(pid);
    objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R ${fonteId?'/F3 '+fonteId+' 0 R':''} >> ${imagemId?'/XObject << /Im1 '+imagemId+' 0 R >>':''} >> /Contents ${sid} 0 R >>`);
  }
  objetos[0]='<< /Type /Catalog /Pages 2 0 R >>';
  objetos[1]=`<< /Type /Pages /Count ${refs.length} /Kids [${refs.map(n=>n+' 0 R').join(' ')}] >>`;
  // Todos os objetos são ASCII após o escape, portanto offsets equivalem a bytes.
  // O PDF leva consigo o aviso da licença da fonte incorporada.
  const avisoFonte=fonteId?fonteUnicode.licenca.split('\n').map(l=>'% '+l.replace(/[^\x20-\x7E]/g,' ')).join('\n')+'\n':'';
  let saida='%PDF-1.4\n'+avisoFonte;const offsets=[0];
  objetos.forEach((o,i)=>{offsets.push(saida.length);saida+=`${i+1} 0 obj\n${o.startsWith('<<')?o:'<< '+o+' >>'}\nendobj\n`;});
  const inicio=saida.length;saida+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
  for(const off of offsets.slice(1))saida+=String(off).padStart(10,'0')+' 00000 n \n';
  saida+=`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${inicio}\n%%EOF\n`;
  return new TextEncoder().encode(saida);
}
module.exports={gerar,quebrar,quebrarPontos,escapar,textoImprimivel,quebrarOriginal,textoRealHex};
