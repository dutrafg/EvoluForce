# Matriz de rastreabilidade F01–F20

| Fase | Requisito | Implementação | Teste | Evidência | Critério |
|---|---|---|---|---|---|
| F01 | Núcleo e cálculo | src/numeros.cjs | tests/nucleo.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F02 | Navegação e interface | src/interface/app.cjs | tests/navegador.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F03 | Engenharia e segurança | src/verificacoes/engenharia.cjs | tests/nucleo.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F04 | Identidade e armazenamento | src/armazenamento | tests/cadastro-nativo.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F05 | Cadastro e anamnese | src/avaliados | tests/cadastro.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F06 | Avaliação física | src/fisica | tests/fisica.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F07 | Antropometria e composição | src/fisica | tests/fisica.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F08 | Equipamentos e contratos | src/equipamentos | tests/equipamentos.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F09 | Sessões unificadas | src/sessoes | tests/sessao-nativa.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F10 | Seleção de equipamentos | src/interface/equipamento-seletor.cjs | tests/muscular-nativo.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F11 | Simetria | src/muscular | tests/muscular.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F12 | Motor científico | src/cientifico | tests/muscular.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F13 | Mobilidade e flexibilidade | src/funcional | tests/funcional.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F14 | Equilíbrio e funcional | src/funcional | tests/funcional-nativo.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F15 | Resistência e revisão | src/sessoes | tests/auditoria-sessao.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F16 | Mapas, postura e questionários | src/contexto.cjs | tests/contexto-nativo.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F17 | Evolução e Estatística | src/longitudinal | tests/contexto-longitudinal.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F18 | Relatórios PDF | src/relatorios | tests/relatorios-finais.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F19 | Backup e diagnóstico | src/diagnostico-modos.cjs | tests/historico-nativo.test.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |
| F20 | Homologação e engenharia | tools/check.cjs | tools/check.cjs | testes.log e diagnóstico | PASS no escopo automatizado; consultar pendências físicas |

## Rodadas planejadas

As referências abaixo indicam a evidência compartilhada da execução integrada. Não são homologações independentes de cada rodada.

- HOM01 — Hashes da base e build.
- HOM02 — Pendências e regressão.
- HOM03 — Catálogo científico.
- HOM04 — Contratos de equipamentos.
- HOM05 — Sessões unificadas.
- HOM06 — IndexedDB e identidade.
- HOM07 — Lint e tipagem.
- HOM08 — Veredito condicionado.
- F16-r01 — Contratos. Evidência nos testes e módulos da fase; consultar limitações.
- F16-r02 — Mapa corporal. Evidência nos testes e módulos da fase; consultar limitações.
- F16-r03 — Questionários. Evidência nos testes e módulos da fase; consultar limitações.
- F16-r04 — Postura. Evidência nos testes e módulos da fase; consultar limitações.
- F16-r05 — Integração. Evidência nos testes e módulos da fase; consultar limitações.
- F17-r01 — Motor longitudinal. Evidência nos testes e módulos da fase; consultar limitações.
- F17-r02 — Comparação. Evidência nos testes e módulos da fase; consultar limitações.
- F17-r03 — Estatística. Evidência nos testes e módulos da fase; consultar limitações.
- F17-r04 — Gráficos e filtros. Evidência nos testes e módulos da fase; consultar limitações.
- F17-r05 — Integração. Evidência nos testes e módulos da fase; consultar limitações.
- F18-r01 — Motor PDF. Evidência nos testes e módulos da fase; consultar limitações.
- F18-r02 — Identificação profissional. Evidência nos testes e módulos da fase; consultar limitações.
- F18-r03 — Relatório individual. Evidência nos testes e módulos da fase; consultar limitações.
- F18-r04 — Relatórios longitudinais. Evidência nos testes e módulos da fase; consultar limitações.
- F18-r05 — Inspeção PDF. Evidência nos testes e módulos da fase; consultar limitações.
- F19-r01 — Backup integral. Evidência nos testes e módulos da fase; consultar limitações.
- F19-r02 — Recuperação. Evidência nos testes e módulos da fase; consultar limitações.
- F19-r03 — Diagnóstico. Evidência nos testes e módulos da fase; consultar limitações.
- F19-r04 — Interface do diagnóstico. Evidência nos testes e módulos da fase; consultar limitações.
- F19-r05 — Logs e testes. Evidência nos testes e módulos da fase; consultar limitações.
- F20-r01 — Auditoria. Evidência nos testes e módulos da fase; consultar limitações.
- F20-r02 — Refatoração. Evidência nos testes e módulos da fase; consultar limitações.
- F20-r03 — Segurança e PWA. Evidência nos testes e módulos da fase; consultar limitações.
- F20-r04 — Interface e acessibilidade. Evidência nos testes e módulos da fase; consultar limitações.
- F20-r05 — Regressão final. Evidência nos testes e módulos da fase; consultar limitações.
