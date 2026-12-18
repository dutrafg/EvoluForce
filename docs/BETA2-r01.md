# Beta.2-r01 — estabilização de engenharia

Revisão de infraestrutura, sem mudança da versão de execução 2.0.0-beta.2. Ajustado o requisito Node do manifesto e lockfile para corresponder ao Chromium declarado. Acrescentadas 11 suítes Python existentes à CI, totalizando 19 scripts de navegador. Nenhuma suíte removida.

## Evidências locais
- Integridade do pacote original: 9/9 hashes.
- Sintaxe: 65 arquivos, zero falhas.
- Build: dois builds com hashes idênticos (5cd92506a5a44ae2).
- Node: 62 testes aprovados; 5 arquivos de teste bloqueados por ausência de fake-indexeddb/auto.
- npm ci offline: ENOTCACHED; Node local 22.16.0 abaixo do requisito corrigido.
- TypeScript: bloqueado por ausência de @types/node. ESLint e navegador não executados nesta revisão.
- CI ampliada ainda não executada remotamente.

Implementação de infraestrutura concluída; homologação r01 parcial. Nenhuma alteração em dados, fórmulas ou interface. Não publicado. Próximo passo: executar CI em Node 24 com dependências disponíveis e corrigir falhas reais antes de liberar r02.
