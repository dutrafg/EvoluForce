# EvoluForce CONT16 — Encerramento dos itens 16 e 20

Versão 0.20.49-cont.16. Base CONT15, commit 35a827ed1b6ea8187de553c32823afc75bd0c76a. Canal de inspeção, sem autorização de produção.

## Item 16 — Separação de distribuições

- `npm run build` gera inspeção em `dist/`, com piloto manual e harness de testes.
- `npm run build:candidato` gera candidato em `dist-candidato/`, sem harness e sem os três módulos de acionamento manual de ensaios. Controles experimentais permanecem inertes e ocultos no markup, por compatibilidade do DOM. Diagnóstico integral e sete módulos preservados.
- Cadastro candidato usa namespace IndexedDB próprio (`evoluforce-candidato-cadastro-v1`). Inspeção mantém o nome anterior, sem migração automática. Manifesto e versão de cache distinguem o candidato. Instale/teste em origens ou escopos PWA diferentes; preferências locais ainda podem ser compartilhadas na mesma origem.
- Ambos os canais aceitam somente dados fictícios. `--canal=producao` continua recusado com `BUILD_PRODUCAO_NAO_HOMOLOGADA`. O candidato não é uma build final homologada.

## Item 20 — Consolidação do CSS

- Blocos @media no CSS fonte: 24 para 19. Compacto: 5 para 1; médio: 2 para 1. Largo e condição complementar mantêm uma ocorrência cada. Exceções locais de tela estreita, impressão e acessibilidade preservadas.
- Corrigida diferença de margem de 2 px do card de semana após fusão dos blocos. Comparação de propriedades CSS calculadas em 180 cenários (15 dimensões, 12 estados/rotas por dimensão) sem diferenças, usando o mesmo HTML e alternando o CSS CONT15/CONT16; 11.685 elementos visíveis comparados ao longo dos cenários. Não é equivalência universal em todos os navegadores/estados.

## Evidências finais

- 308/308 testes Node em 47 arquivos não dependentes de Playwright Node, execução integral final, zero falhas. Cinco novos testes CONT16. As duas falhas iniciais MIGPARES01/02 eram causadas pela ausência da API Event no contexto VM do teste; corrigido o contexto sem alterar os casos ou o protocolo.
- 489/489 verificações internas em cada canal, incluindo execução e exportação do diagnóstico completo nos dois HTMLs reais em Chromium/Playwright Python. Nenhuma remoção de verificação.
- TypeScript integral e workers dos dois canais aprovados. Builds reproduzíveis. Navegação em cinco dimensões, seis cenários de tema comparados à CONT15, sete módulos nos dois canais, cadastro fictício, CSV, paginação, perfil, avaliação e PDF verificados no canal de inspeção. Isolamento de namespace testado em VM com adaptador simulado, não em IndexedDB nativo.
- Produção permanece bloqueada. Nove arquivos de testes Playwright Node não executados. Não repetidos homologação nativa, instalação/offline PWA, auditoria de dependências ou estresse de 50 mil sessões nesta revisão. Pendem otimização de memória em grande escala, migração definitiva e validação científica. Nenhuma fórmula, esquema de registros ou política criptográfica alterada.

## Veredito

Item 20 concluído no escopo testado. Item 16 implementado quanto à separação de canais; liberação final condicionada à homologação. Os 24 itens da auditoria têm implementação, 23 integralmente encerrados sob o critério estrito anterior, item 16 com produção ainda pendente. GO para inspeção e candidato de QA com dados fictícios; NO-GO produção. Não realizar deploy automático.
