# EvoluForce F05-r05 — 0.5.4

## Entrega consolidada das revisões r02–r05

Base única: F05-r01 (0.5.0), ZIP SHA-256 `a473fead1526b559e19f3d4ce8fce16a610c1f2d19cec0a90296c9772174b25e`. Não foram geradas quatro versões intermediárias independentes: os quatro escopos foram incorporados à r05. Nenhuma modificação em produção; F06 não iniciada. **NO-GO integral para F06 e uso real.**

| Revisão | Desenvolvimento incorporado |
|---|---|
| r02 | Serviço de cadastro cifrado, banco estável de ensaio, identidade e reservas persistidas no envelope, revisão CAS, bloqueio e reabertura |
| r03 | Perfil unificado, histórico relatado, lesões/cirurgias, sono e rotina, paginação e validação dos campos; campos ausentes continuam vazios |
| r04 | Exportação/importação cifrada, snapshot anterior transacional, rejeição de sobrescrita e de conflitos de linhagem/identidade; restauração conservadora em cofre vazio |
| r05 | Refatoração modular, tipagem, comentários em português, 16 novos casos, regressão, ensaios de criptografia, interface e estresse; homologação nativa ainda bloqueada |

## Resultados efetivamente executados

- Diagnóstico interno: 251 PASS, 0 FAIL; 235 casos r01 preservados pelo ID e status.
- Node: 25 testes PASS, 0 FAIL. Web Crypto real e adaptador CAS em memória; concorrência e quota são simulações de serviço, não ensaios IndexedDB.
- Interface temporária: 72 PASS em Chromium, 320/360/768/1440 px; navegação das 9 rotas, perfis homônimos, edição, arquivamento, exclusão, foco e limpeza ao bloquear. Gerador UUID injetado somente no teste de origem opaca, sem fallback inseguro no aplicativo.
- TypeScript strict, sintaxe e dois builds idênticos: PASS.
- Teste nativo F05 preparado em `tests/cadastro-nativo.test.cjs`. Chromium não pôde abrir localhost nem a origem HTTPS interceptada: ERR_BLOCKED_BY_ADMINISTRATOR. Playwright Node ausente, npm ci offline sem cache e registro npm EAI_AGAIN. ESLint e auditoria não executados nesta versão.
- Cobertura Node parcial: 88,70% linhas, 92,18% ramificações, 95,08% funções; inclui testes e não cobre todos os arquivos. Não declarar metas globais de produção satisfeitas.

## Desempenho medido no Node, Web Crypto real

| Perfis | Validar (ms) | Cifrar (ms) | Abrir e validar (ms) |
|---:|---:|---:|---:|
| 100 | 4.29 | 5.21 | 14.74 |
| 1000 | 29.88 | 47.52 | 145.98 |
| 10000 | 214.53 | 368.05 | 1820.00 |

Lotes em memória, sem gravação nativa, sem PBKDF2 por operação. Não equivalem a teste de dispositivo físico ou tempo de inserção individual. Limite de 10.000 entidades e 8 MiB por snapshot; 50.000 UUIDs amostrais passaram na suíte herdada. A paginação limita DOM a 50 itens; o cofre ainda valida snapshots integrais.

## Restrições

Os controles de cadastro são somente de inspeção. Reserva permanente e CAS foram implementados, mas a garantia em IndexedDB real não foi homologada. Cópia anterior não substitui arquivo externo. Restauração de backup antigo em cofre vazio não conhece exclusões posteriores. Perfis não são diagnóstico nem liberação para exercício. Nenhuma vinculação clínica foi antecipada. Ver `MATRIZ-PENDENCIAS-F05-r05.md` e `ADR-004-CADASTRO-CIFRADO.md`.
