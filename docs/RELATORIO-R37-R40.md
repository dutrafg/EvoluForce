# EvoluForce — consolidação R37 a R40 (0.20.39)

Base exclusiva: F20-r36, 0.20.35. Uma entrega consolidada r40; não foram geradas quatro distribuições intermediárias. Sem novos módulos e sem implantação. O armazenamento ativo permanece v1 e não recebe migração automática. Nenhum dado real utilizado.

## R37 — Armazenamento (implementação parcial)
- Serialização por registros em partes de até 1 MiB, sem formar o JSON integral como uma única string na cifra. Mantém o formato experimental v2, AES-GCM, AAD, validações globais e teto de 256 MiB. Somente o caminho experimental pode validar até 100 mil registros físicos; o caminho ativo mantém o limite original de 50 mil registros e 24 MiB.
- O CAS da geração segmentada confere também os segmentos autenticados dentro da mesma transação antes de apagar ou publicar. Teste de corrida simulado altera a cifra sem modificar manifesto e comprova ausência de escrita.
- Ensaio sintético de volumes com duas avaliações físicas, duas preensões, três testes funcionais, mapa, postura e questionário por sessão. Web Crypto real e conferência por SHA-256 da base normalizada após reabertura. Resultados em `evidencias/ESTRESSE-EVOLUFORCE-F20-r40.json`.
- O ensaio de 50 mil sessões passou com 198 segmentos e pico de 1826 MiB de RSS. Ainda é um snapshot completo, não um banco indexado com alterações parciais e consultas paginadas. A abertura reconstrói todo o JSON. A memória elevada impede conclusão de adequação a dispositivos móveis. Não há evidência de quota nativa, persistência, recuperação após desligamento ou migração definitiva em produção.

## R38 — Segurança (implementação parcial)
- Migração local não reserva uma credencial antes do commit: a publicação da credencial e do envelope rotacionado ocorre na mesma transação CAS. Se houver falha de quota simulada, o envelope anterior e a ausência da credencial são preservados. Rotação comum remove a credencial automática obsoleta. Senha errada continua recusada antes de escrever.
- A credencial automática armazenada na mesma origem ainda não representa autenticação real de usuário. Permanecem pendentes controle de acesso, política de retenção e exclusão de cópias externas, avaliação de privacidade/LGPD e qualificação física dos instrumentos. Não há proteção contra rollback malicioso por quem controla todo o armazenamento.

## R39 — Refatoração e PDF (implementação parcial)
- Normalização de CR, CRLF e separadores Unicode em quebras de linha. Títulos longos passam a receber aviso de abreviação em vez de truncamento silencioso. Gráficos normalizam os extremos antes da subtração para impedir coordenadas NaN/Infinity, sem modificar valores de avaliações.
- PDF sintético gerado, renderizado e inspecionado; texto extraído preserva acentos e substituições explícitas. Continua WinAnsi, não Unicode integral. Consolidação CSS: inspeção com parser PostCSS de declarações adjacentes idênticas não encontrou duplicatas removíveis; a folha foi preservada por falta de evidência de regressão visual. Revisão visual integral e impressão física pendentes.

## R40 — Auditoria e testes
- 209/209 testes Node selecionados, incluindo sete novos casos; zero falhas. Duas tentativas sequenciais anteriores foram interrompidas pelo limite do executor; a regressão final completa selecionada com concorrência 4 terminou com sucesso (`evidencias/regressao-node-r40-final.log`). Não inclui suítes Playwright.
- 459/459 verificações internas; quatro novas verificações de diagnóstico. TypeScript de código e worker aprovado. Duas compilações consecutivas com hashes SHA-256 idênticos.
- Chromium nativo: ERR_BLOCKED_BY_ADMINISTRATOR em localhost antes de executar o roteiro. Registro npm: EAI_AGAIN; lint integral, auditoria atual de dependências e cobertura integral não homologados. Não houve teste físico Android/Windows.

## Matriz residual (não encerrada por contagem de testes)
| Grupo | Estado | Próximo trabalho necessário |
|---|---|---|
| P0-01 armazenamento | Parcial | Particionamento por entidades, índices, operações incrementais, migração nativa, memória/quota/reabertura e recuperação |
| P0-02 segurança | Parcial | Controle de acesso real, retenção, eliminação de cópias, rollback e validação de privacidade/instrumentos |
| P1-03 salvamento | Parcial | Multiaba e arquivo de trabalho em Android/Windows, quota e interrupções reais |
| P1-04 imagens/downloads | Parcial | Decodificação e downloads físicos consecutivos |
| P1-05 PWA | Bloqueado para homologação | Instalação, atualização e offline nativos |
| P1-06 ciência | Parcial | Validação independente de SFT, protocolos e instrumentos |
| P1-07 engenharia | Parcial | Dependências, lint, cobertura, testes de navegador |
| P2-08 acessibilidade | Parcial | Viewports, zoom, leitor de tela, cronômetros reais |
| P2-09 PDF | Parcial | Fontes Unicode e impressão nativa |
| P2-10 CSS/exportação | Parcial | Regressão visual e exportação nativas, revisão campo a campo |

Veredito: NO-GO para produção. R40 é uma versão de inspeção com avanços comprovados no escopo Node, não uma homologação geral. Não usar dados pessoais reais.
