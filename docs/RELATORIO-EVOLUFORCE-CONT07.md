# EvoluForce CONT07 — 0.20.49-cont.7

## Escopo e base
Base exclusiva de código: pacote CONT06. Diagnóstico recebido da CONT06: 484/484 (476 verificações internas e oito ensaios de auditoria, incluindo quatro de estatística e quatro externos), INCREMENTAL PASS em 1.046 ms. Essa evidência é da CONT06. Não foram usados dados reais.

## Correções 02 e 06
A pré-publicação e a rotação de senha passaram a autenticar as linhas e comparar o plaintext de cada lote de até 32 registros com o estado já normalizado e integralmente validado na mesma preparação. O plaintext temporário é descartado por lote, sem materializar uma segunda coleção decifrada para a pré-publicação. O estado anterior é liberado antes dessa etapa. A abertura independente continua verificando todos os vínculos relacionais e o manifesto. Não se removem hash de linha, autenticação AES-GCM, verificação de identidade, CAS, limites de segurança ou preservação do cofre legado. Dois novos testes: conteúdo diferente porém cifrado validamente impede commit; verificação segmentada completa e abertura independente preservam o estado. Reintroduzidos tsconfig.json e eslint.config.cjs da R50, ausentes no pacote de continuação, para manter os scripts de engenharia executáveis.

## Validação 04 e 08
Ensaios completos em Node Web Crypto com adaptador em memória, leitura em lotes, dados fictícios, GC explícito entre fases e conferência SHA-256 do JSON em partes após edição e reabertura. Não são ensaios de quota, histórico de múltiplas gerações em larga escala ou instalação no IndexedDB real. O tempo total medido inicia após criação e validação da massa sintética.

| Sessões | Avaliações | Entidades reaproveitadas | Entidades recifradas | Segmentos reaproveitados | Pico RSS | Tempo do ciclo | Resultado |
|---|---:|---:|---:|---:|---:|---:|---|
| 10.000 | 20.000 | 30.000 | 2 | 30/31 | 383 MiB | 27,275 s | PASS |
| 50.000 | 100.000 | 150.000 | 2 | 147/148 | 1.667 MiB | 137,541 s | PASS |

A geração inicial de 50 mil sessões publicou 150.150 linhas e 148 segmentos. A edição levou 54,289 s. A verificação final SHA-256 e a reabertura passaram, encerrando o bloqueio do teste em memória da CONT05. O pico de 1.667 MiB é elevado e não autoriza utilização móvel de 50 mil sessões. A leitura, edição e CAS ainda materializam dados em fluxos integrais.

Comparativo de uma execução por versão com 1.000 sessões, scripts equivalentes, no mesmo ambiente (com carga concorrente do estresse de 50 mil): CONT06 122 MiB / 1.528 ms de delta; CONT07 116 MiB / 1.311 ms. Não generalizar para smartphones ou interpretar como benchmark estatístico.

## Regressão
- 275/275 testes Node, 39 arquivos; 9 arquivos que dependem do Playwright Node não executados.
- 476/476 verificações internas, diagnóstico JSON da CONT07; a auditoria nativa completa não foi repetida com sucesso neste ambiente.
- `npm run typecheck` aprovado (toda a árvore src e service worker).
- Build reproduzível, hashes iguais nas duas compilações.
- Chromium com conteúdo HTML: quatro destinos acessíveis e indicação de rota ativa em 390×844 e 1366×768.
- Ensaio de transação nativa via localhost: BLOCKED (`net::ERR_BLOCKED_BY_ADMINISTRATOR`). Não foi contornada a restrição. Lint, auditoria de dependências, instalação/offline real, qualificação científica e acessibilidade integral não homologados nesta rodada.

## Matriz 01–08
| Nº | Estado |
|---|---|
| 01 | Fila de escrita em pares implementada; diagnóstico nativo de pequeno volume da CONT06 aprovado. |
| 02 | Otimização implementada e medida; adequação de memória móvel continua aberta. |
| 03 | Leitura seletiva implementada; regressão aprovada. |
| 04 | Estresse Node de 10 e 50 mil sessões concluído. |
| 05 | Particionamento autenticado implementado; ensaios ampliados aprovados. |
| 06 | Pré-publicação otimizada; arquitetura de leitura/edição integral em larga escala ainda precisa de redução de memória. |
| 07 | Abertura autenticada por lotes implementada; regressão e estresse em memória aprovados. |
| 08 | Ciclo completo de 50 mil sessões PASS em Node, incluindo edição e reabertura SHA-256; homologação de grande volume no IndexedDB nativo pendente. |

GO para inspeção fictícia; NO-GO produção. O armazenamento legado continua padrão; não houve migração definitiva nem alteração da base original. A R55 e a R70 não estão integralmente homologadas.
