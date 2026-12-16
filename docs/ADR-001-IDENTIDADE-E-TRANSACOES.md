# ADR 001 — Identidade e transações

## Decisão

Persistir reservas e exclusões junto do estado relacional em uma única transação IndexedDB. Gerar UUID v4 com Web Crypto e conferir reservas na transação. Manter origens independentes para verificar conflitos de importação. Exigir o ID esperado na edição.

## Consequências

As transações de escrita são serializadas entre conexões do mesmo banco. O conjunto é validado integralmente e limitado a 10.000 entidades. Essa estratégia simplifica a prova de consistência e aumenta o custo de escrita conforme o conjunto cresce. Antes de ampliar o limite, avaliar lojas e índices separados com transações abrangentes.

O formulário de cadastro, a autorização de contexto de cada avaliação e o tratamento de homônimos na interface pertencem à F05. A identidade sintética não contém nomes. Um vínculo novo precisa ser conferido pelo contexto de cadastro na F05.
