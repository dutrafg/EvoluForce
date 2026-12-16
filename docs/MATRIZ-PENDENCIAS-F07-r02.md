# Matriz de pendências — F07-r02 (0.7.1)

## Encerradas no escopo de inspeção sintética
| Prioridade | Item | Evidência |
|---|---|---|
| P1 | Correção e anulação auditáveis | 17 casos REVF, testes Node de reabertura e concorrência simulada e interface |
| P1 | Idade conferida com nascimento na data da avaliação | Testes de aniversário, ano bissexto, divergência, importação e campo calculado |
| P2 | Paginação integral do histórico | Chromium, 51 registros, páginas de 50 e 1 |

## Pendências remanescentes
| Prioridade | Item | Situação |
|---|---|---|
| P0 | IndexedDB nativo, migração e concorrência | BLOCKED: Playwright npm ausente; testes nativos de revisão ampliados, não executados |
| P1 | Backup e recuperação por formulário em origem segura | Parcial: Web Crypto real, CAS simulado, reabertura e backup aprovados; origem segura não homologada |
| P1 | ESLint, npm ci, auditoria atual e cobertura integral | Parcial: tipos estritos e sintaxe aprovados; ESLint ausente, npm ci offline ENOTCACHED; auditoria integral não executada |
| P1 | Instalação, atualização e offline PWA | Parcial: worker simulado e build aprovados, execução nativa nesta revisão não realizada |
| P2 | TalkBack e NVDA físicos | Parcial: verificações AX/teclado em Chromium aprovadas |
| P2 | Desempenho físico e volume do cofre | Parcial: ensaio em memória até 10.000 avaliações |
| P2 | Campos específicos do aparelho BIA | Aguardando confirmação do modelo e manual com unidades; sem inventar parâmetros |
| P2 | Padronização operacional dos pontos anatômicos e repetibilidade | Escopo F08; não iniciada nesta revisão |

Veredito: NO-GO integral para F08 e uso real. Os gates são critérios de homologação, não contagem de defeitos comprovados. A identificação de alunos permanece um requisito crítico. Sem publicação.
