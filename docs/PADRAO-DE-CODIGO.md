# Padrão de código

Módulos CommonJS por responsabilidade, indentação de dois espaços, verificação TypeScript Strict por JSDoc e comentários em português. Regras de domínio ficam fora do DOM. Entradas externas são validadas antes da gravação. Funções de comparação preservam origem, unidades e identidade. Testes devem usar dados sintéticos e bancos isolados.

Executar `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` e `npm run check`. Para testes nativos, disponibilizar Chromium compatível com Playwright ou definir CHROMIUM_PATH. Revisar evidências e pendências antes de publicar.
