// @ts-check
'use strict';
const {amostra}=require('../longitudinal/apresentacao.cjs');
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
  if(/^[ilI.,:;!|\'`-]$/.test(base))return .42;
  if(/^[MWmw@%]$/.test(base))return 1.1;
  if(/^[A-Z]$/.test(base))return .85;
  if(/^[a-z0-9]$/.test(base))return .7;
  return 1.1;
}
/** Quebra pela largura dos glifos visíveis, mantendo cada caractere original
 * junto do seu equivalente visual (inclusive tokens [U+...]).
 * @param {string} texto @param {number} pontos @param {number} tamanho */
function quebrarOriginal(texto,pontos,tamanho){
  const linhas=[];
  for(const par of texto.normalize('NFC').replace(/\r\n?|\u2028|\u2029/g,'\n').split('\n')){
    const chars=Array.from(par);let inicio=0;
    while(inicio<chars.length){
      let largura=0,n=inicio,espaco=-1;
      while(n<chars.length){
        const w=Array.from(textoImprimivel(chars[n])).reduce((a,c)=>a+larguraGlifo(c)*tamanho,0);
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
/** Gera bytes de um PDF imprimível a partir de seções e gráficos opcionais.
 * @param {{titulo:string,subtitulo:string,secoes:Array<{titulo:string,linhas:string[],grafico?:number[],barras?:Array<{rotulo:string,valor:number}>}>}} dados
 * @param {import('./preferencias.cjs').Preferencias} profissional
 */
function gerar(dados,profissional){
  /** @type {string[][]} */ const paginas=[];
  /** @type {string[]} */ let comandos=[];let y=0;
  /** @type {Map<number,number>} */ const glifosUsados=new Map();
  const cor=/^#[0-9a-fA-F]{6}$/.test(profissional.cor)?profissional.cor:'#17568c';
  const rgb=[1,3,5].map(i=>parseInt(cor.slice(i,i+2),16)/255).join(' ');
  /** @param {string} t @param {number} x @param {number} pos @param {number} tamanho @param {boolean} [negrito] */
  function escrever(t,x,pos,tamanho,negrito=false){
    // Fonte local CID preserva visualmente símbolos fora do WinAnsi.
    // Um caractere ausente continua com o fallback explícito já existente.
    if(textoImprimivel(t)!==t&&Array.from(t).every(c=>Object.hasOwn(fonteUnicode.glifos,String(c.codePointAt(0))))){
      const codigos=Array.from(t,c=>{const cp=c.codePointAt(0)||0,gid=(/** @type {Record<string,number>} */(fonteUnicode.glifos))[String(cp)];glifosUsados.set(gid,cp);return gid.toString(16).padStart(4,'0');}).join('').toUpperCase();
      comandos.push(`BT /F3 ${tamanho} Tf 0.12 0.17 0.22 rg 1 0 0 1 ${x} ${pos} Tm <${codigos}> Tj ET`);
      return;
    }
    const comando=`BT /F${negrito?2:1} ${tamanho} Tf 0.12 0.17 0.22 rg 1 0 0 1 ${x} ${pos} Tm (${escapar(t)}) Tj ET`;
    // A aparência continua legível com fontes padrão; leitores compatíveis extraem o Unicode original.
    comandos.push(textoImprimivel(t)!==t?`/Span << /ActualText <${textoRealHex(t)}> >> BDC ${comando} EMC`:comando);
  }
  /** Evita que cabeçalhos extremos ocupem toda a área útil. @param {string[]} linhas @param {number} max */
  function limitarCabecalho(linhas,max){return linhas.length>max?[...linhas.slice(0,max-1),'[Cabeçalho abreviado]']:linhas;}
  function pagina(){
    if(comandos.length)paginas.push(comandos);
    comandos=[`${rgb} rg 36 790 523 16 re f`];y=765;
    for(const l of limitarCabecalho(quebrarOriginal(dados.titulo,515,16),3)){escrever(l,36,y,16,true);y-=21;}
    for(const l of limitarCabecalho(quebrarOriginal([profissional.nome,profissional.cref,profissional.estabelecimento,profissional.contato].filter(Boolean).join(' · ')||'Profissional não informado',profissional.logo?460:515,9),12)){escrever(l,36,y,9);y-=12;}
    for(const l of limitarCabecalho(quebrarOriginal(dados.subtitulo,profissional.logo?460:515,9),8)){escrever(l,36,y,9);y-=12;}
    y-=12;
  }
  /** @param {number} h */
  function espaco(h){if(y-h<55)pagina();}
  pagina();
  for(const s of dados.secoes){
    const titulos=quebrarOriginal(s.titulo,515,12);
    espaco(Math.min(90,titulos.length*15+28));
    for(const titulo of titulos){espaco(15);escrever(titulo,36,y,12,true);y-=15;}
    y-=4;
    for(const l of s.linhas)for(const parte of quebrarOriginal(l,515,10)){
      if(y-13<55){pagina();for(const cab of limitarCabecalho(quebrarOriginal('Continuação · '+s.titulo,515,10),3)){escrever(cab,36,y,10,true);y-=13;}y-=5;}
      escrever(parte,38,y,10);y-=13;
    }
    if(s.grafico?.length&&s.grafico.every(Number.isFinite)){
      espaco(85);
      const valores=amostra(s.grafico,40),escala=Math.max(...valores.map(Math.abs))||1,normalizados=valores.map(v=>v/escala),min=Math.min(...normalizados),max=Math.max(...normalizados);
      // Normalizar antes da subtração evita Infinity quando os extremos têm sinais opostos.
      const proporcao=(/** @type {number} */ i)=>max===min?0.5:(normalizados[i]-min)/(max-min);
      comandos.push('0.75 0.78 0.81 RG 36 '+(y-60)+' m 555 '+(y-60)+' l S');
      const coords=valores.map((v,i)=>[40+i*505/Math.max(1,valores.length-1),y-52+proporcao(i)*42]);
      if(coords.length>1)comandos.push(`${rgb} RG `+coords.map(([x,p],i)=>`${x.toFixed(2)} ${p.toFixed(2)} ${i?'l':'m'}`).join(' ')+' S');
      valores.forEach((v,i)=>{
        const x=40+i*(505/Math.max(1,valores.length-1)),py=y-52+proporcao(i)*42;
        comandos.push(`${rgb} rg ${x.toFixed(2)} ${py.toFixed(2)} 4 4 re f`);
      });
      y-=70;
    }
    // Barras independentes: não ligamos testes de unidades diferentes por uma linha.
    for(const barra of s.barras||[]){
      if(!Number.isFinite(barra.valor)||barra.valor<0||barra.valor>100)continue;
      const rotulos=quebrarOriginal(barra.rotulo,515,9);espaco(rotulos.length*12+22);
      for(const rotulo of rotulos){espaco(12);escrever(rotulo,38,y,9);y-=12;}espaco(22);
      comandos.push(`0.89 0.92 0.94 rg 38 ${y-8} 440 8 re f`);
      comandos.push(`${rgb} rg 38 ${y-8} ${(440*barra.valor/100).toFixed(2)} 8 re f`);
      escrever(barra.valor.toLocaleString('pt-BR')+'%',488,y-7,9,true);y-=20;
    }
    y-=10;
  }
  if(comandos.length)paginas.push(comandos);
  paginas.forEach((p,i)=>{comandos=p;escrever('EvoluForce · '+(i+1)+' / '+paginas.length,36,28,9);});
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
    const larguras=[...glifosUsados.keys()].sort((a,b)=>a-b).map(g=>`${g} [${(/** @type {Record<string,number>} */(fonteUnicode.larguras))[String(g)]??1000}]`).join(' ');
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
    if(imagemId)p.push('q 48 0 0 24 510 752 cm /Im1 Do Q');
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
