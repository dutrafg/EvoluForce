# EvoluForce CONT15 — Fechamento residual e homologação de inspeção

Base exclusiva CONT14, 0.20.49-cont.14, commit c3d70df2d1d6d2add4958fee109fc972c2d523df. Revisão 0.20.49-cont.15. Não há deploy autorizado.

## Fechamento das pendências da CONT13

- Item 17: listagem, backup e interface do ensaio extraídos em três módulos, além dos seis anteriores. O coordenador passa de 33.609 bytes para 23.461 bytes; mantém gestão de sessão, fila de escrita, proteção e resgate. Nenhuma sessão persistente paralela criada pela UI. A paginação recalcula a última página após redução de registros, e o estado dos botões é restaurado após a operação. Backup revalida a identidade da sessão antes da importação/descarte e após operações assíncronas. Piloto revalida a geração antes de abrir a base isolada. A migração definitiva não foi ativada.
- Item 20: cinco blocos finais do breakpoint compacto foram combinados preservando a ordem relativa; nove ocorrências da consulta passaram a cinco, e o total de blocos @media caiu de 28 para 24 na folha fonte. As quatro separações restantes foram mantidas deliberadamente para não deslocar regras que interagem com a cascata, base e breakpoints menores. A meta literal de uma única ocorrência compacta não foi atingida. A centralização das condições e a consolidação física parcial estão implementadas. Nenhuma garantia de equivalência de todos os pixels em todos os estados.

## CONT15 — resultados reais

- Regressão de base sem Playwright Node: 298/298. Regressão seguinte: 302/302, 46 arquivos, quatro novos testes. Após corrigir o servidor de atualização, os cinco casos específicos passaram (5/5). Total de 303 casos distintos aprovados em execuções combinadas, não uma única execução final de 303.
- 488/488 verificações internas; OTIM08 acrescentada. Preservada a ordem e identidade dos 487 casos anteriores. TypeScript integral e worker passaram. Build de inspeção reproduzível; build de produção recusada.
- Chromium isolado: sete módulos em cinco dimensões (320x700, 390x844, 844x390, 768x1024, 1366x768), perfil, avaliação, histórico, geração de PDF, CSV e homônimos, temas, paginação com 51 cadastros, arquivamento na última página, retorno à página válida e reativação. Seis cenários de tema equivalentes nos 21 tokens confrontados. Acesso em contexto HTML isolado, não em IndexedDB nativo.
- Ensaio integral de 50.000 sessões/100.000 avaliações: PASS em Node Web Crypto e adaptador em memória com leitura em lotes, publicação inicial de 150.150 linhas e 148 segmentos, edição incremental (2 entidades recifradas, 150.000 reaproveitadas; 1 segmento gravado, 147 reaproveitados), reabertura independente e hash SHA-256. Tempo do ciclo 177.977 ms; delta 66.931 ms; pico RSS 1.709 MiB. GC explícito; não mede desempenho de smartphone nem disco real. Otimização de memória em escala permanece pendente.
- Corrigida a validação de revisão no servidor de teste para permitir `-cont.N`, recusando entradas de código e quebra de linha; ensaio de atualização real do worker ainda exige execução nativa.

## Bloqueios e decisão

- Nativo/PWA: tentativa normal no loopback retornou `ERR_BLOCKED_BY_ADMINISTRATOR`. Não houve tentativa de contornar a política. Os testes nativos de IndexedDB, backup/restauração real, migração definitiva, atualização e funcionamento offline e instalação em dispositivo permanecem pendentes.
- `npm ci --offline --ignore-scripts`: ENOTCACHED. `npm audit`: EAI_AGAIN no registro npm. Auditoria, lint/cobertura completa com dependências e os nove arquivos de testes Node que dependem do Playwright não foram concluídos. Não há evidência de ausência de vulnerabilidades.
- Validação científica/física e de privacidade independente ainda pendente. Não houve alteração nas fórmulas ou esquema do armazenamento ativo.
- Item 16 permanece parcial: build de inspeção completa e produção bloqueada; não se fabricou homologação. Item 17 implementado; item 20 consolidado parcialmente (meta literal não cumprida). 22 dos 24 itens concluídos, dois parciais. A CONT15 consolida a homologação possível, mas não autoriza dados reais.

**GO para inspeção fictícia; NO-GO para produção.**
