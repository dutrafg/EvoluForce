# EvoluForce CONT14 — Relatório técnico

Versão 0.20.49-cont.14, canal de inspeção. Base CONT13, commit 9a39e998f38a995bbe31d11c2ddcd7ea1e741933 da branch desenvolvimento.

## Itens 21–24

- 21: unificar os tokens escuros em `tools/tema-escuro.css`; retirar o arquivo separado de estados. Tokens claros de estados foram movidos à declaração inicial para preservar a precedência da cascata. A build gera os modos escuro automático e explícito com a mesma fonte. Os 21 tokens semânticos comparados mantêm exatamente os valores calculados da CONT13 em seis combinações de tema e ambiente.
- 22: reduzir 16 para 14 usos de `!important`. A regra de ocultação da física era redundante diante de `[hidden]`; a largura do seletor de cor funciona com a especificidade existente. Mantidas as proteções de ocultação, movimento reduzido e impressão. Não remover prioridades de acessibilidade apenas para reduzir a contagem.
- 23: remover `aviso-inspecao`, `equip-tipo`, `grupo-menu` e `secao-cabecalho`, sem referências encontradas na interface, template, código e testes. Mantidas classes de estado potencialmente dinâmicas (`warn`, `not_applicable`, `na`). Removida a regra de configuração que procurava cards diretamente no painel antigo, agora estruturado em seções próprias.
- 24: eliminar todos os seletores CSS `:has()`. Estado explícito da abertura do perfil sincroniza `hidden` e `data-perfil-aberto`; a lista ocupa a largura integral quando o perfil está fechado e permanece ao lado do perfil em desktop. No celular, a lista fica oculta durante a consulta. O evento nativo `toggle` sincroniza a expansão de ações da avaliação, ignorando eventos de elementos substituídos. Classes explícitas mantêm os estilos de campos de texto longo, decimal e opções. Não há observador global do DOM nem nova sessão de dados. A remoção do seletor não implica suporte universal a navegadores antigos: outras APIs e recursos CSS mantêm seus requisitos próprios.

## Evidências

- 298/298 testes Node em 45 arquivos independentes de Playwright, execução integral final, zero falhas. Quatro testes novos. Nove arquivos dependentes de Playwright Node não executados nesta revisão.
- 487/487 verificações internas, incluindo OTIM06 e OTIM07. Preservados IDs, nomes e ordem das 485 verificações anteriores por SHA-256.
- TypeScript integral e Service Worker aprovados. Compilação reproduzível; solicitação de build de produção recusada (`BUILD_PRODUCAO_NAO_HOMOLOGADA`).
- Chromium/Playwright Python: sete módulos em 320x700, 390x844, 844x390, 768x1024 e 1366x768. Perfil com lista em desktop e lista oculta no celular, retorno à listagem, menu de ações expandido/recolhido, rascunho protegido, cadastro fictício, CSV de homônimos, filtro e exportação CSV, histórico, evolução, estatística, conclusão e download de PDF aprovados.
- Seis combinações de tema (claro/escuro explícitos, sistema claro/escuro, externo claro/escuro) com 21 tokens confrontados com o HTML CONT13. Ocultação, largura do campo de cor, movimento reduzido, impressão e cores forçadas testados. A comparação é de valores CSS calculados, não de todos os pixels em todos os navegadores.
- HTML de inspeção: 1.039.294 → 1.040.598 bytes. Não foi medido desempenho de memória nesta revisão.

## Limites e continuidade

Itens 21–24 implementados. Auditoria: 21 dos 24 itens integralmente concluídos; 16 (produção homologada), 17 (separação residual de listagem renderizada, backup e piloto) e 20 (consolidação física de blocos CSS) parcialmente implementados. Os sete módulos permanecem acessíveis, sem alterações em fórmulas, esquema de dados ativos ou criptografia. Pendente homologação nativa de IndexedDB, instalação PWA, auditoria de dependências, validação científica e repetição do ensaio de 50 mil sessões; migração definitiva desativada. GO para inspeção com dados fictícios, NO-GO para produção. Próxima CONT15: fechar pendências residuais e consolidar auditoria/homologação, sem deploy automático.
