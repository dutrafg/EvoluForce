# EvoluForce F08-r02 · 0.8.1 — Complementação F06/F07/F08

Base: F08-r01 (0.8.0). EvoluFísico2 e produção intactos. Sem dados pessoais reais. F09 não iniciada.

## Implementação

Quatro campos BIA opcionais e escala visceral; nove dobras, quinze perímetros; JP7 masculino e feminino com identificadores próprios; somatórios de 7 e 9 dobras e de 15 perímetros; distribuição das espessuras em três regiões. Preservadas as fórmulas JP3 e a soma7. A interface utiliza o catálogo central de campos e apresenta resultados ausentes como não informados. A revisão e anulação mantêm escala, valores originais e ID. Nenhum dado antigo recebe medidas inventadas. A interface mantém Avaliados sem senha local e Perfil Unificado.

## Evidências executadas

- Diagnóstico: 354 PASS, 0 FAIL. Comparação exata dos primeiros 334 casos com o JSON r01.
- Node: 58 PASS, 0 FAIL (inclui Web Crypto real e persistência simulada).
- Chromium offline com HTML temporário: 68/68 novas verificações em 320, 360, 768 e 1440 px.
- Regressão Chromium: 72 cadastro + 72 acessibilidade + 95 física + 80 equipamentos + 60 perfil = 379 PASS.
- Total de interface e acessibilidade: 447 PASS. Ensaios em origem opaca; não demonstram persistência IndexedDB ou instalação PWA.
- TypeScript Strict e worker: PASS. Sintaxe: PASS. Build repetido: hashes idênticos.
- ESLint: bloqueado, executável ausente. Os dois arquivos de teste nativo não iniciaram os ensaios por módulo Playwright Node ausente (falhas de carregamento, não testes funcionais aprovados). npm ci, auditoria de dependências e cobertura integral não reexecutados.

## Veredito

Implementação complementar aprovada nos testes executados. NO-GO integral para uso real e produção. F09 não iniciada. Confirmar modelo, unidades e manual BIA; homologar os procedimentos anatômicos e protocolos; testes nativos e dispositivos físicos ainda pendentes. Não foi implementado agrupador de sessões, avaliação postural, gráficos longitudinais ou PDF nesta revisão.

## Reproduzir

`npm run build`, `npm run typecheck`, `npm run test:core`, `python tools/validar-complementos.py`. Os demais scripts Python em tools testam regressões; `npm test` e `npm run check` requerem dependências de desenvolvimento. Evidências r02 em evidencias/f08-r02 e arquivos de execução identificados no JSON de qualidade. Consultar CONTRATOS-COMPLEMENTARES-F08-r02.md.
