# EvoluForce — CONT21–CONT26 | Relatório de desenvolvimento e homologação parcial

**Versão:** 0.20.49-cont.26 • **Data local:** 16/12/2026 (America/Sao_Paulo)

**Veredito:** GO exclusivamente para inspeção com dados fictícios; **NO-GO para produção**. O candidato ainda não está homologado para uso com dados pessoais. Nenhum deploy nem alteração da main foi realizado.

## 1. Base e decisões

Base oficial CONT20, commit remoto `5b12c43b8e118bae749d31642179013dcad0d7ca`, árvore `79c0deb5b064a25f19a6ca882c82f773648a1a4b`, conferida com a árvore local. Referência: `EvoluForce-F20-CONT16-reanalise-e-design-clean.md`. Manter os sete destinos independentes, o botão global Nova avaliação, diagnóstico completo e modos Essencial/Avançado. Não substituir o fluxo ativo de avaliações por medidas históricas nem reativar módulos removidos. Os seis números de revisão foram consolidados em um candidato único para teste de integração, sem publicar intermediários.

## 2. Alterações entregues

| Etapa | Implementação | Limite |
|---|---|---|
| CONT21 | Lista linear, iniciais Unicode, identificação de homônimos, ordenação, ferramentas recolhíveis e ação principal no perfil. | Não altera UUIDs nem as regras de arquivamento. |
| CONT22 | Presets completa e rápida de força, preservando testes já preenchidos; referências de peso e estatura anteriores; conferência por etapa, retorno direto à pendência e bloqueio de conclusão de teste incompleto. | Referências anteriores são informativas, sem declarar equivalência de método. Registro presente não implica validação clínica. |
| CONT23 | Comparativos por assinatura, estados comparável/ausente/incompatível/ambíguo; filtros de período, grupo, texto e séries recorrentes; cobertura, média, mediana, extremos, amplitude e desvio amostral. | Não imputar zero, não combinar origens incompatíveis, não inferir melhora clínica. Não introduzir novas equações. |
| CONT24 | Busca de equipamentos, estado vazio, ajuda de protocolos recolhível, seis grupos de preferências segmentadas com fonte única nos seletores existentes. | Biblioteca e Configurações preservam todos os fluxos. |
| CONT25 | Rótulos acessíveis, grupos e botões com estados semânticos, tratamento de teclado, estados vazios e CSS responsivo, preservando cores e proteções. | Não constitui certificação WCAG; leitor de tela, zoom real e dispositivos físicos não foram homologados. |
| CONT26 | Extração de regras de revisão/consulta em módulos próprios, redução de duplicações CSS, correções de comparabilidade e navegação, regressão final e inspeção do candidato. | Homologação nativa e auditoria de dependências bloqueadas. A conversão integral do CSS para @layer e redesenho exaustivo de cada tela não foram feitos. |

Não foram alterados os contratos de persistência, a política criptográfica, as fórmulas científicas já aprovadas nem os dados existentes. Foi alterada a identificação das séries de força para evitar cruzamento de configurações distintas. Nenhuma migração de dados ativa ou habilitação de produção foi executada. O candidato mantém banco próprio e não contém os acionadores experimentais manuais. O modo Essencial é apenas apresentação, não autorização de acesso; campos obrigatórios e diagnóstico permanecem disponíveis.

## 3. Correções encontradas durante a execução

- Referências anteriores isoladas pelo UUID, data anterior inequívoca, vigência e ausência de duplicidade na data; não usar rascunhos, outro avaliado ou registro substituído.
- Presets mantêm etapas com dados já preenchidos e respeitam a máscara ativa; revisão sinaliza pendências existentes sem inventar medições.
- Comparativo distingue ausência, incompatibilidade e ambiguidade; força utiliza também grupo e dominância na assinatura. Não divide por zero nem mistura unidades; pontos percentuais continuam distintos de porcentagem relativa.
- Indicador usa chave estável e filtros não cruzam avaliados; intervalo invertido informa o erro e pode ser restabelecido.
- Rótulos de seleção explicitados após falha de teste de interface. A busca passou a ter submissão explícita: Tab não dispara reconstrução nem devolve o foco ao campo. Seletor sem opções fica desabilitado.
- Homônimos identificados considerando o cadastro, não apenas a lista filtrada. CSS antigo de grade/lista removido quando substituído pela lista linear.

## 4. Matriz de evidências finais

PASS significa execução efetiva no escopo indicado; não implica homologação clínica ou nativa.

