# EvoluForce — auditoria do escopo F01–F20 · F20-r02

Base: F20-r01 (0.20.0) recuperada do Work; revisão de inspeção 0.20.1. Referências: AUDITORIA-EVOLUFORCE-F01-FINAL.md, REQUISITO-IDENTIDADE-EVOLUFORCE-F05.md, REQUISITOS-CITIUS-EVOLUFORCE.md, prompts mestres HOM/F09–F15 e F16–F20 desta conversa e documentação da base. A alteração posterior para sete módulos visíveis prevalece sobre a proposta inicial de nove. O inventário distingue implementação de homologação: nenhum PASS histórico comprova automaticamente a versão alterada.

## Rastreabilidade funcional

| Fase | Evidência de implementação examinada | Resultado e lacunas |
|---|---|---|
| F01 | `numeros`, `antropometria`, `comparacao`, `datas`, verificações de domínio | Presente: massas, IMC, RCQ, datas e comparação. Auditoria de extração registrada, sem dependência do EF2 em execução. |
| F02 | `nucleo/modulos`, `estado`, `interface/app`, `pwa/politica`, `tools/build` | Presente: SPA, sete módulos visíveis e rotas legadas. Ajustado destaque do menu no assistente. |
| F03 | `interface/aparencia`, `tools/template.html`, `eslint.config`, `tsconfig` | Presente: identidade visual, temas claro/escuro/automático, tipagem; homologação manual de acessibilidade não comprovada. |
| F04 | `armazenamento`, `avaliados/persistencia`, `seguranca`, `avaliados/acesso-local` | Presente: UUID, validação de referências, revisão condicional, cifragem local e backup; escala do snapshot e governança de dados pendentes. |
| F05 | `avaliados/cadastro`, `contrato`, `perfil-resumo`, `avaliados-ui` | Presente: cadastro, anamnese, arquivamento, pesquisa, perfil e histórico; falta gerenciamento explícito de todos os rascunhos e política de retenção. |
| F06 | `fisica/contrato`, `fisica-ui`, `sessao-ui` | Presente: BIA e complementos Citius. Confirmar manual, unidade e qualificação de cada aparelho. |
| F07 | `fisica/contrato` (CIRC, DOBRAS, JP3/JP7) | Presente: 15 perímetros, 9 dobras, Siri e somatórios. Padronização operacional e validação independente pendentes. |
| F08 | `equipamentos/contrato`, `protocolos`, `equipamento-seletor` | Presente: cadastro, edição versionada, vínculo e documentação. Sem comprovação física de adequação, especialmente suspensão. |
| F09 | `muscular/contrato`, `muscular-ui` | Presente em modo sintético: força isométrica, tentativas, unidade, protocolo. Uso real bloqueado. |
| F10 | `muscular/contrato`, `muscular-ui` | Presente em modo sintético: preensão bilateral; normas e qualificação não liberadas. |
| F11 | `compararSimetria`, `simetria-ui` | Presente: pares e assimetria. Comparações de antagonistas/normas não liberadas; sem torque fictício. Série histórica de simetria ainda conservadoramente isolada por sessão. |
| F12 | `cientifico/motor`, `fisica/contrato`, `muscular/contrato`, `funcional/contrato` | Parcial: funções compartilhadas e versão v1; registro completo por resultado de fórmula, população, parâmetros e metadados de comparabilidade ainda necessita revisão. |
| F13 | `funcional/contrato` protocolos de distância, `funcional-ui` | Presente em modo sintético: mobilidade e flexibilidade. Validação física pendente. |
| F14 | `funcional/contrato` equilíbrio, TUG, cadeira, marcha, alcance | Presente em modo sintético. Acessórios, condições e critérios de supervisão devem ser qualificados. |
| F15 | `funcional/cronometro`, `sessoes/contrato`, `sessao-ui` | Parcial: resistência, temporização, sessão, rascunho e revisão; suspensão física, gerenciamento de rascunhos, perfis completos/parciais/personalizados e máscara de etapas não concluídos integralmente. A máscara configurável tem três posições físicas. |
| F16 | `contexto`, `contexto-ui` | Parcial: mapa SVG, postura observacional, questionários personalizados; não existe biblioteca validada/licenciada; esquema lateral e seleção do mapa são simplificados, e histórico visual precisa de ampliação. |
| F17 | `longitudinal/motor`, `analise-ui` | Parcial: consulta, comparação, filtros, séries e indicadores. Corrigidas exclusão de avaliações independentes, revisões físicas, múltiplas tentativas funcionais, comparações inconsistentes e perda de registros ambíguos. Ainda faltam as abas por grupo, gráficos completos de linhas/barras/bilaterais, tendências descritivas e indicadores adicionais previstos. |
| F18 | `relatorios/conteudo`, `pdf`, `preferencias`, `profissional-ui` | Parcial: PDF A4 local, identificação, seções e gráficos de pontos; corrigidas diferenças no comparativo e seleção/ordem. Ainda faltam aprofundar tabelas, gráficos, tipos específicos de relatório e inspeção visual do PDF atualizado. |
| F19 | `avaliados/servico`, `persistencia`, `diagnostico-modos`, `diagnostico-ui`, `telemetria` | Parcial: três modos, exportação, cancelamento e snapshots. Corrigidos totais, progresso, filtros e resultados externos. Ainda faltam diagnóstico por módulo/integração mais abrangente, recomendações contextualizadas e telemetria por operação (catálogo atual predominantemente de navegação e diagnóstico). |
| F20 | `tools/check`, `tools/cobertura`, `tests`, documentação | Parcial: build, testes e relatório. Corrigido comando para não emitir GO automático de produção e para considerar meta global e domínios científicos. Instalação física, cobertura, segurança independente e estresse integral pendentes. |

