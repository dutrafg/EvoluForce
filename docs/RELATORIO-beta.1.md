# EvoluForce 2.0 — Beta.1 | consolidação das pendências
Data: 18/12/2026. Base: alpha.6; checkpoint: alpha.7; versão final: 2.0.0-beta.1 (candidata de inspeção com dados fictícios). Sem distribuição pública, sem HTML de teste avulso.

## Correções e decisões
- Equipamentos: histórico independente dentro do registro cifrado, contínuo a partir da edição conhecida; não perde snapshots de avaliações; confere revisões vigentes e passadas, rejeita divergência de snapshot inclusive funcional. Registro legado sem história inicia no último estado conhecido; revisões antigas somente vistas em sessões continuam evidência, não são reconstruídas como fato. A interface mostra lacunas.
- SFT: recuperadas as tabelas próprias HOM34 linhas 5141–5245 e a revisão HOM21. Auditoria integral reproduz 8 grupos de exceções. Mantidas as fronteiras históricas, nenhuma correção presumida. Simulação experimental **optativa** nos registros fictícios para cadeira e agilidade; bloqueios das classes para braço (carga), alcance e caminhada (unidades/metodologia). Idade/categoria/data de referência congeladas em sessão; PDF preserva ressalvas. Sem pontuação IAFG total ou classificação clínica. A integração técnica não valida a referência.
- Integridade: diagnóstico completo/auditoria verifica conteúdo armazenado, autenticação dos segmentos, manifesto, revisões e correspondência com memória; exportação somente estados e nomes de casos. Histórico e integridade cobertos por teste Node e UI.
- Quota: mapeamento do erro nativo QuotaExceededError, conserva estados, preflight e rollback testados. O CDP ignorou a restrição artificial; esgotamento físico continua bloqueado.
- PWA: painel de modo navegador/independente, elegibilidade de instalação, solicitação de armazenamento persistente somente por clique, explicação de backup; CDP retornou zero erros de elegibilidade e reabertura offline aprovada. Não houve instalação física no aparelho do usuário.
- Interface: consolidação das regras CSS duplicadas, preservação dos temas e acessibilidade automática, foco de teclado, ajuste do cancelamento de auditoria ao sair. Não é certificação integral de leitor de tela.
- CI local com scripts novos, lockfile e workflow preparados. CI remoto não executado, sem autorização específica de publicação.

## Evidências na beta.1
| Grupo | PASS | FAIL | BLOQUEADO |
|---|---:|---:|---:|
| Teste Node | 50 | 0 | 0 |
| Chromium regressão | 35 | 0 | 0 |
| Chromium muscular | 7 | 0 | 0 |
| Chromium autosave | 3 | 0 | 0 |
| Chromium bilateral | 9 | 0 | 0 |
| Chromium revisão/diagnóstico/teclado | 8 | 0 | 0 |
| Chromium novas pendências | 8 | 0 | 0 |
| Chromium elegibilidade instalação CDP | 1 | 0 | 0 |
| Chromium estresse, restauração e rollback | 6 | 0 | 1 |
| Atualização PWA | 1 | 0 | 0 |
| Auditoria interna sintética | 29 | 0 | 2 |

Total de 157 verificações aprovadas (cenários parcialmente sobrepostos; não representa número de funções únicas). Auditoria tem ainda 1 não executado (validação em dispositivo físico). As oito suítes Python saíram com código 0. Lint, sintaxe, typecheck, build determinístico e npm audit (0 vulnerabilidades reportadas) aprovados. Estresse IndexedDB nativo: 50 mil registros sintéticos restaurados em 5.632 ms, reabertos em 3.266 ms — métricas locais, sem extrapolar ao celular.
O primeiro teste da alpha.7 falhou por wait_for_function no CSP/ausência do controller antes de reload; corrigido o próprio teste usando ready e recarga, sem enfraquecer CSP. Logs anteriores preservados.

## Referências científicas e limites
- HOM34 próprio: EvoluForce-F20-HOM34-CANDIDATO.html, módulo funcional/sft-normas.cjs. HOM21-REVISAO-CIENTIFICA-SFT.md (17/12/2026): divergência das unidades (polegadas/jardas versus cm/m), carga e limites.
- UDESC/CEFID, Senior Fitness Test, páginas 6–9: https://www.cefid.udesc.br/arquivos/id_submenu/1173/senior_fitness_test.pdf — fonte documental histórica, consultada novamente por pesquisa. Rikli e Jones, manual 2ª edição (2013): https://us.humankinetics.com/products/senior-fitness-test-manual-2nd-edition ; DOI 10.1093/geront/gns071. Não afirma validação clínica da adaptação.
- Balança de 200 kg: identificação e segurança não comprovadas. Força inferior permanece apenas em rascunho experimental, conclusão completa bloqueada; sem conversão de unidades. Classificação SFT experimental limitada. Teste em equipamento físico, validação científica independente e profissional são bloqueios externos.
- Backups novos contêm histórico e referência experimental; usar beta.1 ou posterior para preservação completa. Leitura de registros legados suportada (sem inventar histórico perdido).
- Falta CI remoto, testes físicos de instalação/offline Android e Windows, quota física controlada, acessibilidade integral com leitor de tela e inspeção visual pelo usuário. Roteiro em VALIDACAO-EXTERNA-beta.1.md.
- **NO-GO para produção. GO técnico apenas para inspeção sintética**, dentro dos casos executados. Sem publicação.
