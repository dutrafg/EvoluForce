# EvoluForce F20-r35 — 0.20.34 — Revisão P2

Base: r34 (0.20.33), código e contratos preservados; não publicado. Dados fictícios exclusivamente. Status NO-GO.

## P2-08 — Acessibilidade, campo e responsividade (parcial)
- Cronômetros fixos e configuráveis invalidam coleta em ocultação, perda de foco, pagehide e freeze; removem listeners no descarte. Não iniciam enquanto o documento estiver oculto. O protocolo não muda e não se atribui resultado de teste interrompido.
- Região de tabela com foco por teclado e nome acessível; confirmação restaura foco quando o elemento original continua conectado. O mapa corporal já oferece seletor de região equivalente.
- Regras de largura intrínseca e quebra de rótulos, alvos de 44 px para botões/links com classe botao/sumários, bordas de 2 px nos contêineres de alto contraste. Consolidação integral do CSS não concluída.
- A capacidade de equipamentos continua sujeita aos contratos existentes; não foi introduzida nova regra de capacidade no fluxo unificado nem reintroduzida bioimpedância. QA-05 ainda exige confirmação do cenário e do equipamento aplicável no fluxo atual.
- Pendente: viewport 320/360 px, zoom, alto contraste, teclado/leitor de tela e cronômetro em Android/Windows; não houve renderização nativa do aplicativo nesta revisão.

## P2-09 — PDF (parcial)
- Mapeamento WinAnsi ampliado e substituições de símbolos científicos aplicadas antes da quebra por largura; Unicode sem glifo recebe notação explícita [U+XXXX], não uma interrogação. Cabeçalhos muito extensos são limitados para proteger área útil; identificação pode ser abreviada em casos extremos. Rótulos extensos de barras paginam e não invadem rodapé.
- PDF sintético gerado pelo motor do aplicativo, renderizado com Poppler e primeira página inspecionada; extração textual preserva acentos e evidencia os caracteres substituídos. Teste de paginação e offsets com texto extremo aprovado.
- Pendente: fontes Unicode completas (não há renderização fiel de todos os alfabetos/emoji), impressão física, testes de layout com múltiplos dispositivos e logotipos.

## P2-10 — CSV, visualização resumida e comparações (parcial)
- Importação CSV UTF-8 com cabeçalho Nome;Nascimento;Turma, aspas, BOM, até 1 MiB/500 cadastros. Prévia dos primeiros cinco e confirmação; validação de todo o lote, novos UUIDs, publicação atômica em memória e uso de uma operação do serviço cifrado. Não atualiza fichas existentes, não mescla homônimos. A prévia não é edição linha por linha. Persistência nativa não validada.
- Exportação CSV de resultados numéricos vigentes da lista filtrada, com ficha, turma, sessão, data, unidade, origem e compatibilidade. Sem anamnese ou parecer; aviso de dados abertos e proteção contra fórmulas. Não é anonimização. Valores negativos podem ser exportados como texto por essa proteção.
- Modo resumido apresenta indicadores numéricos da sessão mais recente do período. Não é autenticação separada, nem mecanismo de autorização para o aluno.
- Evolução mostra também indicadores presentes apenas na sessão atual; não produz diferenças entre origens/unidades incompatíveis. Ainda faltam refinamentos de comparação campo a campo e revisão.

## Testes efetivamente executados
- Diagnóstico interno sintético: 452 PASS, 0 FAIL (6 casos novos).
- Regressão Node: 194/194, incluindo 11 novos testes. A primeira tentativa serial atingiu o limite de execução; a repetição com concorrência 4 concluiu todos os 194 selecionados. Suítes com Playwright excluídas.
- TypeScript do código e worker aprovados; build HTML/PWA concluído.
- PDF sintético renderizado e extraído com Poppler.
- Chromium: abertura file:// recusada por ERR_BLOCKED_BY_ADMINISTRATOR. Não homologados: UI, fluxo CSV no navegador, IndexedDB, PWA, leitor de tela, temporização e impressão reais. ESLint/auditoria npm e validação científica independente permanecem abertas conforme r34.

## Gates
P0: 2 grupos parciais. P1: 5 grupos parciais. P2: 3 grupos trabalhados, ainda parciais. Distribuição de uso real bloqueada. Os resultados deste relatório não substituem validação de segurança e dos protocolos por profissional responsável. Logs de revisões antigas mantidos como históricos, não homologam a r35.
