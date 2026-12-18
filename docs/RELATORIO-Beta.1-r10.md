# EvoluForce 2.0 — Beta.1-r10

Candidata para inspeção com dados exclusivamente fictícios. Não publicada.

## Rastreabilidade
Base única: EvoluForce-2.0-beta.1-r03-FONTE.zip,
SHA256 fe281bacea4a4c5e50aa4b59bc5eb55f8e01bb11797e51bbc59f1ab236c58c79.
Requisitos: análise Markdown da r03. Nenhum código de outra versão foi
incorporado. Foi consultada a referência científica identificada na base para
confirmar os bloqueios documentais.

| Revisão | Intervenção |
| --- | --- |
| r04 | Decomposição do monólito de interface em 11 módulos, preservando os contratos e armazenamento. |
| r05 | Documentação dos cinco destinos, tipos nos componentes, renomeação do renderizador PDF para nome neutro. |
| r06 | Menu com ícones, layout adaptativo em tablet/desktop, painel lateral de revisão da coleta, tokens de tema unificados. |
| r07 | Indicadores do início, gráficos com escala e guias, organização da central de PDF e testes em seis larguras. |
| r08 | Compactação sem perda do recurso de fonte; TTF, mapeamentos, métricas e licença preservados. |
| r09 | Revisão documental SFT; regressão exaustiva dos valores ambíguos em toda faixa de idade, sem inventar classe. |
| r10 | Consolidação, importações, tipagem, refinamento visual final, identificação de versão e regressões das distribuições. |

## Oito apontamentos
1. Interface: app.cjs de 61.583 para 1.743 bytes; módulos específicos, mantendo a coleta como o maior módulo.
2. Cinco destinos documentados e preservados: Início, Avaliados, Resultados, Relatórios, Ajustes.
3. Renderizador com nome neutro; estilo aprovado HOM35 mantido.
4. Recurso fonte: de 172.748 para 144.587 bytes (-16,3%), sem alterar os 1.522 mapeamentos. PDF sintético comparado pixel a pixel e por extração de texto.
5. As oito ambiguidades SFT foram protegidas e testadas, mas sua solução científica permanece bloqueada. Consultar AUDITORIA-SFT-r09.md.
6. Ocorrências textuais de any em src/cjs: 89 -> 63 (-29,2%). TypeScript strict continua aprovado. Tipagem parcial: os usos restantes incluem fronteiras dinâmicas e contratos legados. Não se afirma eliminação total.
7. Layout responsivo (320, 360, 768, 1024, 1280, 1920 px), revisão visual de capturas reais, gráficos e central de PDF.
8. Tokens escuros unificados, com resolução do tema do sistema em um único conjunto de variáveis.

## Preservações
PDF completo, executivo e evolução por período; backup cifrado; API opcional
de escolha de pastas externas, separadas para backup e PDF; fallback para
download; cópia após concluir avaliação quando habilitada. Banco de inspeção
isolado da PWA, sem instalação a partir do arquivo HTML local. Nenhuma
migração de dados ou mudança de formato de backup introduzida.

## Validação e limites
Consultar diagnóstico JSON e logs em evidencias/r04-r10.
- A janela nativa do seletor de pastas e permissões reais de Android/Windows
  não foram homologadas. Teste automatizado usa API simulada com conteúdo real.
- Instalação física e reabertura do aplicativo em dispositivos móveis reais,
  calibração do dinamômetro/balança e validação científica independente
  continuam pendentes.
- Estresse de quota física não pode ser declarado homologado.
- Não há liberação para uso profissional com dados reais. O HTML entregue é
  de inspeção, e o código-fonte contém o build PWA local.
