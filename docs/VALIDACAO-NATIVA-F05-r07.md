# Validação externa restante — F05-r07 (0.5.6)

Utilizar exclusivamente dados fictícios. Não publicar em produção. Testar sobre o ZIP oficial r07, sem modificar políticas administrativas do ambiente. Em ambiente autorizado com Node 24 e acesso ao npm:

1. `npm ci`, `npx playwright install --with-deps chromium`, `npm run check`. Preservar saída e evidências. `npm run test:core` não substitui `npm test`.
2. Executar `node --test --test-concurrency=1 tests/cadastro-nativo.test.cjs tests/navegador.test.cjs` para persistência, duas abas, colisão de ID excluído, reabertura, quota, rotação, resgate, backup e PWA. Executar com CHROMIUM_PATH somente se for um navegador autorizado e compatível. Não ignorar FAIL ou BLOCKED.
3. Conferir IDs homônimos em duas abas, conflito de revisão, fechamento e reabertura, exclusão seguida de colisão forçada, backup conflitante, senha antiga recusada após troca, cópia anterior removida no mesmo commit, quota sem perda do envelope confirmado. Testar corrupção do atual e resgate sem alteração da base. A cópia anterior pode conter exclusões posteriores ausentes: não substituir a base atual.
4. Testar pelo formulário em origem HTTPS de homologação ou localhost confiável; exportar e importar em contexto isolado. Testar senha incorreta, arquivo adulterado e recuperação. Verificar bloqueio por inatividade, troca de senha, download e limpeza dos campos.
5. Instalar PWA em Android e Windows por origem autorizada; abrir pelo ícone, confirmar offline após fechar, atualizar e verificar persistência. Não usar o HTML isolado como prova de instalação.
6. Em TalkBack e NVDA, revisar rótulos, foco, erros, status, diálogos, formulário, backup e bloqueio. Registrar ambiente, versão, passos e resultado. Medir abertura do cofre, edição, backup e troca de senha em hardware alvo com 100, 1.000 e 10.000 perfis, dentro do limite de 8 MiB.

Registrar separadamente os resultados nativos, os simulados e a evidência física. Não liberar dados reais ou F06 enquanto o gate P0 não estiver comprovado; GO integral depende de todos os critérios obrigatórios.
