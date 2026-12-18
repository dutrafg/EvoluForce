# EvoluForce 2.0 — Beta.2-r09
## Central de diagnóstico ampliada e continuidade dirigida r02–r09

Base: Beta.2-r02 recuperada dos arquivos do usuário. SHA-256 da base: 09c8ab4aec908fa9cd6f17dfdb47e86977c95962df86688f9a1799a53fbbff06. O banco, a criptografia e os formatos de exportação preexistentes foram preservados. Revisão de inspeção, não release de produção.

## Escopo executado por revisão

| Revisão | Implementação realizada neste ciclo | Homologação |
|---|---|---|
| r02 | Auditoria dirigida dos vínculos, sessões órfãs, identidades e conflitos; 4 novos ensaios de repositório isolado | Parcial: testes nativos não executados |
| r03 | 30 cenários novos nos principais contratos, dados, medições, cronômetro, backup, PDF e cofre; corrigido arredondamento do cronômetro para zero | Testes sintéticos aprovados; nativos bloqueados |
| r04 | Ordenação cronológica independente da entrada, proteção contra PDF com identidade divergente (quando ID informado), duas regressões | Testes sintéticos aprovados |
| r05 | Rejeição explícita de envelope ou sal de backup com tipo inválido; teste de regressão | Testes sintéticos aprovados; não equivale a auditoria de segurança integral |
| r06 | Exportação JSON no início do resumo, distinção de falhas, CSS responsivo para contadores | Compilado; visual não homologado |
| r07 | Limpeza localizada da interface de diagnóstico e de CSS | Sintaxe aprovada; não representa limpeza integral do produto |
| r08 | Extração da criação do relatório JSON e fonte única de versão/revisão | Testes de contrato e build aprovados; refatoração localizada |
| r09 | Bateria de regressão, contagem dos três modos, unicidade de IDs, cancelamento e preservação de evidências | Parcial por dependências e navegador |

## Diagnóstico
- Rápido: 42 verificações (antes, 24).
- Completo: 92 verificações (antes, 59).
- Auditoria: 100 verificações (antes, 67).
- 33 novos cenários, 29 sintéticos e 4 nativos. Os IDs novos são estáveis (D-R03-*, D-R04-*, D-R05-*); os anteriores e as sete pendências externas foram preservados.
- A tela não mostra nomes individuais; progresso, cancelamento, resumo e exportação compacta. O JSON mantém etapas, módulos, natureza, duração, evidência e limitações.
- As operações de persistência dos novos cenários usam bancos fictícios isolados, com limpeza no encerramento. Não são acessados dados do cofre de trabalho.

## Evidências atuais (Node.js 24.24.0, ambiente sem IndexedDB nativo)
| Modo | PASS | FAIL | WARN | BLOQUEADO | Total |
|---|---:|---:|---:|---:|---:|
| Rápido | 32 | 0 | 2 | 8 | 42 |
| Completo | 68 | 0 | 2 | 22 | 92 |
| Auditoria | 72 | 0 | 2 | 26 | 100 |

Os bloqueios incluem as sete validações externas e limitações do ambiente (IndexedDB, OPFS e PWA), não equivalem a falhas confirmadas. Os avisos referem-se a APIs de estimativa de recursos. A auditoria Node executou os volumes sintéticos; não confirma reabertura de 50 mil registros nativos.

- 31/31 testes novos de regressão Node, incluindo os modos completos e cancelamento.
- Bateria geral: 93 PASS; 5 arquivos de teste não carregados por ausência de fake-indexeddb/auto. Não homologados.
- Verificação sintática: 68 arquivos, 0 falhas.
- Build PWA repetido com hashes idênticos.
- npm ci offline bloqueado por ENOTCACHED. ESLint e TypeScript estrito não executados nesta revisão.
- Playwright: Chromium não pôde iniciar por ausência do executável interno. Suíte visual e PWA não executada. Sem alegação de teste em dispositivo real.
- Nenhuma alteração publicada no GitHub ou Vercel.

## Próximo passo
Executar as dependências em ambiente compatível, rodar npm run check e as suítes de navegador, validar o modo Auditoria no Android e Windows com dados sintéticos, analisar o JSON e resolver falhas efetivas. R10 somente após esses resultados. As revisões acima cobrem alterações dirigidas; a auditoria integral de armazenamento, segurança, visual e refatoração de todo o aplicativo não está concluída.
