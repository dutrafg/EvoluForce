// Servidor local da distribuição portátil. Escuta exclusivamente no loopback.
'use strict';
const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
const {join}=require('node:path');
const {existsSync}=require('node:fs');
// O pacote distribui os arquivos na raiz; aceita também o layout legado com tools/.
const raiz=existsSync(join(__dirname,'index.html'))?__dirname:join(__dirname,'..');

const arquivos=new Map([
  ['/','index.html'],['/index.html','index.html'],['/sw.js','sw.js'],
  ['/manifest.webmanifest','manifest.webmanifest'],['/icone-192.png','icone-192.png'],
  ['/icone-512.png','icone-512.png'],['/icone-maskable-512.png','icone-maskable-512.png'],
]);
const tipos={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',webmanifest:'application/manifest+json',png:'image/png'};
const endereco='127.0.0.1', porta=8765;
const servidor=createServer(async (req,res)=>{
  if(req.headers.host!==endereco+':'+porta){res.writeHead(421).end();return;}
  if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  const nome=arquivos.get((req.url||'').split('?')[0]);
  if(!nome){res.writeHead(404).end();return;}
  try{
    const bytes=await readFile(join(raiz,nome));
    res.writeHead(200,{'Content-Type':tipos[nome.split('.').at(-1)],'Content-Length':bytes.length,
      'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:bytes);
  }catch{
    res.writeHead(500).end('Arquivo da PWA indisponível. Extraia todos os arquivos na mesma pasta.');
  }
});
servidor.on('error',erro=>{
  console.error(erro.code==='EADDRINUSE'?'A porta 8765 está em uso. Preserve o mesmo endereço para acessar os dados existentes.':erro.message);
  process.exitCode=1;
});
servidor.listen(porta,endereco,()=>console.log('Abra http://127.0.0.1:8765 no navegador. Mantenha este terminal aberto.'));
