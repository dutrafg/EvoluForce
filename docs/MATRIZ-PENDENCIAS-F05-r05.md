# Matriz de homologação — F05-r05

| ID | Prioridade | Controle | Resultado |
|---|---|---|---|
| F05-H01 | P0 (gate) | Persistência real de reservas, CAS concorrente em duas abas, reabertura e falha transacional no IndexedDB | BLOCKED; testes de contrato e serviço simulados PASS, ensaio nativo preparado, Chromium bloqueado pela administração. Não constitui evidência de falha P0 no código, mas bloqueia homologação. |
| F05-H02 | P1 | Backup/importação pelo formulário em origem segura, retomada após falha/quota real e bloqueio automático com cofre nativo | BLOCKED; integração Node e interface temporária PASS, fluxo completo nativo não executado. |
| F05-H03 | P1 | npm ci, ESLint, auditoria de dependências e cobertura integral | BLOCKED; cache incompleto e registro npm indisponível por DNS. Tipagem e sintaxe aprovadas. |
| F04-H01 | P1 | Instalação PWA pelo sistema operacional, atualização e reabertura offline da nova revisão | BLOCKED; evidências F04 anteriores não homologam esta revisão. |
| F04-H02 | P2 | Revisão manual com TalkBack/NVDA | BLOCKED; ensaios de foco e interface não equivalem a leitor de tela. |
| F05-H04 | P2 | Desempenho em hardware alvo, revisão de snapshots grandes, retenção de backups e ciclo de vida de chaves | Parcial; ensaios Web Crypto em Node e paginação; hardware físico e política para produção pendentes. |
| F06-H01 | Próxima fase | Integrar avaliações por UUID e validar propriedade, migração de esquema e referencial | Não aplicável à F05; F06 não iniciada. |

Veredito NO-GO integral para F06, produção e utilização de dados pessoais. Não se pode declarar ausência de P0/P1 sem completar os controles críticos. A homologação anterior é evidência histórica, não substituição dos ensaios desta versão.
