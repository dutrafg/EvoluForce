# EvoluForce F20-r30 — entrega integrada de inspeção

Versão 0.20.29. Base: F20-r18 (0.20.17). Nenhuma publicação. Dados sintéticos exclusivamente. Veredito: **NO-GO para produção**.

## Revisões e alcance

| Revisão | Resultado implementado | Limitação |
|---|---|---|
| r19 | Perfil SFT de seis testes, pontuação por teste, gráfico de barras e integração ao PDF e perfil | Sem percentis imputados; norma fornecida não homologada independentemente. |
| r20 | Tokens de tema escuro centralizados no build, impressão, tokens de espaçamento | Consolidação integral do CSS e biblioteca completa ainda pendentes. |
| r21 | Dashboard com retomada contextual, alerta de arquivo, avatar, preferência lateral e etapa de rascunho | Persistência real não homologada. |
| r22 | Cronômetro opcional de duração fixa, interrupção em suspensão/troca de visibilidade, vibração/Wake Lock opcionais, alto contraste externo, leitura e densidade | Ensaio de interrupção em Chromium; duração integral e dispositivos físicos não homologados. |
| r23 | Modelo anterior restrito ao mesmo UUID e registros vigentes; copia configuração de teste, não medidas; revisão aponta etapas vazias | Não há comparação visual de todos os campos com valores anteriores. |
| r24 | Protótipo isolado de arquivo AES-GCM em segmentos de até 1 MiB; autenticação da ordem e integridade; ensaio de 400 sessões e conversão v1/v2 | Não integrado ao IndexedDB ou arquivo ativo. Limite vigente de 24 MiB preservado; capacidade de 50 mil avaliações completas não comprovada. |
| r25 | Link manual de backup sem expiração prematura, verificação criptográfica sem importação, controles de senha e alerta de capacidade | Backup persistente, escolha de pasta e salvamento nativo não ensaiados nesta entrega. |
| r26 | Campo opcional turma, filtro, CSV de cadastros selecionados com proteção contra fórmulas | Importação CSV transacional e exportação de resultados por turma pendentes. CSV é aberto, não cifrado. |
| r27 | PDF resumido pelo histórico com SFT, força, Cooper e relato quando presentes; PDF completo preservado | Não é modo aluno integral; não garante uma página. |
| r28 | Diferenciação explícita do HTML e PWA no painel Offline; controles de instalação ocultos em HTML | Não foi liberado build de uso real. Avisos de inspeção e diagnóstico preservados. |
| r29 | Novos testes de perfil, CSV e preservação do formato, novos casos do diagnóstico, tipagem estrita | ESLint, auditoria atual de dependências e cobertura integral não reexecutados. |
| r30 | Build integrado, regressão de núcleo e ensaios Chromium em HTML de inspeção | Homologação nativa e científica permanece aberta. |

## Evidências efetivamente obtidas

- Diagnóstico sintético: 429 PASS, 0 FAIL.
- Node: 139 casos concluídos sem falhas antes do limite da primeira execução; os 19 restantes (segmentos, SFT, worker) foram executados separadamente e passaram. Total: 158 casos do núcleo selecionado, excluídas as suítes nativas dependentes do Playwright npm. A execução final direcionada após últimos ajustes repetiu 8 casos sem falha (já contidos no total).
- Chromium offline: 28 verificações de continuidade/conclusão/PDF e 14 verificações de novas funções (turma, CSV, interrupção do cronômetro, classificação, PDF resumido, ausência de erro JS e overflow). 390×844 escuro e 1366×820 claro. Primeira automação de PDF resumido não abriu o histórico recolhido; script corrigido e reteste passou. Não houve falha de geração do PDF nesse ensaio.
- Arquivo de exemplo r18: abriu e foi recifrado em Node/Web Crypto, preservando 1 ficha e 1 sessão; comparação integral do snapshot passou.
- Tipagem TypeScript estrita incluindo worker passou. HTML e PWA reproduzidos com os mesmos SHA-256.
- Não há dependências npm instaladas para executar toda a suíte nativa ou cobertura. HTML de inspeção aberto por set_content offline, não por file://. Não comprova gravação nativa Android/Windows, IndexedDB e Service Worker reais, nem Wake Lock/vibração físicos.

## Dados e segurança

Use somente dados fictícios. O arquivo de trabalho continua no envelope cifrado v1. Concluir em HTML registra a sessão em memória; salve a cópia e confira o arquivo antes de fechar ou trocar o HTML. O navegador pode não permitir seletor de pasta, e o fallback é download. O arquivo de r18 é compatível com r30; novos campos opcionais (turma e etapa do rascunho) podem não ser aceitos por versões antigas. Preserve uma cópia original antes de atualizar. Não use uma revisão antiga para sobrescrever um arquivo novo. Nenhuma etapa retirada foi reativada. Nenhuma tabela científica foi alterada por suposição.
