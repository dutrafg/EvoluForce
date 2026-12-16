# Matriz de homologação — F05-r06

| ID | Prioridade | Status | Controle |
|---|---|---|---|
| HOM-PWA01 | P1 | PASS em VM | Redirecionamento bloqueado no precache |
| HOM-PWA02 | P1 | PASS em VM | Origem da ativação validada |
| F05-H01 | P0 (gate) | BLOCKED | IndexedDB nativo, concorrência e reserva após reabertura |
| F05-H02 | P1 | BLOCKED | Backup pelo formulário, quota e recuperação nativas |
| F05-H03 | P1 | BLOCKED | npm ci, ESLint, auditoria e cobertura integral |
| F04-H01 | P1 | BLOCKED | Instalação PWA, atualização e offline nativos |
| F04-H02 | P2 | BLOCKED | Leitores de tela físicos |
| F05-H04 | P2 | WARN | Hardware alvo, snapshots e chaves |

**6 itens de homologação em aberto: um gate P0, três P1, dois P2.** As duas correções P1 passaram nos testes simulados e ainda requerem a validação nativa já listada. NO-GO integral.
