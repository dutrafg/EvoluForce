# EvoluForce 2.0 — alpha.3 | Pendências de força F04–F07
Data: 18/12/2026. Base incremental alpha.2. Sem publicação e sem HTML de teste avulso.

## Decisões de produto e segurança
- Foto 1: aparelho Camry EH101, leitura no visor em kg. Faixa 0–90, divisão 0,1; unidade registrada literalmente, sem conversão.
- Foto 2: balança suspensa anunciada com capacidade 200 kg; rótulo aparenta divisão 0,1 kg. Marca/modelo e certificação não identificados. O usuário deve registrar a identificação do instrumento e confirmar o perfil declarado no cadastro de teste. A capacidade anunciada não é uma autorização de uso, carga de trabalho segura ou comprovação de calibração.
- Não se inferiu força em outra unidade, validade clínica, classificação normativa, método, instalação ou procedimento de coleta. A força inferior está disponível apenas como rascunho experimental para dados fictícios. O modelo completo continua impedido de concluir enquanto houver esse bloqueio científico. Nenhum protocolo está homologado para uso humano real.
- A preensão possui conclusão técnica com contexto mínimo e uma tentativa válida. A versão segue NO-GO para produção.

## Implementação
| Etapa | Resultado |
|---|---|
| F04 | Sessão muscular com testes e tentativas identificados; registro de lado, dominância, ajuste, posição, movimento e grupo quando inferior; até 30 testes/12 tentativas por teste; rascunho, revisão e imutabilidade. |
| F05 | Seletores por tipo e modelo, confirmação do perfil 200 kg, snapshot de equipamento com revisão, vínculo e conferência com edição vigente. |
| F06 | Limites numéricos, decimal, ausência versus zero, exclusão de tentativa interrompida; pico e média. Sem normas. |
| F07 | Indicadores de preensão separados por lado e métrica; contexto e instrumento compõem a identidade de comparação, impedindo agregação incompatível; rascunho inferior não entra na evolução. |
| F08 | PDF inclui equipamento, edição, contexto, tentativas, descanso, desconforto, pico/média e ressalvas; preensão verificada em download real. |
| F10–F12 | Testes de regressão, axe, strict, lint, auditoria de dependências, backup/rollback, CI configurado para novo fluxo muscular. |

## Resultado técnico
- 38 testes Node aprovados, 0 falhas (8 novos).
- 35 verificações Chromium de regressão e 7 verificações do novo fluxo muscular, incluindo axe em layout móvel.
- 6 verificações de armazenamento/estresse aprovadas; 100, 1.000, 10.000 e 50.000 registros sintéticos cifrados, restauração, reabertura, merge/rollback.
- 1 teste de atualização PWA aprovado.
- Quota física real não homologada: navegador ignorou o limite CDP; proteção por estimativa simulada e rollback IndexedDB nativo aprovados.
- ESLint, verificação sintática, TypeScript strict e build aprovados. npm audit: zero vulnerabilidades reportadas na execução.
- Evidências em evidencias/alpha.3. Logs iniciais do teste muscular registram erro de seleção do próprio teste Playwright; o seletor foi corrigido e o fluxo passou na repetição. Não foram ocultados esses registros.

## Pendências restantes
1. Identificação completa, documentação técnica, calibragem e validação independente da balança suspensa para a finalidade; sem instruções de aplicação humana.
2. Validação científica dos protocolos, tabelas SFT e classificação. Comparação entre lados com configuração compatível ainda precisa de recurso específico; indicadores longitudinais são por lado.
3. Salvamento automático de rascunhos; nesta versão exige salvar explicitamente.
4. Testes em Android e Windows reais, instalação, leitor de tela, teclado e quota física; CI remoto não executado.
5. Diagnóstico interno precisa incorporar casos musculares específicos (estes casos estão cobertos pelos testes externos). Revisão profissional final, recursos de PDF avançado e inspeção visual adicionais.
6. Identidade de revisões históricas de equipamento é preservada no snapshot da sessão; não existe catálogo independente completo de todas as revisões anteriores para verificar um backup externo de versão antiga.

Próxima etapa proposta: salvamento automático transacional, diagnóstico muscular, revisão de acessibilidade e comparabilidade. Manter bloqueios científicos e NO-GO.
