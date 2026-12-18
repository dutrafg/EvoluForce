# EvoluForce 2.0 — Beta.1-r13 a r15
Base: r12 com correção móvel, commit main e9146187dafc33c2639cee527f2b21735239fe35. Candidata local; sem push/deploy nesta rodada.

## Revisões
- r13: comparação estrutural de JSON e mapa autenticado sem cópias/sort redundantes; manifesto validado por identidade, ordem e revisão; leitura de cabeçalho e snapshot por chave nativa; Base64 canônico otimizado. Sem alterações de formato ou redução de PBKDF2.
- r14: exclusão mútua de desbloqueio/verificação/gravação/bloqueio; fechamento de conexão órfã após abertura bloqueada; restauração só publica estado em memória após confirmar material cifrado e bloqueia o cofre se falhar depois do commit. Envelopes e backups v1 recusam campos extras. WebCrypto AES-GCM 256, PBKDF2-SHA256 600.000 mantidos. Não equivale a auditoria criptográfica independente.
- r15: mais cenários de adulteração nativa/recuperação e estatística de revisões; separação de latência de reabertura e verificação, classificação honesta do heap, contagem JSON por natureza de evidência. Versão atualizada nos rótulos e HTML.
- Preservação: os três arquivos do motor PDF HOM35 e todos os arquivos public são byte a byte iguais à r12. Cinco destinos, três modelos de relatório, pastas de backup/PDF e esquema IndexedDB permanecem.

## Evidências
60 contratos na r13, 63 na r14, 66 na r15 (lint, TypeScript e build também aprovados). Testes PWA e HTML e todos os modos da central nos logs. Os logs *.exit indicam status real do processo, não eliminam bloqueios externos.
Primeira checagem r13 falhou em inferência recursiva de retorno TS, corrigida com JSDoc. Primeiro ensaio de compatibilidade base falhou na asserção por ordem de lista: comparação por identidade nos dois lados corrigida e passou. Não houve perda de registros.
Teste de compatibilidade de backup v1 reproduz o formato anterior e teste adicional carrega código r12 e r15 real em Node + fake-indexeddb. Migração nativa 1→2 passou em Chromium.
Performance, Chromium, execução única por revisão, hardware compartilhado:
| Registros | R12 restauração/reabertura (ms) | R13 (ms) | R15 (ms) |
|---:|---:|---:|---:|
|100|19/73|12/69|13/72|
|1000|100/123|92/107|97/109|
|10000|1100/666|920/427|959/502|
|50000|5697/3416|4462/2262|5196/2718|
Tempos não são SLA nem médias, variam com carga. Medição interna r15 de 50 mil: gravação 5430 ms; reabertura 2495 ms; integridade 2571 ms; reabertura + integridade e conferência 5263 ms. Heap da API retornou valor constante, WARN; amostragem adicional CDP separada (48 amostras) atingiu 91.280.688 bytes, não mede RAM/pico exato/vazamento. O arquivo JSON exportado pelo aplicativo está em evidencias/r15/diagnostico-auditoria.json.

## Bloqueios reais
Validação científica independente (incluindo SFT); calibração/validação física de equipamentos, particularmente balança de suspensão; seletor real do sistema/permissões no aparelho (adaptador simulado e OPFS nativo verificados); quota física (CDP não conseguiu impor limite, recusa simulada e rollback transacional nativo verificados); instalação e offline de PWA em aparelhos Android/Windows físicos. Testes automáticos axe não equivalem à certificação de acessibilidade. Auditoria independente de segurança e CI remoto não executados nesta rodada.
HTML de inspeção não instalável: use dados fictícios. A PWA em dist é destinada à instalação em origem adequada. Não há homologação científica ou física definitiva.
