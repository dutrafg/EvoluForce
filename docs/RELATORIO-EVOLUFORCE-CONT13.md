# EvoluForce CONT13 — Relatório técnico

Versão 0.20.49-cont.13, canal de inspeção. Base CONT12, commit 962631af4fb3c6db8d782ca6597a628e70826475 da branch desenvolvimento.

## Alterações e decisões

- Item 17: separar perfil, formulário de cadastro, relatório PDF, CSV, filtros/contagem de homônimos e arquivo de trabalho em seis componentes de `src/interface/avaliados/`. O coordenador `avaliados-ui.cjs` passa de 60.839 para 33.609 bytes (44,8% menor). A lista renderizada, a fila de operações, a gestão da sessão, o backup e o acionamento do piloto permanecem no coordenador. Não há criação de cofre paralelo pelos componentes. A confirmação de cópia do arquivo de trabalho continua ligada à mesma sessão e revisão.
- Item 18: dez implementações experimentais foram movidas para `src/armazenamento/ensaio/` e `src/avaliados/ensaio/`, com duas fachadas públicas e importações históricas compatíveis. Nenhuma regra criptográfica, formato, limite ou ativação foi alterada. A migração definitiva continua desativada.
- Item 19: 44 implementações de verificações agrupadas por núcleo, avaliação, armazenamento, segurança, interface, análises e regressões históricas. Os arquivos de origem tornaram-se fachadas de compatibilidade; não duplicam as implementações. O catálogo importa os novos caminhos. Os primeiros 482 casos mantêm exatamente IDs, descrições e ordem (SHA-256 verificado). Os casos históricos mistos mantêm os nomes originais para rastreabilidade. Adicionadas OTIM03–05.
- Item 20: consultas de layout compacto, médio e largo, com a condição complementar de navegação, definidas em uma fonte única em `src/interface/layout.cjs`. A build expande os marcadores CSS mantendo a ordem da cascata. Ajustes locais de tamanho, impressão e acessibilidade foram preservados. O CSS expandido equivale ao anterior, desconsiderando espaços. Não se realizou uma fusão indiscriminada de blocos `@media`; a redução física desses blocos permanece pendente.

## Evidências

- 294/294 testes Node, em 44 arquivos independentes de Playwright, na regressão final. Cinco testes novos. Nove arquivos Node dependentes de Playwright não puderam ser executados por ausência do pacote; a primeira tentativa registrou essa ausência, não falha de lógica dos testes executados.
- 485/485 verificações internas, sem falhas. 54 fachadas históricas testadas por identidade do objeto exportado.
- TypeScript integral e worker aprovados. Build reproduzível e bloqueio de produção preservado.
- Chromium via Playwright Python: 320x700, 390x844, 844x390, 768x1024, 1366x768; sete módulos acessíveis; dois avaliados iniciais, importação de dois homônimos fictícios, busca, filtro, exportação CSV filtrada, perfil, análise independente, histórico, nova avaliação, conclusão e download de relatório aprovados. O atalho do arquivo de trabalho e a indicação de criptografia indisponível foram verificados no HTML isolado. Não equivale a validar gravação física ou IndexedDB nativo.
- Nenhuma fórmula científica, formato de registro, política de criptografia ou estrutura de armazenamento ativo foi alterada. O tamanho do HTML de inspeção passou de 1.007.257 para 1.039.294 bytes, devido às interfaces de compatibilidade e novas verificações. Não houve teste de RAM/desempenho em larga escala nesta revisão.

## Limites e continuidade

Itens 18–19 implementados; 17 com separação substancial dos componentes, ainda restando modularizar listagem renderizada, backup e acionamento do piloto; 20 com breakpoints centralizados, sem consolidar fisicamente todos os blocos responsivos. Item 16 continua parcial: produção bloqueada e diagnóstico integral preservado. Pendem homologação nativa de armazenamento, instalação PWA, auditoria de dependências, validação científica e repetição de ensaios de grande volume. GO para inspeção com dados fictícios; NO-GO produção. Próxima CONT14: itens 21–24 (tokens escuros, regras de prioridade CSS, classes obsoletas e fallback de compatibilidade). Nenhum deploy autorizado.
