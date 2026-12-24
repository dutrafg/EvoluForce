# EvoluForce beta.2-r92 — DS01–DS10
Base oficial R91: 31bbe08eaedc69438eb92988274c70af84a937e7. Referência visual EvoluGym R210: b31edb12f43d214c54b90b5d273bae2d1605aabd. Ambos preservam independência funcional e de dados. Somente EvoluForce modificado. Sem alteração de fórmulas, esquemas, protocolos ou regras de armazenamento.
## Implementação e evidência
| Etapa | Entrega |
|---|---|
| DS01 | Auditoria antes: 30 capturas iniciais, 68 superfícies adicionais, tokens computados R210. |
| DS02 | Evolu Design System 1.0, cores e componentes compartilhados. |
| DS03–DS05 | Shell responsivo, menu único, botões e campos, Dashboard e Avaliados. |
| DS06 | Coleta física, funcional e muscular com cartões e medidas responsivos. |
| DS07 | Filtros, gráficos e indicadores de evolução e estatística. |
| DS08 | Ferramentas, equipamentos, ajustes, diagnóstico, identidade de PDF e ícones. |
| DS09 | 544 combinações (17 superfícies × 8 larguras × 2 temas × 2 orientações), 68 auditorias axe. |
| DS10 | Limpeza das redundâncias comprovadas, build reproduzível, regressão funcional e persistência. |
## Resultados da candidata final
- Lint e TypeScript: PASS; testes unitários 190/190; build PWA reproduzível.
- 26 scripts de regressão de navegador concluídos sem erro na execução final, todos com o mesmo hash dos artefatos. Não equivalem a 26 verificações únicas ou à homologação integral de cada ambiente.
- Matriz DS09: 544/544 layout PASS; 0 exceções capturadas; 0 controles pequenos/sem identificação detectados pela rotina; 68/68 páginas sem violações detectadas pelo axe (não é certificação WCAG).
- Diagnósticos: rápido 82 PASS/1 WARN/7 BLOQUEADO; completo 155 PASS/1 WARN/7 BLOQUEADO; auditoria 163 PASS/1 WARN/7 BLOQUEADO; 0 FAIL nos três modos. Cancelamento preservou cofre e removeu sandbox.
- Estresse real: restauração e reabertura 100, 1.000, 10.000 e 50.000 registros; restauração aditiva, snapshot e conflito; rollback DataError PASS. Imposição de quota física pelo navegador BLOQUEADO.
- PWA: atualização R91→R92 aguardou ação explícita, preservou cadastro; offline e persistência em Chromium exercitados.
- PDFs adulto, adulto revisado, senior: gerados pelos motores nativos, 2 páginas A4 com conteúdo por página. Inspeção visual sem página vazia; PDF e regressões de relatórios preservados.
- Correções reproduzidas: calendário de datas em Resultados a 320 px extravasava 17 px; corrigido. Contraste de selos em tema claro 4,38:1 corrigido. Teste histórico R60 selecionava um option invisível em vez da linha de histórico; asserção passou a exigir uma linha visível, estado Concluída e PDF, mantendo o fluxo. Falhas iniciais preservadas nos logs.
- CSS: 23.051 → 30.084 bytes (novo sistema responsivo; remoção localizada de duplicatas, sem alegação de redução global).
## Limitações reais
WARN de estimativa de heap; sete bloqueios mantidos: validação científica independente, balança de suspensão, autorização real de seletor de pasta, quotas/memória física, instalação/reabertura no aparelho físico, direitos/privacidade/finalidade comercial, auditoria independente de segurança/acessibilidade. Não são considerados PASS. Não há homologação clínica nem certificação de acessibilidade; preservar cuidados e avisos científicos da base. Testes executados em origem isolada com dados sintéticos; não modificam registros do proprietário. Instalação em smartphone físico e compartilhamento/armazenamento nativo devem ser verificados no aparelho.
## Parecer
GO técnico para integrar o refinamento visual na main, autorizado pelo proprietário, com as limitações externas acima documentadas; não equivale a aprovação clínica/comercial integral. Preservar R91 como referência de recuperação. Não publicar EvoluGym.
## Execução
PWA: servir dist/ por HTTPS (ou localhost); instalação e SW dependem da origem segura. HTML de inspeção: abrir arquivo individual em navegador, base separada de teste, sem promessa de instalação PWA. Fonte: npm ci; npm run check. Playwright Python e Chromium executável configurado para testes externos. Evidências completas e hashes acompanham a entrega.
