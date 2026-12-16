# EvoluForce F20-r12 — revisão visual (0.20.11)

## Base e referência
Base exclusiva F20-r11 (0.20.10), sem mudança no escopo de coleta. Consulta somente leitura ao repositório dutrafg/Evolufisico2, branch main, diretório `src/runtime-r16/styles`. Foram examinados os seguintes arquivos (hashes dos blobs):

- `150-eft-visual-system-136.css` — b7dedbcd6b8f27572a331711182f75c52bf2d7d4: tokens, cartões 18 px, controles 12 px, foco e hierarquia.
- `145-efi-dashboard-functional-cards-132.css` — 33dbf009cebfb78f62315db5ce688c5470655738: cartões operacionais e acessibilidade.
- `044-ef-profile-three-sections-v2.css` — 0f4e427fe81afb19b5aa8f89eb2be1f975e2f16e: distribuição do perfil e adaptação responsiva.
- `057-ef321-wizard-actions-theme.css` — 5464c042b13d01190f79f0407a453c5c999b262d: ações anterior/próximo e contraste.
- `153-ef-slim-blue-theme.css` — 70dc21036675bbd7ebf07b3bcda43e5bf7b77da7: paleta tonal azul e superfícies claras/escuras.
- `160-ef27-mobile-reachability-style.css` — 066556abe37ad834139bb84e3c19222695b63d84: alcance dos controles, teclado e contraste.

A análise foi do código CSS, não uma inspeção do aplicativo publicado. Não houve alteração no EvoluFísico2. Não se copiou sua folha de estilos; o EvoluForce possui paleta própria azul-petróleo.

## Alterações
- Menu compacto recolhível por botão Módulos em smartphones e telas baixas em paisagem; sete destinos, fechamento ao navegar e Escape com restituição de foco. Barra lateral rolável no desktop.
- Dashboard em três indicadores e painéis separados de avaliações recentes, reavaliações e equipamentos. Base indisponível não apresenta zeros fictícios.
- Perfil com ação Nova avaliação destacada, cartões de registros e anamnese expansível; informações existentes preservadas.
- Avaliação com cabeçalho contextual, barra de progresso temática, estado atual, seletor compacto e controles de coleta com hierarquia. Etapa ativa na faixa horizontal permanece alcançável. Campos de seleção com área de toque de 44 px e caixa de seleção de 20 px.
- SFT e Cooper preservados; observações, resistência, mapa corporal, postura e histórico mantidos. Nenhuma função retirada anteriormente foi reintroduzida.
- Configurações organizadas em grade responsiva; modo claro, escuro e sistema. Aviso de inspeção e estado do armazenamento preservados.
- CSS extraído para `tools/estilos.css` e incorporado ao HTML pelo build, com recálculo dos hashes CSP. Menu e Dashboard em componentes próprios.

## Evidências desta revisão
- 410 verificações internas PASS, 0 FAIL; mesmos IDs da r11.
- 120 testes Node PASS na rodada inicial. Após ajustes finais, a execução conjunta atingiu limite de tempo com 85 aprovados registrados; os 35 restantes foram reexecutados separadamente (34 + 1), todos PASS. Não confundir com suíte nativa completa.
- 60/60 verificações de fluxo no HTML em quatro larguras.
- 184/184 verificações visuais em seis combinações de resolução (320×740, 360×800, 412×915, 832×384, 768×1024, 1440×900), nos temas claro e escuro. Chromium com origem temporária. Capturas das telas incluídas no pacote de evidências.
- TypeScript Strict e worker tipado: PASS. Build repetido: hashes idênticos.

## Limitações
Não foram reexecutados ESLint, cobertura integral, auditoria de dependências, testes nativos IndexedDB ou instalação PWA. Não se realizou homologação física, TalkBack/NVDA, impressão nem validação independente dos protocolos. Os testes de interface não equivalem a conformidade WCAG integral. Mantidos os bloqueios de coleta real e de uso de dados pessoais; armazenamento segmentado permanece pendente. Não houve publicação. Veredito NO-GO para produção.