| Controle | Resultado | Evidência / escopo |
|---|---|---|
| Regressão Node final | PASS: 322/322 | 49 arquivos executáveis sem Playwright Node; `regressao-final.log`, 0 falhas, 0 skipped nessa execução. 9 arquivos de navegador tratados separadamente. |
| Novos testes CONT21–26 | PASS: 9/9 | `cont26-especificos-final.log`; estão incluídos nos 322. |
| Diagnóstico embutido, ambos canais | PASS: 493/493 por canal | `canais-cont26.json` e diagnósticos exportados; 491 identificadores/nome anteriores preservados; + OTIM12/13. HTML isolado. Não certifica IndexedDB. |
| TypeScript e worker de inspeção | PASS | `tipos-final.log`; compilador disponível no ambiente, não instalação reprodutível das dependências bloqueadas. |
| Build inspeção + candidato | PASS | `build-reprodutivel.log`; os 15 arquivos conferidos após duas builds. |
| CSP | PASS | `csp-cont26.json`: hashes SHA-256 de scripts/estilos dos cinco HTMLs. |
| Bloqueio de produção | PASS | `bloqueio-producao.log`, `BUILD_PRODUCAO_NAO_HOMOLOGADA`. |
| Navegação e responsividade | PASS | Chromium/Playwright Python: 320×700, 390×844, 844×390, 768×1024 e 1366×768; 7 rotas. Paginação, CSV, arquivamento, reativação, perfil, avaliação, rascunho e PDF em HTML isolado. |
| Início | PASS | 360×800, primeiro cadastro, proteção visível, rascunho retomado com texto e etapa. |
| Temas e acessibilidade parcial | PASS | 6 cenários, 21 tokens cromáticos confrontados com CONT20, impressão, movimento reduzido e cores forçadas; rótulos e teclado nos fluxos exercitados. Não é auditoria integral WCAG. |
| Candidato real, em HTML isolado | PASS | `candidato-cont26.json`: cinco grupos de fluxos completos, duas sessões de força, pendência bloqueada, referência anterior, comparação e estatística, isolamento A/B, Biblioteca, modos e diagnóstico. Sem exceção JS/CSP observada. |
| Cálculos e relatório do candidato | PASS | 300 N → 330 N: +30 N/+10%; média 315 N. 80 kg → 75 kg; força relativa 3,75 → 4,4 N/kg: +0,65 N/kg/+17,33%. PDF baixado, texto extraído e página A4 renderizada e inspecionada. |
| Backup, recuperação, transações e isolamento no motor | PASS no Node | Suíte existente em memória/ambientes de teste autenticados; não equivale à restauração do candidato em IndexedDB real. |
| IndexedDB real do candidato e inspeção | BLOCKED | `nativo-candidato-cont26.json`, `nativo-cont15.json`: navegação a 127.0.0.1 recusada com `net::ERR_BLOCKED_BY_ADMINISTRATOR`, antes de validar persistência. Não contornar o bloqueio. |
| Backup/restauração no candidato nativo | NOT_RUN | Origem segura inacessível; permanece gate obrigatório. |
| Instalação PWA, offline e atualização real | BLOCKED / NOT_RUN | Testes HTTP bloqueados antes de registro/controle do worker; instalação e atualização não verificadas em dispositivo. |
| 9 arquivos de testes Node/Playwright | BLOCKED | `playwright-node.log`: 9 erros de carregamento `MODULE_NOT_FOUND`, 0 aprovações. Não somados aos 322. |
| Auditoria de dependências e lint | BLOCKED | `registro-npm.log`, `audit.json`: `EAI_AGAIN registry.npmjs.org`; `lint.log`: `eslint: not found`. Não há conclusão de ausência de vulnerabilidades. |
| Dispositivo físico, leitor de tela e zoom real | NOT_RUN | Sem evidência suficiente para homologação integral. |
| Estresse de grande volume e validação científica externa | NOT_RUN | Não repetidos nesta rodada; a regressão cobre cálculos e contratos, não validação clínica nem memória em escala de produção. |

## 5. GitHub e entrega

Consulta remota pela integração confirmou: `desenvolvimento` permanece em `5b12c43b8e118bae749d31642179013dcad0d7ca` (CONT20); `main` permanece em `8a2502dfa282747ef0980a493b4bc15f4d65a93b`. Não houve publicação nesta rodada. O transporte Git direto falhou com `Could not resolve host: github.com`. O ZIP de fonte e o patch de revisão preservam a base para integração futura sem sobrescrever histórico. Não se autoriza integração na main enquanto o veredito for NO-GO.

## 6. Critérios obrigatórios para homologação definitiva

Executar o candidato em origem segura real, com dados fictícios: persistir/reabrir; CRUD, isolamento, concorrência, backup, restauração e recuperação; validar instalação, offline, atualização sem perda, e proteção de sessão; instalar dependências travadas, executar os nove arquivos de testes, lint, auditoria e acessibilidade automatizada; validar em dispositivos reais, leitor de tela/zoom, escala de memória e critérios científicos profissionais. Corrigir falhas e repetir regressão. Somente após evidência de GO, integrar na main sem force push e conferir SHA remoto. Não há declaração de produto livre de bugs.
