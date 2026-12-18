# EvoluForce 2.0 — alpha.2 | Consolidação das pendências F01–F12

**Data:** 18/12/2026  
**Base oficial:** 2.0.0-alpha.1. Desenvolvimento incremental, sem reconstrução nem alteração dos dados legados.  
**Resultado:** GO técnico para inspeção com dados fictícios; **NO-GO para produção**. A execução não publicou o projeto e não gerou HTML de teste separado.

## Situação por fase

| Fase | Correções / ampliação nesta rodada | Estado e limite |
|---|---|---|
| F01 | TypeScript strict, ESLint, IndexedDB nativo, migração 1→2, transações, CAS, rollback, verificação conservadora de quota, restauração cifrada de 50 mil registros | Contratos e Chromium aprovados; quota física ainda não homologada |
| F02 | Paginação de cadastro, busca, arquivamento/exclusão controlada de pessoa sem avaliações, reserva de ID | Fluxos principais em Chromium; retenção profissional definitiva pendente |
| F03 | Cinco paletas, tema claro/escuro/sistema, modo Essencial/Avançado para metadados técnicos, paginação, aria-current | Axe e layout testados; aprovação visual do responsável e leitor de tela pendentes |
| F04 | Cronômetro monotônico, revisão de sessão com motivo e cadeia, original imutável, prevenção de ramificação, anulação e exclusão de resultados superados | Fluxo funcional/revisão em Chromium aprovado; força depende de unidade; salvamento automático não implementado |
| F05 | Editor de equipamento, revisão de identificação, preservação do snapshot anterior | Cadastro/edição nativos aprovados; validação do instrumento e protocolos de força pendentes |
| F06 | Validação de medida no resumo, estimativa Cooper rotulada, cronômetro auxiliar | Sem classificação SFT; validação científica independente e unidade de força pendentes |
| F07 | Seleção de revisões ativas, gráfico com série comparável, paginação de tabelas e PDF do período | Fluxos testados; indicadores específicos de força pendentes |
| F08 | PDF com cabeçalho, margens, tipografia, gráfico longitudinal e paginação; preserva dados e referências | Download real e PDF sintético renderizado/conferido; revisão profissional pendente |
| F09 | Simulação de merge, registros idênticos ignorados, divergências bloqueadas, preservação pré-restauro cifrada e atômica, reabertura/conferência | Testes reais e simulação de falha; sem mistura automática de dados divergentes |
| F10 | Catálogo ampliado, lotes de 16 para geração sintética, cancelamento, 22 verificações PASS | Diagnóstico sem dados reais; catálogo não substitui toda a suíte externa |
| F11 | Cache isolado por versão, atualização explícita, reabertura offline, preservação de cadastro | Chromium aprovado; instalação em dispositivo físico continua pendente |
| F12 | npm ci com lock, ESLint, TypeScript strict, axe WCAG 2.1 AA, audit, CI ampliada, regressões e build reproduzível | Qualidade local aprovada no escopo medido; CI remoto/dispositivo/auditoria independente pendentes |

## Evidências executadas na versão final

- Node: **30 PASS / 0 FAIL**, incluindo testes com fake-indexeddb (não confundidos com banco real).
- Chromium, interface: **35 PASS / 0 FAIL**, dos quais 16 verificações axe, em telas e combinações de tema/paleta. Teste automatizado não equivale à conformidade WCAG integral.
- Chromium, estresse: **6 PASS / 1 BLOQUEADO**. Restauração e reabertura cifradas efetivas em IndexedDB, com comparação integral de identidade e nome sintético. Inclui merge, cópia prévia, conflito, estimativa de quota simulada e rollback real por DataError. O CDP ignorou a quota reduzida; esse caso permanece bloqueado.
- Chromium, atualização PWA: **1 PASS**, atualização aguardou confirmação explícita e preservou cadastro fictício.
- Central de Diagnóstico (Node): **22 PASS / 0 FAIL / 1 BLOQUEADO / 1 NÃO EXECUTADO**.
- ESLint e TypeScript strict (inclui noImplicitAny): **zero erros**; verificação sintática em 19 arquivos CJS; zero !important.
- npm ci: lock reproduzido; npm audit: zero vulnerabilidades conhecidas reportadas (85 dependências de desenvolvimento; não é garantia de segurança). Sem dependências npm de produção.
- Build reproduzível: oito assets SHA-256 coincidentes em duas execuções.
- PDF: relatório de evolução sintético renderizado e inspecionado, gráfico e valores visíveis; extração textual conferida.
- Sem rolagem horizontal nos destinos testados a 360, 768 e 1280 px.
- Todos os resultados brutos estão em evidencias/alpha.2.

## Tempos do ensaio final de estresse

| Registros | Restauração cifrada | Reabertura e decifragem |
|---:|---:|---:|
| 100 | 29 ms | 72 ms |
| 1.000 | 166 ms | 158 ms |
| 10.000 | 1.226 ms | 642 ms |
| 50.000 | 5.526 ms | 3.390 ms |

Tempos do Chromium automatizado neste ambiente, não promessa de desempenho no Android do usuário.

## Pendências remanescentes

### P0 — bloqueios externos e científicos

1. Unidade exibida pelos instrumentos de força dos membros inferiores e de preensão, por definição do responsável. Não inferir massa como força, N ou kgf. Sem a unidade, o módulo muscular permanece bloqueado.
2. Validação documental/científica independente do SFT: lacunas, sobreposições, unidades e cargas divergentes identificadas em HOM21. Não inventar classificação.
3. Validar os instrumentos de força, protocolos e população de aplicação; validar estimativa Cooper e limitações.
4. Instalar e validar em dispositivo físico Android/Windows; testar atualização, fechamento, armazenamento real sob cota baixa e recuperação em sistema operacional real.
5. Revisão profissional de segurança e proteção de dados antes de coleta real.

### P1 — consolidação e aprovação

6. Verificação com leitor de tela, navegação de teclado completa e auditoria de acessibilidade manual (axe é apenas automatizado).
7. Aprovação visual no dispositivo do usuário, ampliação do modo Essencial/Avançado além dos metadados técnicos.
8. CI remoto e execução integral no repositório autorizado, sem publicação automática neste estágio.
9. Revisão profissional do PDF, das referências e demais fluxos; salvamento automático de rascunho inválido/não submetido não existe; há aviso de perda de alterações não salvas.
10. Testes adicionais em casos de bateria funcional incompleta e usuários com grande volume de sessões, recuperação de backups após interrupção física, segurança independente e política de retenção final.

## Decisões

- Restauração aditiva, sem sobrescrever versões divergentes: decisão conservadora de integridade. Uma cópia pré-restauro cifrada é armazenada na mesma transação, retendo três pontos de pré-restauro além dos três snapshots diários; não substitui cópia externa.
- Revisão é um novo UUID ligado à sessão anterior e contém motivo obrigatório. Rascunhos não substituem resultados; revisão concluída torna a anterior superada; anular uma revisão não reativa automaticamente dado superado.
- Cronômetro auxiliar usa relógio monotônico. Aplicar ao teste de 2,44 m exige pausa e ação explícita; não atribui distância ou repetição.
- Testes automáticos realizados apenas com dados fictícios. Nenhum resultado anterior foi herdado como homologação.
