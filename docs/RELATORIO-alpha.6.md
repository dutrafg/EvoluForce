# EvoluForce 2.0 — Revisões alpha.4, alpha.5 e alpha.6
Data: 18/12/2026. Base oficial desta rodada: 2.0.0-alpha.3. Final: 2.0.0-alpha.6. Desenvolvimento incremental independente, sem substituir o projeto anterior. Status: candidata técnica, **NO-GO para dados reais e produção**.

## Implementação por revisão
| Revisão | Implementação | Homologação técnica |
|---|---|---|
| alpha.4 | Autosave transacional de rascunhos válidos após 1,2 s sem edição, UUID estável, proteção concorrente, salvamento explícito, confirmação para concluir. Dados inválidos não sobrescrevem o último commit. | 38 Node; 35 regressão Chromium; 7 muscular no reteste e 3 autosave. |
| alpha.5 | Comparação bilateral descritiva de preensão por sessão, exatamente um teste por lado e contexto compatível; pico, média, diferença absoluta e relativa ao maior pico, sem classificação clínica. Revisão e PDF. Diagnóstico sintético muscular. | 43 Node; 9 verificações Chromium no fluxo bilateral. |
| alpha.6 | Descarte seguro de rascunho, manutenção do resultado original ao abandonar revisão, diagnóstico com contagem e exportação JSON sem identificação de avaliado, foco do heading por teclado, refinamento de layout, estados e contraste. | Regressão integral abaixo. |

## Resultado final — alpha.6
| Grupo executado | PASS | FAIL | BLOQUEADO |
|---|---:|---:|---:|
| Testes de código Node | 45 | 0 | 0 |
| Chromium regressão | 35 | 0 | 0 |
| Chromium muscular | 7 | 0 | 0 |
| Chromium autosave | 3 | 0 | 0 |
| Chromium bilateral | 9 | 0 | 0 |
| Chromium revisão/diagnóstico/teclado | 8 | 0 | 0 |
| Estresse IndexedDB nativo e rollback | 6 | 0 | 1 |
| Atualização PWA | 1 | 0 | 0 |
| Auditoria interna sintética (Node) | 27 | 0 | 2 |

São 141 verificações aprovadas nas execuções finais, incluindo cenários parcialmente sobrepostos entre suítes. A auditoria interna teve ainda 1 item não executado (dispositivo real). Não é uma contagem de funções isoladas. O axe automatizado e uma verificação de foco por teclado não representam certificação integral de acessibilidade.

- Lint ESLint, verificação de sintaxe, TypeScript strict, build e npm ls concluídos. Build determinístico conferido por SHA-256. npm audit reportou zero vulnerabilidades naquele momento.
- Estresse real em Chromium/IndexedDB com 100, 1.000, 10.000, 50.000 registros sintéticos cifrados; 50.000 restaurados em 5.949 ms e reabertos em 3.168 ms neste ambiente. Não extrapolar para Android real.
- Imposição artificial de cota via CDP ignorada pelo navegador; preflight simulado e rollback nativo aprovados; esgotamento físico não homologado.
- Falhas encontradas e corrigidas: seletor DOM incorreto na confirmação muscular da alpha.4 (log inicial preservado; reteste aprovado); transição de cores causava contraste transitório na alpha.6, removida; reteste de todas as paletas aprovado.
- Checkpoints de código-fonte preservados separadamente. A pasta dist não integra os ZIPs; build reproduzível por npm run build. Nenhum HTML de teste entregue e nenhum deploy.

## Decisões e limites
- Autosave só grava contratos válidos após pausa de edição; fecha abruptamente antes de confirmar, erro de quota/confusão entre abas ou entrada inválida podem deixar alterações atuais ainda não salvas. Aviso explícito ao sair. Registro de revisão com motivo exige motivo antes de autosave.
- Descartar rascunho mantém o último commit como histórico descartado, não altera dados anteriores nem entra nos indicadores. Um rascunho novo sem commit não cria registro descartado. Backups que contêm o novo estado descartada exigem alpha.6 ou posterior; versões anteriores não reconhecem esse estado.
- Testes musculares gravados não podem ser apagados ou trocar de lado; para abandonar um conjunto incorreto pode-se descartar o rascunho e iniciar outro, mantendo trilha.
- Comparação bilateral é descritiva, dependente de registro de configuração e repouso; descanso não informado não pode ser confirmado. Não representa classificação clínica nem módulo de simetria independente.
- Balança de suspensão 200 kg permanece limitada a rascunho experimental com dados fictícios. Capacidade não estabelece validação, precisão ou segurança de uso. Conclusão de avaliação completa permanece bloqueada enquanto depender desse equipamento.
- A versão continua NO-GO para produção até identificação, validação científica e profissional, padrões SFT, teste real da PWA Android/Windows, teste de quota física, leitor de tela e homologação remota. Histórico independente completo de edições de equipamentos ainda não existe; snapshots retêm a edição e a revisão.
- Próximo passo proposto: homologação de dispositivo e protocolos; histórico de equipamento, diagnóstico de integridade e revisão adicional de UX/PDF. Não solicitar nova permissão para as atividades técnicas autorizadas pelo usuário.
