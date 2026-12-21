# EvoluForce 2.0 — beta.2-r45 — consolidação local
Data: 21/12/2026. Base: código R30 e módulos recuperados do HTML R33 de inspeção. Não houve substituição da main, nem publicação nesta rodada. A numeração R34–R45 representa frentes de trabalho consolidadas na entrega, não doze commits/release independentes.

## Matriz de execução
| Revisão | Aplicação | Estado |
|---|---|---|
| R34 | Bloqueio de datas futuras na interface e persistência; legado preservado, excluído da análise enquanto futuro; PDF histórico sinalizado; UUID no PDF | Implementado |
| R35 | Ciclo de vida de telas; cancelamento de timers, listeners e URLs transitórias; testes de retenção | Implementado |
| R36 | De 119 para 137 verificações na auditoria; JSON compacto, cenários de datas, vigência, métodos, cobertura, PDF e volume | Implementado |
| R37 | Dashboard com avaliações recentes; identificação curta; filtros e últimas medições no perfil; ação principal sem duplicação | Implementado |
| R38 | Progresso de preenchimento, unidades e contexto de coleta; navegação guiada preservada; bloqueio de conclusão experimental | Implementado |
| R39 | Comparação recente e acumulada, seleção persistida durante sessão, favoritos de indicadores, cobertura e gráfico refinado | Implementado |
| R40 | PDFs técnico e executivo, multi-indicador, identificação completa, resumos consistentes e limite explícito de volume | Implementado |
| R41 | Refinamentos de leitura, responsividade, alvos de toque e atributos de acessibilidade | Implementado |
| R42 | Limpeza de recursos, redução de ações duplicadas, mensagens de estado e preferências isoladas | Implementado |
| R43 | Módulos de data, ciclo de vida e regressões; verificação sintática, TypeScript strict e suíte automatizada | Implementado |
| R44 | Homologação técnica local Chromium, IndexedDB, PWA e PDF; teste de 100 ciclos | Aprovado no ambiente local |
| R45 | Build determinístico, documentação, HTML independente, fonte e evidências | Candidata local |

## Evidências efetivamente executadas
- ESLint e sintaxe: 84 arquivos, 0 falhas. TypeScript strict: aprovado. Node: 149 testes, 149 aprovados.
- 23 suítes Python/Chromium, todas com código de saída zero após atualização das asserções que dependiam de textos e controles modificados na R33. Os testes de bloqueio experimental verificam que o botão impossível não está disponível, o aviso está visível e o rascunho persiste.
- Diagnóstico: rápido 55 PASS/1 WARN/7 BLOQUEADO (63); completo 121/1/7 (129); auditoria 129/1/7 (137). Zero FAIL. Cancelamento e isolamento também verificados.
- O aviso D034 trata da precisão limitada da estimativa do heap JS. Não equivale a comprovação de vazamento.
- HOM04: 25 ciclos passaram na bateria antiga. Teste adicional com mesma tela inicial/final, GC simétrica e 100 ciclos: listeners 92 → 92; heap 3.625.692 → 3.809.864 bytes (variação +184.172 bytes). Não prova ausência universal de vazamentos.
- HOM06: oito larguras 320–1920px, cinco destinos sem overflow; axe automatizado em 390 e 1440px e alvos >=44px na tela medida. Não equivale a auditoria completa de acessibilidade.
- IndexedDB nativo: 100, 1.000, 10.000 e 50.000 registros restaurados e reabertos; lote de 50.000 em 5.360 ms, reabertura 2.591 ms, nesse ambiente. Quota física bloqueada; falha simulada e rollback real por DataError passaram.
- PWA: fallback offline e atualização controlada passaram no Chromium; instalação e reabertura em dispositivo físico não verificadas.
- PDF gerado de fato: extração via pdftotext confirmou UUID e +25%/+50% da série fictícia. PDF executivo de 50.000 medições verificado em diagnóstico.
- Build repetido com SHA256 idêntico. A dependência npm não foi alterada; não se afirma nova auditoria remota npm/CI.

## Decisões e limites
- O PDF técnico limita o somatório de linhas a 10.000: exige reduzir o intervalo ou optar pelo executivo, não trunca silenciosamente.
- Registro legado futuro pode ser visualizado e corrigido, mas não compõe a vigência enquanto sua data for futura. Revisões superadas não são reativadas automaticamente.
- Comparações dependem de duas datas e contextos compatíveis; valores ambíguos no mesmo dia bloqueiam a comparação. Favoritos guardam apenas IDs do catálogo, sem dados pessoais.
- A entrada direta permanece; a proteção depende do perfil do dispositivo. Senhas de backup e migração de cofre legado permanecem quando necessárias.
- Força inferior e avaliação completa não podem ser concluídas enquanto o método estiver experimental. Não se atribui classificação científica não validada.
- Comparação de dois intervalos independentes (ex.: mediana do período A versus B) não foi criada nesta rodada; existem filtros de período e comparações recente/acumulada.
- Sete bloqueios externos: validação científica; instrumento; seletor real de pasta; quota/memória física; Android e Windows reais; direitos/privacidade; auditoria independente. NO-GO para uso profissional/produção até validação aplicável.
- A falha remota de estabilidade da R30 foi reproduzida como problema de risco e tratada nesta candidata; o CI remoto não foi executado nesta rodada. Próximo passo: inspeção do HTML e autorização para publicação da R45.

## Como conferir
HTML independente utiliza armazenamento separado de produção; não use dados reais. Para execução PWA, use a fonte e um servidor HTTP; siga README. Evidência JSON e logs em evidencias/beta2-r45. O diagnóstico mantém somente progresso/resumo e exportação JSON, sem lista de testes na tela.
