# EvoluForce F20-r13 · 0.20.12

## Base e escopo

Derivada da F20-r12 (0.20.11), com base na análise enviada em `EvoluForce-F20-r12-analise-e-renovacao-visual.md`. A coleta atual de dez etapas, as exclusões da r11, os contratos de domínio, as fórmulas, os vínculos e o formato do armazenamento foram preservados. Nenhuma publicação. Dados fictícios exclusivamente.

## Rastreabilidade do relatório recebido

| Item | Alteração | Evidência e limite |
|---|---|---|
| B1 — ID duplicado | `av-historico` reservado à anamnese; `av-versao-anterior` no backup, com as duas referências corrigidas. Build recusa IDs estáticos repetidos. | Dois contratos DOM distintos em 12 combinações e teste Node das três distribuições. Exportação persistente não revalidada: política de navegação do ambiente bloqueia localhost. |
| B2 — Contraste | Tokens claro/escuro independentes, cor do texto do botão semântica; primário escuro #4aa3d4 com texto #07121f. | Em Chromium, botão Novo avaliado: contraste texto/fundo 7,38:1 no claro e 6,71:1 no escuro; botão/superfície 7,38:1 e 5,92:1. Não representa auditoria de todos os pares WCAG. |
| B3 — Stepper | Círculos numerados com título e nome acessível; quebra de linha no desktop, seletor compacto no mobile. | Sem corte do stepper nas dimensões desktop testadas; navegação de etapas e SFT aprovadas. |
| B4 — Cor | Campo de cor limitado a 56 px; estilo local para o seletor de arquivos. | Dimensão conferida em Chromium. |
| B5 — Ações | Agrupamento com espaçamento, remoção de logo secundária. | Teste de gap e inspeção das configurações. |
| B6 — KPIs | Linhas explícitas, número tabular, altura mínima para rótulos. | Captura mobile e desktop. |
| B7 — Cadastro | Textareas com altura mínima uniforme e alinhamento inferior; nome obrigatório identificado. | Inspeção e fluxo de cadastro; alinhamento exato de todos os campos não medido de forma independente. |
| R1 — Confirmações | Componente `dialogos.cjs` com `<dialog>`, cancelamento padrão, retorno booleano assíncrono, prevenção de abertura simultânea. Chamadas nativas de confirm substituídas; confirmação redundante de nova medição retirada. Ações destrutivas existentes continuam protegidas. | Escape não descarta a sessão; confirmação explícita cancela; testes de fluxo. Confirmações dos backups/migração e todos os demais caminhos ainda exigem ensaio persistente. |
| R2 — Navegação | Título e painel atualizados antes dos serviços de renderização; alerta textual em caso de falha na atualização do conteúdo ou da sessão. | Navegação sem erros nos cenários executados; falha injetada de serviço não testada. |
| R3 — Tema | Script de leitura da preferência antes do CSS, com hash próprio na CSP. | Verificação de hashes para todos os builds; alternância segmentada medida no navegador. Reabertura com localStorage bloqueada no ensaio nativo. |
| R4 — CSS | Substituição dos tokens na fonte e eliminação de algumas regras contraditórias. | Parcial: ainda há regras herdadas que precisam de consolidação formal. |

## Renovação visual aplicada

- Direção Precisão esportiva, conforme o documento: petróleo profundo, laranja em CTA principal e superfícies neutras. Modo escuro com acento e primário mais luminosos; fonte de sistema local, sem download de fontes.
- Menu desktop agrupado em Trabalho, Análise e Sistema. Barra inferior mobile com Início, Avaliados, Avaliar, Análise, Mais; menu completo no painel Mais, acessível por teclado. Ações móveis fixas com espaço reservado no conteúdo e comportamento próprio em paisagem.
- Seletor direto de avaliado com busca no Dashboard e no módulo Avaliações. Usa UUID, distingue homônimos, não cria sessão de outro aluno por nome. Limite de 50 resultados por busca, com instrução para refinar.
- Rodapé da sessão com Voltar, Próximo/Concluir e Salvar rascunho; voltar ao perfil e cancelar em Mais opções. Cabeçalho sticky em desktop alto, indicador de gravação, cartão de resultado Cooper destacado.
- Configurações organizadas em Relatórios, Aparência, Dados e backup, Diagnóstico e Offline; controle segmentado sincronizado com a preferência existente.
- Não reintegra objetivos, perimetria, adipometria, BIA, simetria ou questionários à nova coleta. Históricos preservados.

## Execução comprovada

- 410 verificações internas síncronas; zero FAIL. Mantidos todos os IDs anteriores.
- 122 testes Node não nativos, zero falhas (120 herdados + dois de HTML/CSP).
- 60 verificações de fluxo de avaliação e 258 verificações visuais/funcionais em Chromium (320×740, 390×844, 768×1024, 1024×768, 1366×820, 832×384, claro e escuro).
- TypeScript Strict e build reproduzível.
- Inspeção manual das capturas Dashboard mobile/desktop e SFT escuro.
- O ambiente recusou a navegação localhost com ERR_BLOCKED_BY_ADMINISTRATOR. Não houve contorno; teste de backup nativo BLOCKED. ESLint, cobertura integral, auditoria de dependências e ensaios físicos não reexecutados nesta revisão.

## Continuidade

As sugestões de sidebar recolhível em desktop, sparklines com séries reais, estados vazios ilustrados, seções recolhíveis do cadastro, sufixos de unidade dentro dos campos, prévia do cabeçalho de PDF, gráficos acessíveis avançados e consolidação integral do CSS ficam para uma revisão específica, sem criar dados fictícios como resultados reais. A troca de IDs e os diálogos devem ser homologados em PWA persistente. NO-GO para produção.
