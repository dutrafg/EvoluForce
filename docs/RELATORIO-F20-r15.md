# EvoluForce F20-r15 · 0.20.14

## Escopo
Polimento visual sobre o ZIP definitivo da F20-r14. Não foram alterados contratos de dados, fórmulas, etapas da avaliação, protocolo SFT, Cooper, coleta bilateral ou motor de PDF. Nenhuma publicação foi realizada.

## Entregas
- Menu lateral recolhível em telas largas: botão com nome acessível, estado expandido, links com rótulo mesmo no modo somente ícones. Navegação inferior mobile preservada.
- Cadastro em três seções recolhíveis (Identificação, Saúde relatada, Rotina e observações). A identificação abre por padrão; campos e valores permanecem no formulário mesmo ao recolher. Objetivo legado segue oculto.
- Prévia textual do cabeçalho de relatório com nome, CREF, estabelecimento, contato e amostra de cor em tempo real. Indica se há logotipo; não renderiza a imagem do logo na prévia e não altera a CSP.
- Dashboard: ação principal mais compacta, KPIs de altura equivalente, faixa semanal separada com sete barras de contagens reais de sessões vigentes por data civil; não cria medições nem tendências fictícias.
- Coleta: identificação visual D/E, cartões SFT numerados na ordem aprovada, espaçamentos, contornos e rodapé compactados no mobile. A paleta e a navegação aprovadas nas revisões anteriores foram preservadas. Avisos de inspeção e perda dos dados temporários permanecem visíveis.

## Evidências reexecutadas
- 414 verificações internas PASS, 0 FAIL; conjunto de IDs preservado.
- 130 testes Node não nativos PASS, 0 FAIL.
- 258 verificações da matriz visual herdada, 76 do fluxo bilateral/SFT/Cooper/relato/PDF e 132 específicas do novo polimento: 466 PASS, 0 FAIL. A matriz visual e o polimento cobrem seis dimensões e dois temas; o fluxo completo cobre quatro dimensões.
- TypeScript Strict, build reproduzível, hashes CSP gerados pelo build e ZIPs conferidos.
- Capturas reais em Chromium com dados fictícios. PDF gerado e reexportado pelo fluxo de teste, sem alteração do motor de PDF.

## Limitações e decisões
As seções secundárias do cadastro iniciam recolhidas; a lateral recolhida não persiste após recarga. A prévia é textual, não uma reprodução gráfica integral do PDF. A consolidação global do CSS continua parcial. A primeira execução do novo teste de navegação revelou espera insuficiente para hashchange; o roteiro foi ajustado para esperar o painel visível e toda a bateria foi reexecutada. Nenhuma falha final.

Homologação nativa, instalação PWA física, ESLint, auditoria de dependências e cobertura integral não reexecutadas nesta rodada. Permanecem as restrições de privacidade, equipamentos e armazenamento da r14. O HTML é temporário. Veredito: NO-GO para produção e uso com dados pessoais reais.