## Controles transversais

- Sete módulos principais no menu: confirmado no HTML em quatro larguras. Avaliações física, muscular e funcional permanecem separadas no código; assistente tem 15 etapas. Avaliados abre sem senha. A ausência de autenticação local permanece uma limitação explícita. Não introduzir senha obrigatória sem autorização.
- Nenhuma integração IA, câmera, Bluetooth, sensores proprietários, cobrança, gestão de treino ou dependência remota introduzida nesta revisão. Aplicativo independente; EvoluFísico2 intocado.
- UUID/identidade: regressões de homônimos, revisões e anulações exercitadas. Não agrupar avaliações antigas por data. A trilha auditável continua no estado original. Não liberar dados pessoais antes de revisão independente de acesso/retenção.
- Dashboard: resumo de ativos/sessões/rascunhos presente, corrigida atualização após abertura do cadastro. Próximas reavaliações, alertas de equipamentos e lista de avaliações recentes ainda não consolidados.
- As 33 rodadas do prompt final não foram demonstradas como execuções independentes; marcos do Work são reconstruções de inspeção. Não confundir 20 fases com código com 20 fases homologadas.

## Correções verificadas nesta revisão

1. Inclusão de avaliações antigas independentes sem fabricar sessões nem agrupar homônimos; correção/anulação respeita a cadeia e a data real.
2. Comparação rejeita origem, unidade e valores incompatíveis mesmo se a chave for igual; resultados não finitos não são publicados. Série com deduplicação indexada; tentativas funcionais múltiplas aparecem separadamente sem inventar critério de seleção.
3. PDF comparativo tem título próprio, diferença absoluta/pontos percentuais, variação relativa e aviso de incompatibilidade. A escolha usa a ordem inicial/atual, recusa comparação sem dois registros e reseta seleção de relatório ao trocar avaliado.
4. Diagnóstico soma cinco ensaios externos no progresso, lista os resultados externos e filtra todos os cinco estados previstos; falha de ensaio executado não é mascarada como BLOCKED. Atualiza contagem após a execução.
5. Menu Avaliações fica ativo no assistente; resumo do Dashboard e consultas são atualizados quando cadastro muda.
6. Comando de qualidade: a meta global de 90% é verificada, a cobertura Node inclui novas suítes e a aprovação de produção nunca é inferida automaticamente de testes automatizados.

## Evidências e limites desta execução

- Sete falhas reproduzidas contra base original pelos novos testes; oito testes novos aprovados, incluindo série de 50 mil pontos. Regressão Node: 96/96, catálogo: 395/395, tipagem estrita aprovada. 40 verificações de interface (320/360/768/1440 px) aprovadas em Chromium temporário offline. O primeiro ensaio de interface parou por não expandir a seção de detalhes; roteiro corrigido, resultado final documentado.
- Cobertura V8 dos arquivos carregados pelo Node: 87,23% linhas, 88,24% ramificações, 89,98% funções. Não comparável à cobertura integral combinada do Work; ESLint, cobertura com denominador integral, auditoria atual de dependências e testes Playwright Node não reexecutados por dependências indisponíveis (`npm ci --offline` ENOTCACHED).
- Ensaio de 100/1.000 sessões completas fictícias em Web Crypto aprovado; 10.000 excedem 24 MiB (41.410.708 bytes) e 50.000 geram 100.000 registros físicos e 207.050.708 bytes. Aumentar limites indiscriminadamente não é solução. Projetar persistência segmentada, transações, migração/rollback e testes nativos antes de alterar formatos.
- Veredito: NO-GO produção e dados reais. Não foi realizada auditoria científica, metrológica, clínica ou de segurança independente. Nenhuma publicação.
