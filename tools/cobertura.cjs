// Mede cobertura V8 do núcleo e inclui arquivos de produção não carregados.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { fileURLToPath } = require('node:url');
const { spawnSync } = require('node:child_process');
const { mergeProcessCovs } = require('@bcoe/v8-coverage');
const v8toIstanbul = require('v8-to-istanbul');
const { createCoverageMap } = require('istanbul-lib-coverage');
const raiz = path.resolve(__dirname, '..');
const src = path.join(raiz, 'src');

/** Lista código distribuído, excluindo o catálogo de casos de teste. */
function listar(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory()
    ? (e.name === 'verificacoes' ? [] : listar(path.join(dir, e.name)))
    : e.name.endsWith('.cjs') ? [path.join(dir, e.name)] : []);
}
/** Executa os testes em processo isolado e converte as contagens V8 para Istanbul. */
async function medir() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ef-cobertura-'));
  try {
    const casos = fs.readdirSync(path.join(raiz,'tests')).filter(n=>n.endsWith('.test.cjs')&&!/nativ[oa]|navegador/.test(n)).sort().map(n=>'tests/'+n);
    const run = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...casos], {
      cwd: raiz, env: { ...process.env, NODE_V8_COVERAGE: tmp }, encoding: 'utf8'
    });
    if (run.status !== 0) throw Error(run.stderr || run.stdout);
    const resultados = fs.readdirSync(tmp).filter(n => n.endsWith('.json')).map(n => JSON.parse(fs.readFileSync(path.join(tmp, n))));
    const permitidos = new Set(listar(src));
    for (const item of resultados) item.result = item.result.filter(s => {
      try { return s.url.startsWith('file:') && permitidos.has(fileURLToPath(s.url)); } catch { return false; }
    });
    const navegador = path.join(raiz, 'evidencias/cobertura-browser-v8.json');
    if (fs.existsSync(navegador)) resultados.push(...JSON.parse(fs.readFileSync(navegador, 'utf8')));
    const mesclado = mergeProcessCovs(resultados);
    const scripts = new Map(mesclado.result.map(s => [fileURLToPath(s.url), s]));
    const mapa = createCoverageMap({});
    const arquivos = [];
    for (const arquivo of [...permitidos].sort()) {
      const fonte = fs.readFileSync(arquivo, 'utf8');
      const script = scripts.get(arquivo);
      const conversor = v8toIstanbul(arquivo, 0, { source: fonte });
      await conversor.load();
      conversor.applyCoverage(script?.functions || [{ functionName: '', isBlockCoverage: true,
        ranges: [{ startOffset: 0, endOffset: fonte.length, count: 0 }] }]);
      mapa.merge(conversor.toIstanbul());
      arquivos.push({ arquivo: path.relative(raiz, arquivo).split(path.sep).join('/'), carregadoNode: !!script });
    }
    const porArquivo = mapa.files().sort().map(f => ({
      arquivo: path.relative(raiz, f).split(path.sep).join('/'), ...mapa.fileCoverageFor(f).toSummary().toJSON(),
      carregadoNode: scripts.has(f)
    }));
    const saida = { metodo: 'V8 Node e Chromium, convertido para Istanbul. Os intervalos do navegador são mapeados aos módulos originais. Arquivos não carregados contam como zero.',
      total: mapa.getCoverageSummary().toJSON(), arquivos: porArquivo };
    fs.mkdirSync(path.join(raiz, 'evidencias'), { recursive: true });
    fs.writeFileSync(path.join(raiz, 'evidencias/cobertura.json'), JSON.stringify(saida, null, 2));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
if (require.main === module) medir().catch(e => { console.error(e); process.exitCode = 1; });
module.exports = { medir };
