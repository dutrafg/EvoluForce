# Contratos de dados

- `contexto.cjs` define contexto v1, mapa, observações posturais e questionários personalizados v1. Região, vista e lateralidade são valores controlados. Intensidade é relato subjetivo de 0 a 10. IDs são reservados durante a validação das sessões.
- `sessoes/contrato.cjs` valida vínculos, estados, revisões e campos históricos. A ausência de contexto em versões antigas permanece ausência.
- `longitudinal/motor.cjs` retorna linhas vigentes por UUID de avaliado, indicadores com unidade e assinatura de origem, séries e estatística descritiva. Uma comparação sem origem comprovada é recusada.
- `relatorios/preferencias.cjs` valida identificação profissional, contato, cor e logotipo opcional. As preferências são parte do estado cifrado.
- `avaliados/persistencia.cjs` mantém o envelope atual e até três anteriores em transação. A restauração externa autentica o arquivo e rejeita conflitos de identidade.
