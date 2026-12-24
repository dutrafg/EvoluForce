# Evolu Design System 1.0
**Referência oficial**: EvoluGym R210, commit b31edb12f43d214c54b90b5d273bae2d1605aabd, HTML SHA-256 96e5e0de2fae59c6009dd44159708fc97302f187537b62aa58882bffbc7d1ba6. Validação técnica: 305/309 PASS, 4 MANUAL; 360 layouts, axe 18 páginas sem violações detectadas. Avaliação física/independente não concluída. Tokens obtidos de getComputedStyle no Chromium real, ambos os temas, em ds-evidence/R210-computed-tokens.json.

## Fundamentos e tokens
| Papel | Claro | Escuro |
|---|---|---|
| Fundo | #f4f6f4 | #0f1114 |
| Campo/elemento | #f8faf8 | #14171b |
| Superfície | #ffffff | #181c20 |
| Superfície hover | #eef2ee | #22272d |
| Texto | #121814 | #f4f6f4 |
| Texto secundário | #526058 | #9ca7ab |
| Borda controle | #c5d0c8 | #384047 |
| Separador | #e1e7e2 | #272d33 |
| Marca | #65a30d | #b9f443 |
| Ação primária efetiva | #355507 (mistura 52% marca com preto, arredondada) | #b9f443 |
| Texto ação | #ffffff | #161e06 |
| Navegação ativa | #3f6212 sobre #ecfccb | #b9f443 sobre rgba(185,244,67,.14) |
| Sucesso | #15803d | #22c55e |
| Atenção | #b45309 | #f59e0b |
| Erro/Destrutivo | #b91c1c | #f87171 |
| Informação | #0369a1 | #38bdf8 |

Tipografia local system-ui/-apple-system/BlinkMacSystemFont/Segoe UI; base 16px peso400, cabeçalho responsivo 20,48–28px peso800 tracking -0,02em; secundário 14,72px; botão 13,76px peso600; legenda 12–14px. Escala 4/8/12/16/20/24/32px. Raio controle 10px, painel 16px. Sombra leve claro 0 1px 3px rgba(15,23,42,.06); escuro 0 1px 2px rgba(0,0,0,.12). Sombra modal 0 8px 24px rgba(15,23,42,.08) claro e 0 6px 20px rgba(0,0,0,.18) escuro. Bordas discretas, sem gradiente decorativo.

## Navegação e componentes
- Barra lateral desktop de 248px, cabeçalho compacto, área de trabalho fluida sem teto global. Smartphone: navegação inferior única, cinco destinos próprios do aplicativo, altura 64px + safe area, cabeçalho superior curto. Tablet: adaptar densidade, não comprimir campos. Não copiar módulos de outro aplicativo.
- Ícones vetoriais de traço uniforme (~20px), decorativos quando acompanhados de rótulo; nome acessível em ações ícone-only, estado ativo aria-current. Marca Evolu compartilhada, sufixo Gym ou Force próprio. Sem mídia remota.
- Botão primário destacado, secundário neutro, destrutivo com cor semântica e confirmação. Desktop 40px e mobile meta 44x44px, manter 44px quando possível. Foco visível 2px, offset2, ordem lógica de teclado, skip link.
- Cards apenas para agrupamentos genuínos; indicador alinhado e legível, métricas antes de ações acessórias. Cabeçalhos claros; filtros e ações secundárias recolhíveis sem perda de dados. Formulários label associado, mensagem aria-describedby quando inválido, campo de erro preservado. Tabelas móveis convertidas em cartões quando largas; rolagem horizontal apenas intencional de dados densos, não da página.
- Abas/filtros com estado aria-selected/pressed; modais com foco confinado, retorno e confirmação. Mensagens status/alert em linguagem humana. Estados vazios com CTA contextual, loading sem falsas promessas. Modo claro/escuro e preferências existentes preservados; paletas alternativas continuam disponíveis, Original passa a identidade Evolu.
- Gráficos SVG locais: título, unidade, legenda, sem estimativa apresentada como medição; cores semânticas com texto e equivalente tabular; informação não se apoia só em cor. Relatórios PDF: A4, fundo claro, cabeçalho Evolu + profissional, cor de marca, tabelas legíveis, hierarquia, paginação e ausência de página vazia; campos e fórmulas próprios do aplicativo intocados. Preferências de PDF existentes preservadas. Dados médicos e classificação do EvoluForce não são transferidos ao EvoluGym.
- Responsividade: 320,360,390,412,768,1024,1366,1920 reais em Chromium; temas/retrato/paisagem. WCAG 2.2 AA referência, axe e inspeção manual, alvos/contraste e estados. Sem alegar certificação integral ou validação física sem aparelho.

## Implementação
Tokens canônicos reutilizáveis no CSS do EvoluForce por aliases compatíveis com classes locais, sem duplicar componentes de domínio. Navegação usa os cinco destinos existentes; subfluxos de avaliação, módulos Resultados (evolução/estatística), Relatórios, equipamentos e diagnóstico mantidos. Preservar backup, cifragem, IndexedDB, protocolos, privacidade, PWA e IDs. Não modificar EvoluGym durante esta padronização. Desempenho e acessibilidade a homologar em DS09/DS10. Documento atualizado conforme evidência das etapas.

### Correções comprovadas na aplicação Force
Para selos com fundo semântico tingido em tema claro, o texto usa #166534 (sucesso) e #92400e (atenção) para alcançar contraste AA; as cores semânticas originais continuam disponíveis. Datas em coluna única até 380 px. A matriz DS09 verifica conteúdo preenchido, além das telas vazias.
