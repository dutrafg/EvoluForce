# EvoluForce 2.0 — Beta.1-r12
## Escopo e decisão
Base exclusiva: fonte Beta.1-r11, SHA-256 f0ef4ca191582df4baafea04126e7b5803e312028ae72523b1a0de45dfd2b805. Sem publicação. Candidata de inspeção, não homologada para uso profissional real.
 
## Implementação
- Central separada da tela de ajustes; modo rápido, completo e auditoria, controles de cancelamento, progresso, agrupamento e JSON schema 2. Sem acesso à base real.
- Banco isolado por UUID, cifragem real, abertura e remoção confirmada; restauração cooperativamente cancelável antes do commit. OPFS em diretório exclusivo, removido ao finalizar. Nenhum seletor de pasta real é invocado.
- Cenários de integridade, identidade, cadastro e preferências, concorrência/rollback, autosave, recuperação, senha errada, histórico/snapshot, backup, recusa de permissão simulada, PDF completo/executivo/período, avaliação funcional e muscular, evolução/estatística, contexto seguro e capacidade.
- Debounce compartilhado entre formulário e testes; extração de cenários, dados e sandbox. CSS aditivo mínimo; cinco destinos preservados. Os três arquivos do motor PDF HOM35 são byte a byte iguais aos originais r11.
- Relatório limita-se a estados, módulos, natureza, duração, métricas e mensagens fixas; não contém registros privados ou senhas.
 
## Resultado final
Ver evidencias/r12/DIAGNOSTICO-FINAL.json. 60 testes Node aprovados. Três modos executados na interface real (15/41/49 PASS, zero FAIL; cinco bloqueios externos por modo). Cancelamento inicial e durante fluxo de volume verificado; ambos com cenários não executados explicitamente. A auditoria restaurou e reabriu 100, 1.000, 10.000, 50.000 registros no IndexedDB nativo. A regressão de carga usa também 3.000 registros mistos (1.000 avaliados + 2.000 sessões). Migração nativa 1→2 com 100 registros cifrados e snapshot recuperado aprovada. A interface HTML e PWA foram testadas em Chromium. Os testes de quota nativa via CDP seguiram bloqueados porque o navegador não aplicou a imposição; rollback transacional por erro real e simulação de estimativa comprovados.
 
## Memória
O navegador headless padrão retornou estimativas de heap quantizadas (10.000.000 bytes repetidos), insuficientes para inferir crescimento de memória. A amostragem adicional CDP com informação precisa mediu 45 amostras, 154.103.700 bytes de máximo observado e 91.018.668 bytes ao final, sem GC forçado. Não representa pico exato, memória total, vazamento comprovado nem limite de Android/Windows. Não há SLA de tempo/heap aprovado pelo usuário.
 
## Bloqueios
- Validação científica independente e instrumento/método de força inferior.
- Seletor e revogação de pastas do sistema em Windows/Android físicos. OPFS nativo e falhas simuladas não substituem interação física.
- Instalação e reabertura offline no aparelho real; execução offline e atualização Chromium automatizadas verificadas.
- Quota física/disco cheio e perfil de memória do aparelho, além de revisão de segurança e acessibilidade humanas.
- Testes da interface, acessibilidade, migração nativa e perfil CDP são regressões externas: não são executados pelo botão da central. O botão testa contratos, fluxos de domínio e APIs locais e não automatiza interação com a própria interface.
 
Status: GO para inspeção com dados fictícios; NO-GO para produção. Os bloqueios não tiveram aprovação presumida.
