# EvoluForce CONT06 — correção de navegação e abertura em lotes

Base: CONT05. Versão 0.20.49-cont.6 (inspeção). Nenhum dado real migrado.

## Correção prioritária da interface
A barra inferior móvel tinha o atributo HTML `hidden`, prevalecendo sobre as regras responsivas devido a `[hidden] { display: none !important; }`. O botão antigo Módulos também estava oculto. Removido `hidden` do elemento `#menu-inferior`; a visibilidade fica sob controle do CSS responsivo. O menu lateral continua no desktop. Teste Chromium com conteúdo HTML carregado diretamente, em 390×844 e 1366×768, verificou as quatro rotas e a indicação de rota ativa. Não comprova instalação PWA ou armazenamento nativo.

## Migração 01–08
- 01: fila de gravação em pares preservada.
- 02: otimizações parciais preservadas; memória em larga escala ainda pendente.
- 03: leituras seletivas preservadas.
- 04: testes anteriores de estresse preservados, sem homologação integral.
- 05: particionamento autenticado preservado.
- 06: otimização parcial; ainda há leitura e materialização integral em alguns fluxos.
- 07: abertura em lotes de até 32 linhas, com verificação criptográfica, rejeição de linhas ausentes e confirmação final do manifesto. Três novos testes simulados passaram.
- 08: ensaio de 1.000 sessões/2.000 avaliações com edição, reabertura e SHA-256 aprovado (153 MiB, 3,727 s, 3.000 entidades reaproveitadas, duas recifradas). Adaptador em memória com leitura por lotes. O ensaio completo de 50 mil não foi repetido nesta rodada.

Testes: 8/8 na suíte de abertura e particionamento; duas dimensões do Chromium aprovadas para navegação. Não foi executada a regressão integral nesta rodada. A migração definitiva permanece desativada. GO para inspeção fictícia; NO-GO para produção.
