# Homologação F01–F20

Versão 0.20.0, revisão F20-r01, canal de inspeção.

**Veredito NO-GO integral para produção e dados pessoais reais.** O desenvolvimento e os testes disponíveis utilizam dados sintéticos. Nenhuma publicação foi realizada.

A base oficial F15-r02 teve seus oito hashes conferidos. Lint e tipagem da base passaram. O teste nativo de quota da base apresentou diferença neste Chromium, pois a escrita excedente foi aceita apesar da quota simulada. A regressão posterior deve ser consultada nos logs finais.

## Resultado da execução final

- Diagnóstico interno: 391 PASS, 0 FAIL.
- Etapas do comando mestre: dependencias-instaladas PASS, lint PASS, tipos PASS, build PASS, build-repetido PASS, build-reproduzivel PASS, testes PASS, cobertura PASS, registro-npm PASS, auditoria-dependencias PASS, metas-cobertura PASS.
- Instalação PWA física: BLOCKED.
- Cobertura medida: {"lines": {"total": 5971, "covered": 4603, "skipped": 0, "pct": 77.08}, "statements": {"total": 5971, "covered": 4603, "skipped": 0, "pct": 77.08}, "functions": {"total": 515, "covered": 387, "skipped": 0, "pct": 75.14}, "branches": {"total": 2249, "covered": 1850, "skipped": 0, "pct": 82.25}, "branchesTrue": {"total": 0, "covered": 0, "skipped": 0, "pct": "Unknown"}}.
- O ensaio de 50.000 rascunhos da base e a estatística sintética de 50.000 valores da auditoria têm escopos diferentes. Não comprovam 50.000 avaliações completas.
- PDFs de exemplo foram renderizados com Poppler e inspecionados visualmente. Impressão física permanece pendente.

## Escopo e limitações

As fases foram desenvolvidas e testadas em conjuntos integrados. Os marcos F16–F19 são reconstruções de inspeção da base final com recursos posteriores ocultos na interface, e contêm parte do código de fases posteriores. As 33 rodadas planejadas não possuem 33 execuções independentes de homologação. A matriz registra a evidência disponível por rodada.

A validação de equipamento físico, instalação em Android e Windows, leitores de tela e revisão clínica independente seguem pendentes. O armazenamento local depende de origem segura, IndexedDB, Web Crypto e políticas do navegador. A credencial local permite acesso a quem controla o mesmo perfil.
