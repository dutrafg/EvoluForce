// Executa controles independentes e registra bloqueios sem liberar produção.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const versao = require('../src/nucleo/versao.cjs');
const faseSeguinte = Number(versao.fase.slice(1))>=20?'produção':'F' + String(Number(versao.fase.slice(1)) + 1).padStart(2,'0');
const revisao = versao.fase + '-' + versao.revisao;
const raiz = path.resolve(__dirname, '..');
process.chdir(raiz);
fs.mkdirSync('evidencias', { recursive: true });
const etapas = [];
/** Executa um comando e preserva o resultado integral em evidências locais. */
function executar(nome, comando, args) {
  const r = spawnSync(comando, args, { cwd: raiz, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, shell: process.platform === 'win32' && comando === 'npm.cmd' });
  const saida = (r.stdout || '') + (r.stderr || '') + (r.error ? '\n' + r.error.message : '');
  fs.writeFileSync('evidencias/' + nome + '.log', saida);
  etapas.push({ nome, status: r.status === 0 ? 'PASS' : 'FAIL', codigo: r.status });
  console.log(nome, etapas.at(-1).status);
  return r;
}
/** Calcula hashes dos arquivos distribuídos em ordem estável. */
function hashes(dir) {
  const saida = {};
  function visitar(p) {
    for (const e of fs.readdirSync(p, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name))) {
      const f = path.join(p, e.name);
      if (e.isDirectory()) visitar(f);
      else saida[path.relative(dir, f)] = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
    }
  }
  visitar(dir);
  return saida;
}
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
executar('dependencias-instaladas', npm, ['ls', '--all']);
executar('lint', npm, ['run', 'lint']);
executar('tipos', npm, ['run', 'typecheck']);
executar('build', npm, ['run', 'build']);
const primeiro = fs.existsSync('dist') ? hashes('dist') : {};
executar('build-repetido', npm, ['run', 'build']);
const segundo = fs.existsSync('dist') ? hashes('dist') : {};
etapas.push({ nome: 'build-reproduzivel', status: Object.keys(primeiro).length && Object.keys(segundo).length && JSON.stringify(primeiro) === JSON.stringify(segundo) && etapas.filter(e => e.nome.startsWith('build')).every(e => e.status === 'PASS') ? 'PASS' : 'FAIL' });
for (const nome of ['navegador.json', 'cobertura-browser-v8.json', 'cobertura.json']) {
  fs.rmSync(path.join('evidencias', nome), { force: true });
}
executar('testes', npm, ['test']);
executar('cobertura', process.execPath, ['tools/cobertura.cjs']);
// Uma resposta vazia de auditoria offline não comprova ausência de vulnerabilidades.
const registro = executar('registro-npm', npm, ['ping', '--fetch-retries=0', '--fetch-timeout=10000']);
let auditoria = null;
if (registro.status === 0) {
  const audit = executar('auditoria-dependencias', npm, ['audit', '--json', '--offline=false', '--fetch-retries=0', '--fetch-timeout=15000']);
  try { auditoria = JSON.parse(audit.stdout); } catch { /* A resposta pode estar indisponível. */ }
  if (!auditoria?.metadata?.vulnerabilities) etapas.at(-1).status = 'BLOCKED';
} else {
  etapas.at(-1).status = 'BLOCKED';
  etapas.push({ nome: 'auditoria-dependencias', status: 'BLOCKED', motivo: 'Registro npm indisponível; auditoria atual não executada.' });
}
let cobertura = null;
try { cobertura = JSON.parse(fs.readFileSync('evidencias/cobertura.json', 'utf8')); } catch { /* Cobertura indisponível. */ }
const somar = regex => {
  const arquivos = (cobertura?.arquivos || []).filter(a => regex.test(a.arquivo));
  const soma = tipo => {
    const total = arquivos.reduce((s,a) => s + a[tipo].total, 0);
    const coberto = arquivos.reduce((s,a) => s + a[tipo].covered, 0);
    return { total, coberto, percentual: total ? +(100*coberto/total).toFixed(2) : null };
  };
  return { linhas: soma('lines'), ramificacoes: soma('branches') };
};
const matematica = somar(/^src\/(?:(antropometria|comparacao|datas|numeros)\.cjs|fisica\/contrato\.cjs|cientifico\/motor\.cjs|muscular\/contrato\.cjs|funcional\/contrato\.cjs|longitudinal\/motor\.cjs)$/);
const armazenamento = somar(/^src\/armazenamento\//);
etapas.push({ nome: 'metas-cobertura', status: matematica.linhas.percentual >= 95 &&
  matematica.ramificacoes.percentual >= 90 && armazenamento.linhas.percentual >= 90 && cobertura?.total?.lines?.pct >= 90 ? 'PASS' : cobertura ? 'FAIL' : 'BLOCKED' });
let navegador = {};
try { navegador = JSON.parse(fs.readFileSync('evidencias/navegador.json', 'utf8')); } catch { /* Ensaio não disponível. */ }
const instalacao = navegador.instalacao?.status || 'BLOCKED';
const diagnostico = require('../src/diagnostico.cjs').diagnostico();
fs.writeFileSync(`evidencias/DIAGNOSTICO-EVOLUFORCE-${revisao}.json`, JSON.stringify(diagnostico, null, 2));
const qualidade = {
  aplicativo: 'EvoluForce', versao: versao.versao, revisao,
  veredito: faseSeguinte !== 'produção' && etapas.every(e => e.status === 'PASS') && !diagnostico.fail && instalacao === 'PASS'
    ? 'GO integral para ' + faseSeguinte : 'NO-GO integral para ' + faseSeguinte,
  motivo: faseSeguinte === 'produção' ? 'Homologação integral exige evidências independentes dos controles físicos, científicos e de privacidade; o comando não autoriza produção.' : instalacao === 'PASS' ? 'Consultar os controles e pendências antes de liberar dados pessoais.'
    : 'Instalação PWA em sistema operacional não homologada neste ambiente. Dados pessoais permanecem bloqueados.',
  etapas, diagnostico: { pass: diagnostico.pass, fail: diagnostico.fail, escopo: 'Verificações internas síncronas' },
  cobertura: { total: cobertura?.total, matematica, armazenamento },
  instalacao, instalabilidade: navegador.instalabilidade,
  auditoriaDependencias: auditoria?.metadata?.vulnerabilities || null,
  pendencias: { P0: 'não determinada por contagem automatizada', P1: 'consultar matriz F01–F20', P2: 'consultar matriz F01–F20' },
  observacao: 'Não substitui a matriz de testes F01–F20 nem a homologação física. Homologação restrita a dados sintéticos.',
  hashes: segundo
};
fs.writeFileSync(`evidencias/QUALIDADE-EVOLUFORCE-${revisao}.json`, JSON.stringify(qualidade, null, 2));
if (faseSeguinte === 'produção' || etapas.some(e => e.status !== 'PASS') || diagnostico.fail || instalacao !== 'PASS') process.exitCode = 2;
