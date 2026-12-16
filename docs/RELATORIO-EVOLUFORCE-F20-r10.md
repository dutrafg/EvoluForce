# EvoluForce — execução das revisões r03 a r10
Base oficial F20-r02 (0.20.1). Entrega integrada F20-r10 (0.20.9), canal de inspeção. A r02 foi preservada. As revisões são frentes de trabalho integradas nesta entrega, sem builds independentes de cada revisão e sem alegar homologação individual completa. Nenhuma publicação.

| Revisão | Trabalho efetivamente realizado | Veredito |
|---|---|---|
| r03 | 12 etapas selecionáveis; cinco predefinições; compatibilidade de máscaras antigas; recusa de seleção que oculta medidas; painel paginado de rascunhos, retomada específica por UUID e descarte explícito; correção de gravação/retorno; IDs removidos de rascunhos reservados na mesma transação lógica. | Implementação testada em memória e HTML temporário; persistência nativa pendente. |
| r04 | Abas por grupo, gráficos cronológicos com datas reais, amostragem visual limitada sem alterar cálculo, paginação da tabela, amplitude e tendência entre extremos, grupos separados por origem e unidade, observações e questionários acessíveis. | Parcial: comparações bilaterais específicas e revisão científica permanecem. |
| r05 | Tipos PDF muscular e funcional, melhoria de quebra de títulos, continuação, linhas de gráfico e amostragem com extremos. Exemplos individual, comparativo e estatístico regenerados; 5 páginas inspecionadas. | Parcial: tabelas e acabamento integral/relatórios específicos complexos precisam de mais validação. |
| r06 | Dashboard com sessões vigentes recentes, agenda da próxima reavaliação informada na sessão, alertas de equipamentos. Mapa utiliza coordenadas bidimensionais transformadas pelo SVG, histórico textual na análise. | Parcial: mapa é esquemático e não é instrumento anatômico validado. |
| r07 | Indicador exato de bytes do snapshot autenticado, alerta a 80%, reparo da localização do servidor portátil e inicializador, proposta técnica de persistência segmentada. | Parcial: não migrou formato; limite de 24 MiB e 50 mil sessões completas permanecem. |
| r08 | Novo ensaio assíncrono do serviço de cadastro atual, em banco de ensaio nomeado e removível, backup portátil e reabertura; isolamento por UUID; relatório por grupos, orientação de falhas e bloqueios; logs de operações com códigos allowlist. | Parcial: execução nativa deste ensaio bloqueada. |
| r09 | 13 testes novos de domínio/segurança/regressão, 7 verificações internas novas, tipagem estrita e revisão da portabilidade; cobertura Node medida. | Parcial: pacote npm ENOTCACHED; ESLint, auditoria e denominador integral não executados. |
| r10 | Regressão integrada e build repetido, testes em quatro larguras, PDF renderizado, servidor local exercitado, documentação e pacote. | NO-GO integral; bloqueios físicos e de engenharia permanecem. |

## Evidências atuais
- 402/402 verificações síncronas, 395 IDs anteriores preservados; 7 novos POS.
- 109/109 testes Node, 13 novos; três asserções históricas de contagem foram ajustadas para excluir a nova família POS sem mudar as quantidades das famílias antigas. Primeira execução falhou nessas três contagens; execução final aprovada.
- 40 verificações de regressão e 44 específicas dos fluxos novos, Chromium em contexto temporário offline, 320/360/768/1440 px. Não equivalem à homologação nativa nem à suíte completa de acessibilidade. Teste novo de reserva no cancelamento e restauração conservadora.
- Tipagem TypeScript Strict, incluindo worker, e build reproduzível aprovados.
- Cobertura V8 dos arquivos carregados pelos testes: 87,19% linhas, 88,67% ramificações, 89,35% funções. Não é cobertura integral do produto.
- 3 PDFs, 5 páginas A4 renderizadas e inspecionadas visualmente; dados fictícios. Impressão física não executada.
- Servidor portátil extraído do ZIP respondeu HTTP 200 e entregou HTML, manifesto, worker e ícone idênticos aos arquivos do build. O inicializador Windows precisa ser exercitado em Windows físico. A tentativa de Chromium no endereço local retornou ERR_BLOCKED_BY_ADMINISTRATOR. Não se contornou a política.
- npm ci offline retornou ENOTCACHED, ESLint indisponível. Não repetir como atual resultado de auditoria de dependências da r01.

## Compatibilidade e limites
O formato cifrado permanece o original. Novos campos (máscara de 12 etapas e data de reavaliação) e tombstones podem ser desconhecidos pelo leitor antigo. Fazer backup externo autenticado antes de testar atualização. Não realizar downgrade do banco gravado por r10 sem cópia anterior compatível. Rascunhos não expiram automaticamente; descarte explícito mantém reserva de IDs. A meta de 50.000 sessões completas não foi atingida; não aumentamos artificialmente os limites. O ADR descreve a migração ainda não ativada. Dados reais permanecem bloqueados por falta de homologação profissional e de privacidade.

## Resultado
Escopo original avançado, mas não concluído integralmente. Consulte a matriz atualizada e as evidências. Nenhum dado real, publicação ou alteração de EvoluFísico2.
