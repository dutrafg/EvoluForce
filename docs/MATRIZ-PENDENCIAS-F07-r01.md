# Pendências — F07-r01
Os seis gates da F05-r07 continuam abertos, agora também aplicáveis às avaliações físicas:

| Prioridade | Gate | Situação |
|---|---|---|
| P0 | IndexedDB real, migração e concorrência de cadastros e avaliações | BLOCKED: Playwright npm ausente; teste nativo preparado |
| P1 | Backup e recuperação via interface em origem segura | Parcial: cifragem e CAS simulados passaram |
| P1 | ESLint, npm ci, auditoria e cobertura integral | Parcial: tipos e núcleo passaram; ESLint ausente |
| P1 | Instalação, atualização e offline PWA | Não homologado nesta versão |
| P2 | TalkBack e NVDA | Parcial: AX e interface Chromium; físico pendente |
| P2 | Desempenho em dispositivos físicos e volume do cofre | Parcial: até 10.000 avaliações em memória |

Pendências de escopo F06–F07 a terminar antes da liberação de dados reais: P1 — fluxo auditável de correção/anulação de avaliação sem perda do original, validação de idade da equação contra nascimento quando disponível; P2 — paginação de histórico completo e campos específicos de aparelhos após confirmação de unidades, validação operacional dos pontos anatômicos e repetibilidade (F08). As fases F08–F20 não foram iniciadas. NO-GO integral para produção e uso real.
