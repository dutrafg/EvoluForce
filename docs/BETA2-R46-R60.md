# EvoluForce 2.0 — beta.2-r60 | Consolidação R46–R60

Base: R45, commit bd6f21750a131330cbad51fd2029d21fcd7b0ee7. Data: 21/12/2026.
Candidata local, quinze frentes incrementais consolidadas em um único pacote, sem publicação em main.
Foi preservada a entrada direta sem senha; backups externos continuam cifrados com senha própria. Não utilizar dados reais no HTML de inspeção.

## Matriz de implementação

| Revisão | Entrega implementada |
|---|---|
| R46 | Histórico Voltar/Avançar com estados internos, título da aba por tela e identidade de seleção, sem UUID na URL. Proteção de coleta não salva. |
| R47 | Correção da flag de alteração após autosave, mesmo no evento de perda de foco; Salvar e sair no fluxo guiado. |
| R48 | Erros ao lado dos campos, aria-invalid, mensagens específicas, nome e nascimento validados. |
| R49 | Conferência de digitação atípica não impeditiva; confirmação na conclusão e registro dessa decisão; estimativa extrema de Cooper não exibida como resultado interpretável. |
| R50 | PDF individual com datas e decimais brasileiros, rótulos de status e tipo, identificação e rastreabilidade separadas. Idade indeterminada não recebe número inventado. |
| R51 | Início enxuto, etapas iniciais opcionais com progresso, lembrete de backup e entrada sem cadastro. |
| R52 | Cabeçalho, avisos e fluxo guiado mais compactos, organização da coleta em etapas e detalhes progressivos. |
| R53 | Backup antes das opções de pasta, nomenclatura datada e acesso explícito às configurações. |
| R54 | Resultados e PDF com exemplo fictício isolado, estado de uma medição, rótulo Todo o histórico e atalho de exportação. |
| R55 | Cadastro provisório com UUID imutável e rascunho criados atomicamente; promoção pelo mesmo cadastro, nascimento desconhecido e sem classificação normativa inventada. |
| R56 | Seleção de testes funcionais, cronômetro dedicado, contagem e aplicação manual do resultado, vibração quando disponível, descarte do temporizador ao sair. |
| R57 | Ajustes de legibilidade, dimensões do gráfico, foco programático e layout responsivo. |
| R58 | 12 novas verificações na Central de Diagnóstico; três modos com resumo compacto e JSON. |
| R59 | Regressões de unidade, contratos, interface em Chromium real e armazenamento de grande volume. |
| R60 | Consolidação da versão, inspeção autônoma, documentação, evidências e pacote-fonte. |

## Evidências locais executadas

- ESLint, verificação sintática e TypeScript strict: aprovados.
- 159 testes Node, todos aprovados.
- 24 suítes de navegador, todas com código de saída zero após atualização de dois testes antigos para o fluxo e a versão atuais. Isso não significa ausência de bloqueios individuais relatados pelos próprios testes.
- Fluxo novo R60 executado por HTTP local e file://: voltar/avançar, cancelar saída suja, aviso para valor atípico, persistência do rascunho, reaproveitamento do UUID provisório, contador do teste, PDF real conferido por pdftotext, backup com nome datado e ausência de exceções JS.
- PDF: nove verificações, inclusive isolamento de homônimos, prévia e exportação por período, larguras 320/360/768/1280 px e axe-core WCAG 2.1 AA na central.
- Diagnóstico: rápido 65 PASS, 1 WARN, 7 BLOQUEADO (73); completo 133 PASS, 1 WARN, 7 BLOQUEADO (141); auditoria 141 PASS, 1 WARN, 7 BLOQUEADO (149). Zero FAIL. Também testados cancelamento e isolamento.
- IndexedDB nativo: restauração e reabertura até 50.000 registros sintéticos. Na amostra de estresse, 5.524 ms para restaurar e 3.130 ms para reabrir; não é garantia de desempenho em celular.
- Cota física indisponível para teste; simulação de quota e rollback por DataError passaram.
- Evidências: evidencias/beta2-r60, com relatórios JSON e logs.

## Decisões e limites de escopo

- As quinze revisões são uma consolidação local, não quinze commits publicados.
- A saída continua com confirmação nativa; não foi introduzido modal personalizado nem toast transitório. Mensagens de estado existentes foram preservadas. A limitação de anúncios aria-live estáticos não foi eliminada em todas as telas.
- Resultados e Relatórios permanecem telas distintas, com atalho entre elas. A fusão integral dependerá de decisão/validação de usabilidade.
- A seleção de testes é opcional e não substitui o tipo de avaliação do contrato; o cronômetro não tem aviso sonoro, e a vibração depende do navegador. Não se persiste a lista de testes marcados sem medida.
- UUID integral mantido para rastreabilidade: seção separada no PDF individual; ainda presente na identificação do relatório por período. Não ocultar o mecanismo de identificação de homônimos.
- Faixas de conferência são heurísticas de digitação, não normas clínicas ou classificações. A conferência deve ser validada por profissional.
- O lembrete registra o início da exportação e não comprova que o arquivo foi fisicamente salvo.
- Senha local opcional não introduzida, respeitando entrada direta previamente autorizada. Quem tem acesso ao mesmo perfil do navegador pode abrir o aplicativo.
- Turmas, CSV em lote e itens de licenciamento não foram implementados; continuam como propostas posteriores.
- Novos campos opcionais de cadastro provisório e confirmação atípica ampliam o contrato; versões antigas não devem ser presumidas compatíveis com backups novos. Faça cópia antes de atualizar e não pratique downgrade sem validação.
- O teste visual do celular real, inclusive primeiro campo sem rolagem em todos os aparelhos, ainda exige validação física. Emulador responsivo não substitui dispositivo.

## Homologação pendente — NO-GO comercial

Sete bloqueios externos da auditoria: validação científica independente; validação física da balança de suspensão; seleção de pasta real do sistema; quota física e memória total; instalação e utilização em aparelho real (Android e Windows, incluindo offline); direitos de distribuição, privacidade e finalidade comercial; auditoria independente de segurança e acessibilidade. O aviso de heap é uma limitação da métrica, não um erro demonstrado.

Próximo passo: testar o HTML com dados fictícios, testar a PWA em aparelho real e exportar JSON. Publicação em main somente após autorização específica.
