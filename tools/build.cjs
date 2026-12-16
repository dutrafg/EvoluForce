// Gera uma distribuição autocontida e um pacote PWA com recursos locais.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src');
const identidade = require('../src/nucleo/versao.cjs');
const {expandirConsultas}=require('../src/interface/layout.cjs');
/** Produção permanece bloqueada até a homologação independente. */
function validarCanal(canal = identidade.canal) {
  if (canal !== 'inspecao' || identidade.canal !== 'inspecao') throw new Error('BUILD_PRODUCAO_NAO_HOMOLOGADA');
  return canal;
}

/** Percorre os módulos em ordem estável para garantir bytes reproduzíveis. */
function arquivos(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory()
    ? arquivos(path.join(dir, e.name)) : e.name.endsWith('.cjs') ? [path.join(dir, e.name)] : []).sort();
}
/** Monta o carregador local sem dependências de rede. */
function montar(expor = false) {
  validarCanal();
  const modulos = arquivos(src).filter(f => f !== path.join(src, 'relatorios/fonte-unicode.cjs')).map(f => {
    const id = path.relative(src, f).split(path.sep).join('/');
    // A fonte original permanece no repositório; apenas o recurso comprimido é distribuído.
    const codigo = id === 'relatorios/recurso-fonte.cjs'
      ? 'module.exports = Object.freeze(' + JSON.stringify(require(f)) + ');\n'
      : fs.readFileSync(f, 'utf8');
    return JSON.stringify(id) + ': function(require, module) {\n/* EF_MODULO_INICIO:' + id + ' */\n' + codigo + '/* EF_MODULO_FIM */\n}';
  }).join(',\n');
  return `(function () {
    'use strict';
    const modulos = {${modulos}};
    const cache = Object.create(null);
    function resolver(origem, destino) {
      if (!destino.startsWith('.')) throw Error('DEPENDENCIA_EXTERNA');
      const partes = origem.split('/').slice(0,-1);
      for (const parte of destino.split('/')) {
        if (parte === '.' || !parte) continue;
        if (parte === '..') { if (!partes.length) throw Error('CAMINHO_INVALIDO'); partes.pop(); }
        else partes.push(parte);
      }
      return partes.join('/');
    }
    function carregar(id) {
      if (!Object.hasOwn(modulos,id)) throw Error('MODULO_INVALIDO:' + id);
      if (!Object.hasOwn(cache,id)) {
        const modulo = {exports:{}};
        cache[id] = modulo;
        try { modulos[id](destino => carregar(resolver(id,destino)), modulo); }
        catch (e) { delete cache[id]; throw e; }
      }
      return cache[id].exports;
    }
    ${expor ? 'window.efTeste = carregar;' : "carregar('interface/app.cjs');"}
  })();`;
}
/** Atualiza os hashes CSP para o conteúdo exato de cada distribuição. */
function html(pwa = false, teste = false) {
  let template = fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8');
  const script = montar(teste).replace(/<\/script/gi, '<\\/script');
  const hash = s => crypto.createHash('sha256').update(s).digest('base64');
  // Recusa IDs estáticos duplicados antes de gerar qualquer distribuição.
  const ids = [...template.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  if(new Set(ids).size!==ids.length) throw new Error('HTML_IDS_DUPLICADOS');
  const tema = `(function(){try{const t=localStorage.getItem('evoluforce.aparencia.v1');if(['claro','escuro','sistema'].includes(t))document.documentElement.dataset.tema=t;}catch{}})();`;
  template=template.replace('<!-- EF_TEMA -->','<script>'+tema+'</script>');
  // Mantém os tokens escuros em uma fonte única, preservando a precedência original.
  const temaEscuro = arquivo => { const tokens=fs.readFileSync(path.join(__dirname, arquivo),'utf8'); return '@media (prefers-color-scheme: dark) { :root:not([data-tema="claro"]) {\n'+tokens+'} }\n:root[data-tema="escuro"] {\n'+tokens+'}'; };
  const estilo = expandirConsultas(fs.readFileSync(path.join(__dirname, 'estilos.css'), 'utf8')).replace('/* EF_TEMA_ESCURO */',temaEscuro('tema-escuro.css')).replace('/* EF_TEMA_ESCURO_ESTADOS */',temaEscuro('tema-escuro-estados.css'));
  template = template.replace('<!-- EF_ESTILOS -->', estilo);
  const politica = "default-src 'none'; script-src 'sha256-" + hash(script) + "' 'sha256-" + hash(tema) + "'; style-src 'sha256-" + hash(estilo) +
    "'; connect-src " + (pwa || teste ? "'self'" : "'none'") + "; worker-src " + (pwa ? "'self'" : "'none'") +
    "; manifest-src " + (pwa ? "'self'" : "'none'") + "; img-src " + (pwa ? "'self' data: blob:" : "data: blob:") +
    "; object-src 'none'; base-uri 'none'; form-action 'none'";
  template = template.replace(/content="default-src[^"]*"/, 'content="' + politica + '"');
  if (pwa) template = template.replace('content="html"', 'content="pwa"').replace('</head>', '  <link rel="manifest" href="./manifest.webmanifest">\n</head>');
  // Função de substituição impede que sequências $ do recurso ASCII85 sejam interpretadas.
  return template.replace('<!-- EF_SCRIPT -->', () => '<script>' + script + '</script>');
}
/** Grava os arquivos da entrega sem timestamps no conteúdo. */
function build(canal = identidade.canal) {
  validarCanal(canal);
  const dist = path.join(root, 'dist');
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(path.join(dist, 'pwa'), { recursive: true });
  fs.writeFileSync(path.join(dist, `EvoluForce-${identidade.fase}-${identidade.revisao}-TESTE.html`), html());
  fs.writeFileSync(path.join(dist, 'pwa/index.html'), html(true));
  fs.writeFileSync(path.join(dist, 'harness.html'), html(false, true));
  for (const nome of ['manifest.webmanifest', 'icone-192.png', 'icone-512.png', 'icone-maskable-512.png']) {
    fs.copyFileSync(path.join(root, 'public', nome), path.join(dist, 'pwa', nome));
  }
  // Compartilha a política já testada com o worker gerado, sem duplicar regras.
  const politica = fs.readFileSync(path.join(src, 'pwa/politica.cjs'), 'utf8')
    .replace(/^.*module\.exports.*$/m, '');
  const worker = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
  if (!worker.includes("PREFIXO + '" + identidade.versao + "'")) throw new Error('VERSAO_WORKER_DIVERGENTE');
  fs.writeFileSync(path.join(dist, 'pwa/sw.js'), worker.replace('/* POLITICA */', politica));
}
if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && !args[0].startsWith('--canal='))) throw new Error('ARGUMENTO_BUILD_INVALIDO');
  build(args.length ? args[0].slice('--canal='.length) : identidade.canal);
}
module.exports = { build, montar, html, validarCanal };
