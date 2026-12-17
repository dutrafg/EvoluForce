# EvoluForce — CONT17 a CONT20

Versão 0.20.49-cont.20. Base CONT16: c4f395ed900c4fc35ed7bb71c0a46207d548a4d7; árvore local inicial idêntica à remota. Referência: EvoluForce-F20-CONT16-reanalise-e-design-clean.md. Escopo: desenvolvimento visual incremental, sem deploy.

## Entregas

- CONT17: centralização dos seis degraus tipográficos, seis espaçamentos e dois raios de superfície. Normalização dos tamanhos literais e simplificação da profundidade dos cartões. Foram preservadas as escalas funcionais de cronômetro, indicadores, zoom, círculos e geometrias gráficas. A cascata existente foi preservada em vez de introduzir @layer indiscriminadamente. Identidade cromática e tokens semânticos preservados.
- CONT18: modo Essencial por padrão e Avançado opcional em Configurações > Aparência. Preferência exclusivamente visual, com armazenamento local quando disponível e fallback de sessão. Oculta histórico técnico de backup, exportação anterior, resumo técnico de diagnóstico e ferramentas manuais de ensaio; o piloto ativo não perde o acesso aos controles de saída. Diagnóstico, segurança, backup atual e campos clínicos permanecem acessíveis. O candidato continua sem os acionadores manuais de ensaio.
- CONT19: verbos mais diretos, ações principais destacadas em laranja nos pontos identificados, atalhos secundários discretos e aviso global obrigatório preservado. Textos de validação clínica, autenticação, dados abertos e limitações do HTML não foram retirados. A limpeza integral de cada tela continua nas próximas revisões.
- CONT20: Início com ação contextual única, indicadores sem cartões redundantes, contagens reais de avaliados ativos, avaliações vigentes no mês e reavaliações previstas para hoje ou antes. Prioridade de abertura do cadastro, retomada de rascunho, proteção quando há risco conhecido, reavaliação, primeiro cadastro ou nova avaliação. Etapa do rascunho derivada da máscara real. Proteção de dados permanece visível. Nenhuma data de backup é inventada: o estado de cópia conhecido é limitado à sessão e não comprova cópia persistente.

## Evidências

- 313/313 testes Node em execução integral, antes do polimento final de CSS e rótulo; depois dele, 24/24 testes específicos (CONT13–20) e TypeScript integral/worker novamente aprovados.
- 491/491 verificações de diagnóstico nos dois artefatos, 0 FAIL e 0 BLOCKED no modo completo em HTML isolado; preservados 489 contratos anteriores e acrescentados OTIM10/11.
- Chromium/Playwright Python: sete módulos em 320x700, 390x844, 844x390, 768x1024 e 1366x768; modos Essencial/Avançado, teclado, CSV, paginação, perfil, análises, avaliação, rascunho protegido e PDF. Nova validação em 360x800 comprovou ação de primeiro cadastro, destaque de proteção e retomada de rascunho na etapa correta com texto preservado.
- Seis cenários de tema confrontados com a CONT16; os 21 tokens cromáticos/semânticos permanecem idênticos. Movimento reduzido, cores forçadas e impressão testados. CSP recalculada pelo build. Não é uma comparação integral de pixels nem auditoria de leitores de tela.
- Não foram alterados fórmulas, formato de cadastro, criptografia, armazenamento ativo ou navegação dos sete módulos. Compilações de inspeção e candidato permanecem separadas, produção bloqueada.

## Limites

Não há homologação de instalação PWA, IndexedDB nativo, persistência real da preferência no ambiente de navegador isolado, nove arquivos Node dependentes do Playwright, auditoria de dependências, migração definitiva, validação científica ou desempenho de memória em larga escala nesta rodada. A separação em @layer, generalização de todos os controles segmentados e redesenho das demais telas serão tratados nas próximas revisões, com testes para evitar regressão. GO inspeção fictícia, NO-GO produção. Próxima: CONT21, lista de avaliados e perfil.
