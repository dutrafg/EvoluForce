# EvoluForce 2.0 — relatório de construção inicial F01–F12

**Versão:** 2.0.0-alpha.1  
**Referências:** prompt mestre 2.0 aprovado, documentação mestra HOM34 (570 linhas), revisão científica HOM21.  
**Decisão:** NO-GO para estágio de produção; candidata de desenvolvimento. Todas as 12 fases foram abordadas; nenhuma é declarada integralmente homologada.

## Situação por fase

| Fase | Implementado ou iniciado | Pendência / nível de aceite |
|---|---|---|
| F01 | Arquitetura separada, UUID v4, reserva de ID, registros cifrados, manifesto autenticado, CAS por revisão, origem IndexedDB e migração 1→2 | Contrato em memória aprovado; IndexedDB real, testes de quota e escala criptografada, TypeScript e ESLint não comprovados |
| F02 | Cadastro, busca, edição, perfil e arquivamento/reativação, vínculo pelo UUID | Fluxo navegador e histórico ampliado, exclusão controlada e retenção definitiva pendentes |
| F03 | Shell responsivo, quatro destinos, componentes, tema claro/escuro/sistema, CSS único | Paletas adicionais, modos Essencial/Avançado completos, teste visual e axe pendentes |
| F04 | Coleta, rascunho persistido por ação, revisão, conclusão, anulação, IDs de testes, proteção contra saída com alterações | Força bloqueada, tentativas musculares, cronômetro, edições versionadas e validação nativa pendentes |
| F05 | Cadastro e seleção de equipamento com edição histórica | Edição de equipamento na interface, validação independente e protocolos de força pendentes |
| F06 | Seis testes SFT, protocolo Cooper, validação de decimais/zero, cálculo indireto VO2máx, média, velocidade | Classificações SFT não integradas; validação científica independente e limites populacionais pendentes |
| F07 | Filtros por UUID/protocolo/data, evolução, estatística e gráfico sem juntar protocolos incompatíveis, tabela equivalente | Indicadores de força e gráficos avançados; regressão visual e séries complexas pendentes |
| F08 | PDF completo/executivo textual, páginas reais, WinAnsi, CSV e parecer | Fidelidade completa, gráficos no PDF e revisão profissional pendentes |
| F09 | Backup cifrado manual, snapshots locais diários retidos (3), exportação de snapshot e restauração atômica conservadora | Restauração em base não vazia, simulação abrangente de conflitos, testes de interrupção e volumes reais pendentes |
| F10 | Diagnóstico rápido/completo/auditoria, cancelamento, volumes sintéticos, sem dados pessoais | Catálogo ampliado, lotes internos de 16, latência sob carga e estados ambientais completos pendentes |
| F11 | Manifest, ícones, service worker, cache versionado, atualização controlada, build reproduzível com checksums | Chromium, instalação PWA real e retomada offline não executados |
| F12 | Testes Node, verificação sintática, PDF validado por extração, hashes, pipeline CI configurado | CI remoto, lint completo, TS, acessibilidade integral, auditoria independente e dispositivos físicos pendentes |

## Evidências executadas

- Node: **24 PASS / 0 FAIL** (inclui contratos de repositório usando adaptador em memória), `evidencias/check.log`.
- Identidade e validação sintética: 100, 1.000, 10.000 e 50.000 registros; não é ensaio de escrita física em IndexedDB.
- Diagnóstico executado em Node: 9 PASS, 1 BLOQUEADO, 1 NÃO EXECUTADO, `evidencias/diagnostico.json`.
- Verificação sintática de 17 arquivos CJS: 0 falhas; zero !important no CSS. ESLint e TypeScript indisponíveis.
- PBKDF2-SHA256 com 600.000 iterações, AES-GCM 256, IV 12 bytes, tag 128 bits, chave não exportável e autenticação antes do JSON: ensaios de contrato passaram.
- Falha simulada de persistência, concorrência e reserva de ID, restauro e tamper: ensaios de contrato passaram. Não substitui banco real.
- npm ci offline concluído; nenhuma dependência npm de produção. Auditoria externa e de cadeia completa não executada.
- Build reproduzido e hashes dos oito assets conferidos.
- PDF fictício aberto pelo extrator pdftotext: acentos e medida de 12 repetições reconhecidos. Não equivale a revisão visual de todos os relatórios.
- Chromium: tentativa real bloqueada por executável do navegador ausente. Fluxo automatizado preparado em test/browser.py. Nenhum teste IndexedDB, instalação, offline ou acessibilidade do navegador foi declarado PASS.
- Não foi feito deploy, publicação, envio ao GitHub ou geração de HTML de inspeção separado.

## Decisões de engenharia e científicas

1. Implementação independente: módulos antigos não foram reaproveitados como código.
2. Unidade de força permaneceu bloqueada conforme prompt, sem inferir N, kgf ou outra unidade.
3. A revisão HOM21 documenta sobreposições, lacunas e divergências entre unidades da fonte adaptada e referência original. Sem definição científica, a nova geração não classifica SFT. Fontes: https://www.cefid.udesc.br/arquivos/id_submenu/1173/senior_fitness_test.pdf e https://pubmed.ncbi.nlm.nih.gov/22613940/ .
4. Cooper: estimativa indireta 22,351 × distância em km − 11,288, conforme equação (2) de https://pmc.ncbi.nlm.nih.gov/articles/PMC9515446/ ; resultados não positivos suprimidos, sem classificação ou diagnóstico. Validação populacional e profissional pendentes.
5. Restauração exige cofre vazio; essa restrição evita substituição perigosa nesta primeira versão. Não há migração automaticamente da geração anterior.
6. As evidências são da nova geração e não herdadas de HOM34/HOM35.

## Próximo passo

Prioridade P0: executar integração Chromium real (incluindo fechamento, reabertura, concorrência, quota, rascunho, restauração e offline), revisar segurança/persistência, resolver unidade da força, integrar normas somente após validação e concluir os critérios especificados. Prioridade P1: revisão visual, perfil e equipamentos, gráficos e relatório, CI e acessibilidade, lint e TypeScript. Continuar em revisões incrementais sobre alpha.1, sem reconstruir novamente.
