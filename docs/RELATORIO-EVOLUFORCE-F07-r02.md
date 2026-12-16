# EvoluForce F07-r02 — resolução de pendências (0.7.1)

Base F07-r01 (0.7.0). Três itens funcionais encerrados no escopo sintético: correção/anulação com rastreabilidade, idade civil validada, histórico integral paginado. Corrigida a versão do cache e sincronizada a identidade de build; lockfile preserva as versões de dependências. Sem F08 ou publicação.

## Testes executados
- Diagnóstico: 302 PASS, 0 FAIL; 285 anteriores comparados integralmente e 17 novos REVF.
- 48 testes Node PASS, incluindo concorrência CAS simulada, correções e anulações cifradas, reabertura lógica, backup antigo e histórico conflitante.
- 95 verificações de interface física em Chromium (320/360/768/1440 px), incluindo 51 eventos em duas páginas no cenário 360 px; 72 de regressão de cadastro e 72 de acessibilidade.
- Tipagem estrita, sintaxe e build reproduzível aprovados. Ensaio de 10.000 avaliações em memória; métricas no JSON de qualidade. Cobertura de domínio medida separadamente em evidencias/cobertura-fisica-r02.log; não representa aplicação integral.

## Decisões
Eventos append-only no mesmo cofre com referência ao original, motivo e data civil. Sem assinatura digital; operador único de ensaio. Legados divergentes preservados, mas sem cálculo vigente. Campos proprietários de BIA não inventados; dependem do modelo/manual. Pontos anatômicos e repetibilidade permanecem na F08. Consulte ADR 005 e matriz.

## Limitações
IndexedDB nativo, PWA, backup pela interface em origem segura, leitor de tela e hardware físicos não homologados nesta revisão. ESLint indisponível, npm ci offline falhou por ENOTCACHED, Playwright npm ausente. Testes nativos foram ampliados, não executados. Chromium de interface usa modo temporário e UUID injetado exclusivamente no ensaio, sem alterar o build. Veredito NO-GO integral para F08, uso real e produção. Seis gates herdados mais dois itens de escopo permanecem abertos. Não utilizar dados reais.
