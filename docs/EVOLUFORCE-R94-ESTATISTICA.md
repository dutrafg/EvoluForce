# EvoluForce 2.0 beta.2 R94 — integração da Estatística de treinamento

## Base e escopo
- Origem consultada somente para leitura: [EvoluFísico2 3.1.195, main fde999a](https://github.com/dutrafg/Evolufisico2/tree/fde999a038444bc03b91957715a881736eece4b6).
- Destino: [EvoluForce R93, main 4bf5fbed](https://github.com/dutrafg/EvoluForce/tree/4bf5fbed669fb20a8fdc53d7377c1d88fd107e85). Base local conferida por hash Git blob. As duas main permanecem idênticas aos commits de início (comparação pelo GitHub).
- Candidata local, **sem publicação**. Nenhum dado real foi importado. A Estatística muscular/funcional e a evolução anteriores do EvoluForce foram preservadas, sem compartilhar banco ou dependência operacional com a origem.
- Fontes auditadas: runtime 069, 075, 076, 077, 078, 079, 084, 087 e CSS 081/082/154; teste PDF original. A implementação foi adaptada aos contratos, componentes e motor de relatório próprios do EvoluForce, sem copiar CSS antigo.

## Matriz funcional
| Recurso efetivamente presente na origem | Adaptação R94 | Evidência / estado |
|---|---|---|
| Registro, edição, exclusão, nome e variante, grupo, séries, repetições e carga | Tipo treino canônico, associado ao avaliado UUID, controle de revisão e reserva de identidade | PASS: teste de motor, cadastro e edição via interface. Exclusão lógica usa o repositório; teste nativo de reversão confirmou reserva e preservação |
| Catálogo derivado dos registros, histórico e agrupamento | Catálogo do avaliado, busca/sugestão e chave normalizada por nome/grupo/variante; histórico paginado | PASS: motores e UI; catálogo sem registros no recorte permanece visível |
| Período mês atual, 6/12 meses, todos, personalizado, grupo | Seleção e intervalo civil local, filtros separados de recordes | PASS: motor, filtro todos na interface; filtros adicionais implementados |
| Volume de treino | séries × reps × carga externa (kg), inclusive zero | PASS: oráculo independente 3×10×50=1500; dois registros 3300 após inserção e 3450 após edição |
| 1RM estimado | Epley, 1–12 repetições, carga positiva; 1 repetição = carga | PASS: testes de limites e exemplo real 65 kg × 10 = 86,67 kg estimados |
| Recordes, evolução por exercício, primeira/última carga, Δ kg e %, progresso | Maior carga diária, data de recorde, volume recorde, 1RM, contagem de novas marcas, período independente | PASS: regras testadas; gráfico e catálogo na UI |
| Gráficos de carga, volume, últimas oito semanas e top 10 | SVG acessível com valores consultáveis, grupos por séries, top volume, e também 1RM/maior carga diária | PASS: teste de volume semanal, navegador e PDF; sem interpolação de valores inválidos |
| Frequência | Dias distintos com registro, não sessões presumidas | PASS: motor e UI |
| Relatório PDF com parecer, histórico opcional, exercícios no catálogo e status | PDF nativo, resumo, séries por grupo, semanas, tabela de evolução/recorde e histórico | PASS: download real online/offline, 2 páginas A4, nome e volume corretos, sem outro homônimo |
| Backup/exportação, importação, prévia, deduplicação e reversão | Backup individual AES-GCM, UUID explícito, senha, repositório com validação/merge sem sobrescrever, recibo cifrado de reversão de entradas novas não modificadas | PASS: importação sintética pela UI, repetição sem duplicatas, reversão após reabertura; adulteração/senha errada/outro UUID recusados por testes |
| Cópias privadas automáticas opt-in, histórico cinco, restauração com prévia | Até cinco snapshots estatísticos cifrados no banco próprio; criação manual, opt-in antes de alterações, conferência e merge para UUID selecionado | PASS: criação de snapshot nativo e prévia sem sobrescrita pela UI. Limite de cinco implementado no armazenamento |
| Backup global | Inclui treinos, recibos e reservas no cofre normal; restauração em outro perfil de navegador | PASS: backup real e restauração de dois homônimos sem cruzar volumes |
| Acesso pelo perfil, Dashboard, Resultados, integração ao diagnóstico | Navegação nova sem alterar os resultados de avaliação; 4 IDs de diagnóstico dedicados | PASS: perfil/Dashboard reais, três modos de diagnóstico |
| Persistência IndexedDB, offline, segurança, interface | Mesmo cofre e IndexedDB do destino, sem migração destrutiva, PWA; componentes DS 1.0 | PASS: fechar/reabrir, offline com PDF, atualização R93→R94, 320/390/768/1366, tema escuro e axe |
| Catálogo anatômico independente, calendário, metas semanais de treino, RIR/RPE/fadiga e progressão série numerada | Não encontrados no código da Estatística da main consultada; não inventados. Variantes e cargas em séries diferentes podem ser registradas individualmente | NÃO PRESENTE NA ORIGEM, fora do escopo de paridade. Metas e agenda próprias do EvoluForce preservadas |
| Compatibilidade com arquivos antigos | Histórico e dados R93 preservados. Arquivos estatísticos da origem com chaves de aluno diferentes não são transplantados automaticamente | WARN: importação da origem não autorizada; formato de backup seguro do EvoluForce exige UUID do destino |

## Regras de segurança
- O histórico de treino nunca usa força muscular de avaliação como carga externa.
- Sem nomes como chaves; UUID imutável. Homônimos testados com dois cadastros fictícios.
- Importação não sobrescreve registros. Reversão só remove novos IDs registrados no recibo e ainda na revisão original; se editados ou excluídos, bloqueia. Tombstones preservam identidades. O backup completo inclui os registros de treino e recibos. O arquivo individual não inclui outros avaliados.
- Cópias privadas são um recurso local e não substituem backup externo. Em Ajustes → Dados e backup, os snapshots locais de treino podem ser exportados como backup autenticado do conjunto e dos vínculos correspondentes. Sem serviços remotos.

## Homologação e evidências
- 202/202 testes unitários/integrados, lint, TypeScript strict e build.
- 14 verificações do navegador real na suíte de treino, sem exceções JavaScript: cadastro, edição, homônimos, PDF, importação/duplicidade/reversão persistente, snapshot/prévia, responsividade, persistência, offline, tema escuro/axe e backup global/restauração.
- 7 grupos de regressão muscular R93 executados e aprovados antes do ajuste final de rótulos do gráfico PDF (motor muscular inalterado).
- Atualização PWA R93→R94: cadastro preservado após confirmação, em Chromium.
- Central de Diagnóstico reexecutada em Chromium na build final: rápido 86 PASS / 1 WARN / 7 BLOQUEADO; completo 159 / 1 / 7; auditoria 167 / 1 / 7. Zero FAIL; cancelamento testado e cofre original preservado. WARN é estimativa de heap não padronizada; BLOQUEADO são validações científicas, dispositivo físico, permissões físicas, comercial/privacidade e auditoria independente. Quatro novos IDs R94 aprovados.
- PDF online e offline verificados por extração de texto e inspeção de 2 páginas A4, nenhuma página vazia ou palavra ultrapassando limites. HTML portátil aberto via file:// no Chromium e acesso à Estatística verificado. Relatório usa distribuição percentual com rótulos absolutos e semanas com escala relativa ao maior volume, sem apresentar kg como porcentagem.
- Não realizada homologação física no Galaxy/Windows nem auditoria externa independente. Candidata para testes, não declaração de certificação científica/comercial. Os exemplos usados são fictícios.

## Como testar
Abra o HTML de inspeção para conferir funcionalidades (banco de inspeção separado quando aplicável; não usar como instalação definitiva). Para testar instalação/offline real, sirva o pacote PWA em localhost ou HTTPS. Em Avaliados, abra um perfil → Estatística de treino; também acessível em Início e Resultados. Cadastre séries, repetições e cargas, escolha períodos, abra os gráficos, gere PDF ou use cópias de segurança. Nunca restaure arquivos fictícios em um banco real.
Fonte: npm ci, npm run check, npm run build; scripts Python de browser requerem Playwright e Chromium. O pacote inclui o source, testes e dist.

Build final app.js SHA-256: e7638f8e25128c9c58366d89aab51417f7bc9e9afec35c9655e36c4f40ca3d01.
