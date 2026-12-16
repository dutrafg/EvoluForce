# EvoluForce — Auditoria consolidada F20-r36 (0.20.35)

Base exclusiva de desenvolvimento: r35 (0.20.34). Revisão de estabilidade, sem introduzir novos módulos ou alterar protocolos científicos. Nenhuma publicação, nenhum dado pessoal real. A análise confrontou os relatórios r33/r34/r35 e a auditoria original com os módulos atuais de persistência, credenciais, armazenamento segmentado, CSV, downloads, diálogos, PWA, diagnóstico e limites de volume. Não equivale a auditoria exaustiva de todas as linhas ou homologação independente.

## Correções implementadas

1. P0: a publicação experimental segmentada autentica todos os segmentos da geração existente com a senha apresentada ANTES de preparar a substituição. Revisão obsoleta, senha errada ou segmento adulterado são recusados antes de abrir uma transação de escrita. O CAS continua verificando a identidade e agora também os campos do manifesto autenticado. Não habilita migração automática e não constitui proteção contra rollback malicioso por um agente com controle do armazenamento.
2. P1: exportações CSV de cadastro e resultados passam pelo executor de operações existente, evitando concorrência com outra operação desse executor e capturando falhas sem rejeição assíncrona descontrolada. Não confirma download físico.
3. P1: se o agendamento de revogação de URL de download falhar, a URL é revogada imediatamente e a exceção propagada; não fica viva indefinidamente.
4. P2: importação CSV rejeita cabeçalho de uma coluna única com delimitadores dentro das aspas. Cabeçalho legítimo de três colunas continua aceito com ou sem aspas.
5. P2: valores numéricos finitos negativos são preservados como números no CSV de resultados, em vez de receberem apóstrofo. A proteção contra fórmulas permanece para strings controladas pelo usuário; não há garantia da interpretação de separador decimal por todos os programas de planilha.
6. P2: falha na restauração de foco de um diálogo não deixa a promessa de confirmação pendente nem impede nova confirmação. O foco continua sendo restaurado quando possível.
7. Engenharia: três casos adicionados ao diagnóstico com prefixo ESTAB compatível com os testes de contagem histórica. A primeira regressão mostrou três divergências de contagem ao usar prefixo novo; foi corrigida a categorização, sem retirar testes nem modificar suas asserções históricas.

## Evidências da execução

- 8 novos testes de regressão; suíte Node selecionada (sem Playwright): 202 PASS, 0 FAIL. `evidencias/testes-r36.log` e `evidencias/regressao-node-r36.log`.
- Diagnóstico interno síncrono: 455 PASS, 0 FAIL. Não é contagem de requisitos de produção concluídos.
- TypeScript do código e worker, sintaxe de CJS e compilação HTML/PWA aprovados. SHA-256 de todos os arquivos da distribuição idênticos em duas compilações consecutivas. `evidencias/hashes-r36.txt`.
- Ensaios de autenticação segmentada utilizam Web Crypto real e um adaptador somente leitura: não emulam atomicidade, quota ou persistência nativa. O roteiro nativo foi ampliado para verificar a tentativa de publicação com senha errada.
- Chromium em localhost: ERR_BLOCKED_BY_ADMINISTRATOR. Nenhum ensaio nativo concluído. `evidencias/nativo-r36.log`.
- Registro npm: EAI_AGAIN. Sem auditoria de dependências atualizada ou lint integral. `evidencias/npm-r36.log`.

## Estresse de sessões completas (Node, Web Crypto real)

Amostra sintética: duas avaliações físicas, duas preensões, três testes funcionais, mapa, postura e questionário por sessão. Não mede quota do dispositivo nem IndexedDB. A ferramenta contabiliza bytes antes da normalização e a base utiliza o cofre ativo, não o experimental.

| Sessões | Avaliações físicas | Bytes JSON | Resultado |
|---:|---:|---:|---|
| 100 | 200 | 414808 | PASS: cifra, abertura e consulta |
| 1000 | 2000 | 4141708 | PASS: cifra, abertura e consulta |
| 10000 | 20000 | 41410708 | BLOCKED: LIMITE_COFRE (24 MiB) |
| 50000 | 100000 | 207050708 | BLOCKED: AVALIACOES_INVALIDAS |

Os limites não foram relaxados. Suporte para 50 mil sessões requer armazenamento particionado, índices, migração e recuperação verificadas. O protótipo de snapshot segmentado ainda não entrega esses requisitos. Dados brutos dos testes: `evidencias/estresse-completo-r36.json`.

## Matriz consolidada de pendências

| Grupo | Situação após r36 | Falta para concluir |
|---|---|---|
| P0-01 Armazenamento | PARCIAL | Implementar/validar arquitetura particionada de produção, preservar exclusões/reservas, validar migração, quota, interrupções e 50 mil sessões; CAS e recuperação nativos. |
| P0-02 Segurança | PARCIAL | Autenticação/controle de acesso real, retenção e eliminação de dados e cópias, política de privacidade e qualificação física dos equipamentos; auditar rotações e rollback. A credencial automática não substitui autenticação. |
| P1-03 Salvamento | PARCIAL | Concorrência multiaba e arquivos de trabalho em Android/Windows, quota e recuperação após interrupção. |
| P1-04 Imagens/downloads | PARCIAL | Compatibilidade de decodificação, exportações consecutivas e download físico em navegadores móveis. |
| P1-05 PWA | PARCIAL | Instalação, atualização multiaba, offline e retomada em ambiente nativo. |
| P1-06 Ciência | PARCIAL | Validação independente das classificações e protocolos, incluindo lacunas da referência SFT, instrumentos e aplicabilidade. Nenhum intervalo inventado. |
| P1-07 Engenharia | PARCIAL | ESLint, auditoria npm, cobertura completa e suítes Playwright. |
| P2-08 Acessibilidade/campo | PARCIAL | Viewports 320/360, zoom, leitor de tela, foco e cronômetros reais; capacidade de equipamento no fluxo atual, sem reintegrar BIA. |
| P2-09 PDF | PARCIAL | Fontes Unicode integrais e impressão física; permanece WinAnsi com substituições explícitas. |
| P2-10 Exportação/CSS/comparação | PARCIAL | Revisão de exportação no navegador, refinamentos campo a campo e consolidação CSS sem regressão visual. |

BUG-10 e BUG-11: correções r32 preservadas, testes selecionados incluem suas regressões. Não reintroduz simetria como etapa nem bioimpedância na avaliação atual.

## Veredito

NO-GO para produção: dez grupos ainda parciais, apesar das novas correções e resultados aprovados no escopo Node. Não usar dados reais. O próximo trabalho de software prioritário é P0-01/P0-02 (arquitetura de persistência e controles de acesso), seguido de homologação externa. Não declarar pendências de implementação resolvidas apenas por passar testes sintéticos.
