// Gera relatórios a partir das evidências atuais da revisão.
'use strict';
const fs = require('node:fs');
const ler = p => JSON.parse(fs.readFileSync('evidencias/' + p, 'utf8'));
const q = ler('QUALIDADE-EVOLUFORCE-F04-r06.json');
const n = ler('navegador.json');
const d = ler('desempenho.json');
const c = ler('cobertura.json');
const salvar = (nome, texto) => fs.writeFileSync('docs/' + nome, texto + '\n');
salvar('RELATORIO-DE-COBERTURA.md', `# Relatório de cobertura

Contagens V8 de Node e Chromium convertidas para Istanbul, incluindo módulos de produção não carregados. O catálogo de verificações e testes externos fica fora do denominador. Linhas e instruções compartilham a representação do conversor.

| Grupo | Linhas | Ramificações |
|---|---:|---:|
| Núcleo matemático | ${q.cobertura.matematica.linhas.percentual}% | ${q.cobertura.matematica.ramificacoes.percentual}% |
| Armazenamento | ${q.cobertura.armazenamento.linhas.percentual}% | ${q.cobertura.armazenamento.ramificacoes.percentual}% |
| Produção total | ${c.total.lines.pct}% | ${c.total.branches.pct}% |

Funções no total ${c.total.functions.pct}%. A cobertura não demonstra correção por si só. O detalhamento está em evidencias/cobertura.json.

| Arquivo com linhas abaixo de 95% ou ramificações abaixo de 90% | Linhas | Ramificações |
|---|---:|---:|
${c.arquivos.filter(a => a.lines.pct < 95 || a.branches.pct < 90).map(a => '| ' + a.arquivo + ' | ' + a.lines.pct + '% | ' + a.branches.pct + '% |').join('\n')}`);
salvar('RELATORIO-DE-DESEMPENHO.md', `# Relatório de desempenho

Tempos de uma execução local com dados sintéticos, Node e Chromium instrumentados. As medidas variam com a carga.

| Registros | Cifrar e validar ms | Importar com PBKDF2 ms | Arquivo bytes | RSS bytes |
|---:|---:|---:|---:|---:|
${d.map(x => '| ' + [x.n,x.backupMs,x.restauracaoComKdfMs,x.bytes,x.memoriaRss].join(' | ') + ' |').join('\n')}

## IndexedDB nativo

Para 10.000 registros, inclusão ${n.nativo.insercaoMs.toFixed(2)} ms, consulta integral ${n.nativo.consultaMs.toFixed(2)} ms, edição ${n.nativo.edicaoMs.toFixed(2)} ms e exclusão ${n.nativo.exclusaoMs.toFixed(2)} ms. O lote de 1.000 edições levou ${n.nativo.edicaoLote1000Ms.toFixed(2)} ms. A derivação PBKDF2 local levou ${n.nativo.derivacaoPbkdf2Ms.toFixed(2)} ms.

O navegador informou ${n.nativo.armazenamento.usage} bytes de armazenamento e ${n.nativo.memoriaHeap} bytes de heap. A estimativa inclui bancos da origem de ensaio. Com limitação de CPU de 4×, três derivações levaram ${n.pbkdf2Cpu4x.join(', ')} ms. O controle de CPU do navegador pode ter efeito diferente sobre a implementação nativa de Web Crypto.

A avaliação de índices consta no ADR 003. O limite é 10.000 entidades ativas e 50.000 reservas. O desempenho em Android e Windows alvo permanece pendente de medição física.`);
salvar('RELATORIO-DE-TESTES-NATIVOS-PWA-IDB.md', `# Testes nativos PWA e IndexedDB

Ambiente ${n.nativo.navegacao}.

## IndexedDB

Criação, abertura, fechamento, reabertura, inclusão, consulta, edição, exclusão, migração, duas abas, rollback e recuperação isolada passaram em Chromium. A quota de 1 MiB produziu ${n.quota.resultado}. A restauração recusada preservou o estado anterior. O fechamento de aba durante transação reverteu a escrita incompleta.

## PWA

Registro, controle pelo worker, reabertura offline, navegação offline e atualização com ativação explícita passaram. Um registro sintético permaneceu após atualização. Instalabilidade retornou ${n.instalabilidade.installabilityErrors.length} erros.

O convite da interface foi testado com eventos simulados. Instalação e lançamento pelo sistema operacional ficaram ${n.instalacao.status}. Motivo ${n.instalacao.motivo}. O download do Chromium completo pelo Playwright também retornou HTTP 403 neste ambiente.

## Interface

Nove rotas passaram pelo axe com critérios WCAG 2.2 AA selecionados. Foram verificadas larguras de 320 a 1.920 pixels, texto a 200%, teclado e tema escuro. A revisão manual com leitor de tela continua pendente.`);
salvar('RELATORIO-FINAL-HOMOLOGACAO-F01-F04.md', `# Homologação F01–F04 · F04-r06

## Veredito

**${q.veredito}.** A instalação PWA pelo sistema operacional permanece bloqueada. Não houve liberação de dados pessoais ou produção.

## Resultados

- Diagnóstico interno ${q.diagnostico.pass} PASS e ${q.diagnostico.fail} FAIL.
- Testes externos 14 PASS, incluindo Chromium.
- ESLint, tipos estritos, build reproduzível e auditoria de dependências aprovados.
- Cobertura de linhas ${c.total.lines.pct}%, funções ${c.total.functions.pct}% e ramificações ${c.total.branches.pct}%.
- IndexedDB nativo, quota, duas abas, recuperação, backup e atualização offline verificados.
- Texto a 200%, teclado e análise automática de acessibilidade verificados.

## Pendências

P0 internos conhecidos 0. P1 internos conhecidos 0. P1 externos bloqueados 1. P2 parcialmente validados 2. P3 pendentes 0.

O desempenho em hardware alvo e a revisão manual com leitor de tela exigem dispositivo físico. O roteiro está em VALIDACAO-EM-DISPOSITIVO.md. A F05 permanece fora do escopo.

## Base

A revisão F04-r06, 0.4.5, continua a F04-r05, 0.4.4. A origem F04-r03 e seus relatórios permanecem em referencia. Nenhum repositório remoto ou ambiente de produção foi alterado.`);
