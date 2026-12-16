# Matriz de homologação — F05-r07

| ID | Prioridade | Estado atual | Evidência e restante |
|---|---|---|---|
| F05-H01 | P0 gate | BLOCKED | 251 casos preservados; CAS, colisões e reservas ensaiados com Web Crypto e disco simulado. Navegação nativa bloqueada por ERR_BLOCKED_BY_ADMINISTRATOR. Teste nativo ampliado, não executado. |
| F05-H02 | P1 | PARCIAL/BLOCKED | Resgate autenticado, quota e rollback ensaiados no serviço/adaptador simulado. Teste nativo do formulário preparado. Falta navegador de origem segura. |
| F05-H03 | P1 | PARCIAL/BLOCKED | Tipagem strict, sintaxe, lockfile coerente estaticamente, build reproduzível e cobertura Node. npm ci sem cache, DNS indisponível, ESLint e auditoria atual não executados; cobertura integral pendente. |
| F04-H01 | P1 | BLOCKED | Política do worker e 4 testes VM preservados. Falta registro, atualização, offline nativos da r07 e instalação no sistema operacional. |
| F04-H02 | P2 | PARCIAL | 72 ensaios AX/teclado/reflow/alto contraste em Chromium. TalkBack/NVDA físicos pendentes. |
| F05-H04 | P2 | PARCIAL | Otimização da decodificação, troca de senha e descarte de snapshot implementados e testados em simulação. Falta homologação nativa, desempenho em hardware físico e avaliação do limite de leitura integral. |

**6 gates ainda abertos: 1 P0, 3 P1 e 2 P2.** Nenhum teste executado falhou na execução final; isso não significa ausência de defeitos ou GO. Sem autorização de uso de dados pessoais reais, sem F06 e sem deploy.
