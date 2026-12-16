# EvoluForce · F11 a F15

Base utilizada: F10-r01 (0.10.0). Os cinco marcos mantêm a coleta por sessão na Nova Avaliação Unificada. Na F15, o caminho é **Avaliados → Ver perfil → Nova avaliação física**. A revisão, o histórico e o backup portátil incluem as novas medições. As distribuições são privadas para inspeção com dados sintéticos.

| Marco | Implementação | Evidência e limite |
|---|---|---|
| F11-r01 · 0.11.0 | Simetria de força isométrica e de preensão usando os máximos direito e esquerdo da sessão. | Diferença em N, assimetria e índice em %, lado mais forte e ausência de percentual quando o maior valor é zero. Um par ambíguo ou incompatível fica sem comparação. |
| F12-r01 · 0.12.0 | Registro central das fórmulas e das unidades. A sessão nova concluída conserva a versão v1 do motor. | Conversão de força, razão segura, normalização, velocidade e Siri compartilham o motor. As equações físicas legadas conservam seus coeficientes e IDs. A validação computacional cobre limites e entradas não finitas. |
| F13-r01 · 0.13.0 | Joelho à parede, dedos ao chão, alcance atrás das costas e sentar e alcançar. | Medidas em cm, tentativas, lateralidade quando aplicável, compensações e observações. Distância e unidade originais ficam no histórico. |
| F14-r01 · 0.14.0 | Apoio unipodal, tandem, semi-tandem, Timed Up and Go, sentar e levantar em cinco repetições, sentar e levantar em 30 s, marcha e alcance funcional. | Guarda condições, auxílio, tempo, distância, repetições e interrupções. Marcha calcula m/s a partir dos valores informados. |
| F15-r01 · 0.15.0 | Prancha frontal, flexões e repetições em janela de tempo. Cronômetro com contagem progressiva, regressiva, pausa, retomada, finalização, cancelamento, reinício e aviso sonoro opcional. | Usa relógio monotônico. Sair da etapa ou ocultar a página invalida uma execução ativa. O tempo só vira medida confirmada quando finalizado. |

## Integridade e interpretação

A simetria é descritiva. O pareamento considera modalidade, movimento, grupo, posição, equipamento, protocolo e, em preensão, o ajuste e a dominância registrados. A assimetria usa a diferença absoluta dividida pela maior força. A simetria usa a razão entre a menor e a maior força. A versão ainda não calcula razões entre agonistas e antagonistas. Os protocolos sintéticos disponíveis não qualificam essa comparação nem inferem torque ou risco de lesão.

O snapshot preserva os valores brutos, UUID da sessão, UUIDs dos testes e tentativas, protocolo versionado e equipamento selecionado quando aplicável. Registros antigos continuam legíveis no build novo. As tentativas interrompidas permanecem na ficha e ficam fora das estatísticas derivadas. O motor matemático segue dividido de acordo com o domínio: os cálculos físicos já existentes continuam nos módulos físicos e passam a compartilhar a conversão de Siri.

## Referências e aplicação

- Mobilidade de tornozelo: [Powden et al., revisão do weight-bearing lunge test](https://pubmed.ncbi.nlm.nih.gov/25704110/). Distância dedos ao chão: [Perret et al.](https://pubmed.ncbi.nlm.nih.gov/11689977/).
- Bateria funcional: [CDC STEADI, recursos clínicos para TUG, equilíbrio e teste da cadeira](https://www.cdc.gov/steadi/hcp/clinical-resources/index.html). Referências de equipamento e procedimento precisam ser conferidas antes de aplicação real.
- Resistência em prancha: [estudo de ensaios de resistência de tronco, PMID 22728944](https://pubmed.ncbi.nlm.nih.gov/22728944/). As variantes de flexões e repetições cronometradas são registros sintéticos com parâmetros documentáveis, sem classificação normativa.
- Conversão de kgf em N: [NIST SP 811](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9). Composição corporal: [Siri](https://pubmed.ncbi.nlm.nih.gov/8286893/), [Jackson e Pollock](https://pubmed.ncbi.nlm.nih.gov/718832/) e [Jackson, Pollock e Ward](https://pubmed.ncbi.nlm.nih.gov/7402053/).

## Pendências de homologação

O navegador de ensaio comprova registro e atualização do Service Worker e reabertura offline. Instalação pelo sistema operacional, suspensão física do dispositivo, TalkBack/NVDA e calibração de instrumentos continuam pendentes. A revisão e anulação de sessão inteira e o limite de 8 MiB do cofre permanecem como pendências herdadas. Não há aprovação integral para uso real ou avanço formal à F16. Nesta execução não houve publicação.

O pacote de evidências contém JSONs por fase, logs de teste, cobertura e SHA-256 dos builds. Para reproduzir, use `npm ci` e `npm run check` com um Chromium disponível no `CHROMIUM_PATH`.
