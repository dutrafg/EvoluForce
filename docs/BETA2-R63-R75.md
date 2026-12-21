# EvoluForce — beta.2-r75 | R63–R75
Base: R62 de inspeção. Candidata técnica; main não alterada. Dados de teste sempre sintéticos.

## Escopo implementado
| Revisão | Entrega |
|---|---|
| R63 | Reuso dos tokens e componentes; limpeza de regras duplicadas; template HTML único. |
| R64 | Dashboard aproveita duas colunas em desktop, com agenda, metas e período de contagem. |
| R65 | Busca global local de módulos, avaliados, avaliações e equipamentos, por termos normalizados, paginada. |
| R66 | Agenda mensal, cores e situação textual, seleção de dia, mês e pendências. |
| R67 | Agendamento, edição, realização administrativa e cancelamento; vínculo por UUID. |
| R68 | Recorrência de 30, 60, 90 ou 120 dias, série finita de 1 a 12 ocorrências, gravação atômica. |
| R69 | Avisos locais de agenda, rascunhos e cópia externa; preferência de agenda persistida. |
| R70 | Metas opcionais por avaliado, indicador, alvo, direção e prazo; cálculo sem classificação automática e bloqueio de séries incompatíveis. |
| R71 | Listagem compacta opcional de avaliados, filtros existentes preservados. |
| R72 | Filtro de 7 dias e contagens por período; preservação de gráficos e tabelas existentes. Não houve reconstrução integral dos gráficos. |
| R73 | Histórico técnico circular, lista fechada de códigos; alertas de armazenamento e cópia externa; dados sigilosos fora dos logs. |
| R74 | 13 verificações adicionais na central, incluindo persistência nativa, rollback, backup, regras de equipamentos e privacidade. |
| R75 | Regressão, verificação de persistência, correção de instrumentos, build e documentação. |

## Equipamento não aparece
Causa reproduzida: o filtro EH101 aceitava somente a forma normalizada EH101, não CAMRYEH101. A balança sem modelo era excluída. O cadastro geral não informava claramente a incompatibilidade.
Correção: aliases explícitos EH101/Camry EH-101; modelo divergente continua recusado; nome só é utilizado se o campo modelo estiver vazio e for alias exato. Ajustes mostra a disponibilidade de cada instrumento. Na coleta, o painel “Equipamento não aparece? Corrigir ou cadastrar” permite corrigir o registro pelo próprio UUID, preservando revisões históricas, ou registrar nova balança. Os seletores do teste são atualizados imediatamente e o único modelo compatível é pré-selecionado. O cadastro de aparelho não substitui a validação científica. A força inferior experimental e a avaliação completa continuam salváveis como rascunho, não concluíveis.

## Persistência
- Agenda e metas não usam armazenamento paralelo de dados pessoais: utilizam IndexedDB e segmentos AES-GCM do repositório existente, manifesto autenticado, controle de revisão, transações e backup.
- Referências inválidas (avaliado inexistente), troca de pessoa e transações com erro são bloqueadas. A exclusão física de cadastro com planejamento é impedida; arquivamento preservado.
- Exportação individual inclui somente o planejamento ligado ao avaliado, sem dados de homônimos ou demais pessoas.
- Recorrência não cria avaliações concluídas; status realizado é administrativo. Avisos não prometem entrega com PWA fechada. Metas são registradas por decisão do profissional, não prescrição.
- Versões anteriores não conhecem compromisso/meta. O backup legado continua importável pela R75; não faça downgrade após gravar novos tipos, pois versões antigas podem recusar abrir/restaurar esses registros.

## Higiene de código
- HTML: distribuição autônoma deriva do template público, preservando CSP por hash e removendo links PWA; evita dois documentos mantidos separadamente.
- CSS: consolidada regra sticky duplicada entre breakpoints, removida duplicação de espaçamento e regra redundante de erro sob hidden; tokens compartilhados. Nenhuma classe CSS totalmente sem referência foi identificada na busca estática; estados raros e regras de impressão foram preservados.
- JS: módulos de planejamento, operação e eventos separados, comentários em PT-BR, reutilização de formulários, repositório e componentes; eliminadas linhas vazias redundantes e importação sem uso. O bundle inclui apenas módulos alcançáveis. Não houve remoção indiscriminada de validações. CSS R62 21.138 B → R75 22.265 B; JS R62 492.051 B → R75 528.093 B. Crescimento decorre dos recursos adicionados.

## Limites da homologação
Teste de navegador em Chromium não substitui Android/Windows físicos, instalação e reabertura offline em aparelhos, seletor externo real, calibração da balança, validação científica independente, auditoria externa, privacidade e distribuição. Não usar dados pessoais na inspeção. Publicação depende da aprovação do usuário.

## Resultados da homologação executada
- ESLint, sintaxe de 93 arquivos, TypeScript strict e build determinístico: aprovados.
- 170/170 testes Node aprovados.
- 27/27 suítes de navegador encerraram com código zero. As suítes nativas relataram explicitamente o bloqueio da quota física imposta via CDP; o rollback por DataError foi confirmado. Isso não equivale a comprovar armazenamento esgotado em aparelho real.
- Central de diagnóstico: 162 verificações = 154 PASS, 0 FAIL, 1 WARN (estimativa de heap não padronizada), 7 BLOQUEADO (externos).
- Rápido 83, Completo 154, Auditoria 162; os dois cancelamentos preservaram estados de não execução e bancos fictícios foram removidos; cofre real do cenário permaneceu inalterado.
- Estresse IndexedDB: 100, 1.000, 10.000 e 50.000 registros; restauração, reabertura, snapshot, integridade e conflito. 50.000 registros: restauração 5,666 s, reabertura 2,896 s no ambiente de teste; não são tempos garantidos no aparelho.
- Cenário misto: 1.000 avaliados + 2.000 sessões; todos os 3.000 registros reabertos e autenticados.
- Persistência por módulo: cadastro, avaliação funcional, avaliação muscular/preensão, rascunho experimental de força inferior, agenda e metas, equipamento e suas revisões, preferências, backup cifrado, restauração e atualização PWA passaram em cenários específicos. Evolução, estatística, relatórios e dashboard consultam e derivam os dados salvos; não gravam resultados duplicados. PDF conferido, inclusive homônimos, recortes e medidas. Laboratório é ferramenta auxiliar e não cria avaliação automaticamente.
- Nova suíte de agenda e metas executada em HTTP e HTML autônomo file://; cadastro, recorrência, realização, recarregamento, meta, busca, seleção, aviso e 4 larguras.
- Nova suíte de equipamento: tipo e modelo, alias, correção de balança com modelo vazio, seleção na coleta, gravação de preensão, PDF e recarga do rascunho inferior aprovados. Axe WCAG automatizado sem violações nos cenários.
- Evidências completas em evidencias/beta2-r75, incluindo logs por suíte e JSON da auditoria.

## Pendências restantes
As sete verificações externas são: validação científica independente; calibração/validação da balança; seletor de pasta/autorização no aparelho; quota física/memória total; instalação e reabertura offline em dispositivo; direitos/privacidade/distribuição; auditoria independente de segurança e acessibilidade. O indicador de heap é apenas estimativa ambiental. Nenhuma falha de software detectada nas suítes executadas, sem garantia de ausência absoluta de bugs.
