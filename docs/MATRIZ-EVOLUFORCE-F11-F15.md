# Matriz de rastreabilidade e pendências

| Fase | Camada principal | Validação |
|---|---|---|
| F11 | `src/muscular/contrato.cjs`, `src/interface/simetria-ui.cjs` | Par válido, diferença, empate, zero e incompatibilidade de posição. |
| F12 | `src/cientifico/motor.cjs`, `src/sessoes/contrato.cjs` | Valores finitos, divisões inválidas, underflow, precisão dos cálculos e ressurgimento de sessão antiga recusado. |
| F13 | `src/funcional/contrato.cjs`, `src/interface/funcional-ui.cjs` | Distância, lateralidade, tentativa, persistência e consulta no histórico. |
| F14 | `src/funcional/contrato.cjs`, `src/interface/funcional-ui.cjs` | Velocidade de marcha em m/s, tempo zero, repetição fracionária e interrupções. |
| F15 | `src/funcional/cronometro.cjs`, `src/interface/funcional-ui.cjs` | Tempo monotônico, pausa, limite da regressiva, interrupção, reabertura em IndexedDB e sessão mista no backup portátil. |

| Prioridade | Pendência | Estado |
|---|---|---|
| P0 para uso real | Qualificação dos equipamentos e protocolos, segurança de coleta e supervisão | Bloqueada para coleta real. Os contratos aceitam apenas ensaios sintéticos nos novos testes. |
| P1 | Instalação da PWA e validação em dispositivos físicos | Chromium headless não oferece o comando de instalação usado no ensaio. |
| P1 | Revisão e anulação da sessão completa | A revisão por registro físico permanece disponível. A revisão de sessão inteira exige implementação própria. |
| P1 | Ensaio de 50 mil rascunhos no cofre | O teto herdado de 8 MiB permanece. O ensaio anterior ultrapassou esse teto. |
| P2 | Validação de razões agonista/antagonista e normas | Requer pares e protocolos qualificados. Não há classificação de lesão, capacidade ou probabilidade de queda. |
| P2 | Auditoria científica e clínica integral F01–F15 | A presente auditoria abrange fluxos sintéticos e regressões automatizadas. |
