# EvoluForce — CONT04 (0.20.49-cont.4)

Base exclusiva: CONT03. Lote 03–04: reduzir leituras integrais do adaptador incremental e executar estresse ampliado. Sem mudança de formato, sem migração real, sem ativar o armazenamento experimental por padrão.

## 1. Lote 03 — leituras seletivas

- `src/armazenamento/incremental-transacao.cjs`: substituída a leitura de todos os valores da loja `linhas` por enumeração das chaves e leituras direcionadas dos registros ativos. Para a operação histórica, incluem-se os registros referenciados pelas cópias. Para a publicação, incluem-se também colisões de chaves candidatas com registros históricos, preservando a verificação exata das cifras. A coleta de lixo utiliza chaves, sem ler valores que serão descartados.
- Fila de até 32 requisições de leitura, continuada em eventos da mesma transação; a fila de escrita de dois registros por vez permanece intacta. O CAS continua comparando a geração ativa integral e a publicação do manifesto continua atômica. Uma chave ausente, duplicada ou incompatível provoca falha; o descarte de uma candidata também recusa chaves órfãs. Gerações antigas sem `ids-atual` mantêm leitura compatível integral.
- O ganho é evitar materializar cifras de gerações históricas não solicitadas. A lista de chaves e os metadados históricos ainda são carregados; a geração ativa ainda é materializada e autenticada integralmente. Não é leitura paginada do estado inteiro e não há medição nativa de melhoria de latência ou memória.
- Cinco testes novos com simulador de fila transacional (não é IndexedDB): histórico seletivo, CAS com adulteração, colisão histórica e limpeza, ausência de chave ativa e compatibilidade legada/duplicidade. Duas verificações sintéticas novas do plano de leitura.

## 2. Lote 04 — estresse

| Volume | Resultado | Observação |
|---|---|---|
| 10.000 sessões / 20.000 avaliações | PASS | Publicação inicial, edição de um cadastro e verificação final SHA-256; 30.000 linhas reaproveitadas, 2 recifradas; 69.619 ms totais, 29.892 ms para delta, RSS máximo 968 MiB. |
| 50.000 sessões / 100.000 avaliações planejadas | FAIL | `LIMITE_ITEM_INCREMENTAL` ao cifrar o índice da primeira geração; teto de 24 MiB por item preservado; sem publicação confirmada. |
| Plano de leitura de 200.002 chaves sintéticas | PASS | 150.002 ativas selecionadas, 50.000 históricas não solicitadas excluídas; 222 ms. Não mede criptografia, I/O ou banco real. |

Os ensaios completos usam Web Crypto/Node e adaptador em memória, não o adaptador IDB modificado. Não atribuir a eles ganho de leitura física. O consumo de memória de 10 mil continua elevado; não demonstrou redução frente à CONT02, cujos ensaios não foram controlados para comparação de desempenho. Não reduzir os controles de integridade ou elevar o limite de 24 MiB para maquiar o resultado de 50 mil. O próximo desenho deve particionar o índice autenticado e planejar uma leitura incremental dos segmentos, com compatibilidade e transação segura.

## 3. Testes e gates

- Diagnóstico interno: 474/474, zero falhas, sem acesso a dados reais.
- Regressão Node sem Playwright: execução inicial 261 aprovados/3 falhas (264 casos). As três falhas eram contagens históricas que incluíam indevidamente o domínio MIGPARES, inclusive os dois casos já existentes. Corrigidos os filtros, preservadas as contagens originais e todos os casos do diagnóstico. Reexecução específica: 3/3. A suíte focada final (incluindo o quinto teste novo) passou 26/26. São 265 casos distintos aprovados após reexecuções, não uma única regressão integral final.
- TypeScript da árvore de dependências de interface: PASS. Build reproduzível por comparação SHA-256 de duas compilações: PASS.
- IndexedDB nativo via Playwright: BLOCKED, `ERR_BLOCKED_BY_ADMINISTRATOR` na origem de teste. Não contornado. Auditoria de dependências e validação científica não executadas nesta rodada.

## 4. Próximo lote

05: particionar o índice cifrado de forma autenticada e compatível com versões anteriores; proteger integridade, referências, ordem, limite e recuperação. 06: retomar o ensaio de 50 mil sessões e reduzir a materialização de estados completos, com limites de memória e evidências. R51–R54 continuam parciais; R55/R70 pendentes. A reorganização visual recuperada foi preservada. **GO somente para inspeção com dados fictícios; NO-GO para produção.**
