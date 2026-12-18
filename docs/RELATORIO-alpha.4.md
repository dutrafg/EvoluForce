# Alpha.4 — Rascunho automático transacional
- Após 1,2 s sem alterações, valida o contrato e grava no cofre IndexedDB; alterações inválidas permanecem exclusivamente na interface e não sobrescrevem o último commit válido.
- ID da sessão e testes estável; revisão otimista, sem duplicar sessão; confirmação manual para concluir; entradas durante o commit voltam a agendar gravação.
- Bloqueio de navegação e cofre durante commit. Aviso de alteração não salva antes de sair. Falha ou fechamento antes da confirmação pode perder as alterações ainda não persistidas.
- Testes: 38 Node, 35 regressão Chromium, 7 muscular (reteste após correção de seletor na confirmação pós-commit), 3 autosave. Lint, TS strict e build passaram.
- Sem validar instrumento de força inferior, sem classificação SFT, sem publicação. NO-GO.
