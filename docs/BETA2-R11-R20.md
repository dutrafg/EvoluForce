# EvoluForce 2.0 — beta.2-r20
## Consolidação incremental r11–r20
Base: main a659cae75419be2b990892707249ca1cb5b96dea, com fluxo de atualização manual PWA preservado. As revisões foram consolidadas em uma entrega, sem substituir o domínio existente pelo protótipo Intuitivo.

| Revisão | Implementação efetiva |
|---|---|
| r11 | Integração seletiva de melhorias de usabilidade; mantém a arquitetura original e o banco real. |
| r12 | Proteção de navegação durante gravações, confirmação de abandono do cadastro, cadastro arquivado protegido, instruções de recuperação sem apagar o cofre. |
| r13 | Primeiros passos, ações orientadas, busca normalizada por acentos/espaços e seleção explícita antes de avaliar. |
| r14 | Histórico com data brasileira, indicação de rascunhos, ações de evolução e avaliação inicial a partir do perfil. |
| r15 | Modo guiado de três etapas alternável com formulário completo; validação visual de medidas; mesmos contratos e autosave. |
| r16 | Períodos inclusivos de 30/90/180 dias, vista de evolução e datas brasileiras. |
| r17 | Vista de estatística (quartis, amplitude, desvio-padrão amostral) e qualidade por indicador; bloqueio de mistura de métodos. |
| r18 | Períodos rápidos também no PDF; ferramentas auxiliares (cronômetro, repetições, Cooper), sem gravação implícita. |
| r19 | Componentes responsivos, indicação acessível de etapas e medidas inválidas, preservação da navegação anterior. |
| r20 | Mais dez verificações de regressão; diagnóstico compacto, veredito interpretável, correção de testes antigos e CI para HTML autônomo. |

## Contratos preservados
- UUID, reservas, revisão e isolamento de homônimos; banco existente (sem mudança de esquema), senha obrigatória, criptografia e restauração.
- Nenhuma classificação científica nova. O teste de Cooper conserva a equação existente e a indicação de estimativa. O registro experimental da balança de suspensão mantém seu bloqueio científico.
- Não se implementou cadastro anônimo ou banco temporário substituto: fluxo rápido exige nome e nascimento reais, para impedir identidades ambíguas. As ferramentas auxiliares são voláteis deliberadamente; não substituem coleta.
- Mantidos os cinco destinos anteriores; a nova seleção abre pelo botão Nova avaliação. Ferramentas ficam como atalho de Início. O modo guiado inicia ao usar a seleção e permanece opcional no perfil.
- A central não materializa a lista completa de casos no DOM; a evidência detalhada continua no JSON.

## Testes e homologação
- ESLint e sintaxe: 72 arquivos, zero falhas. TypeScript strict/checkJs: aprovado. Node: 122 testes, zero falhas. Build: aprovado.
- Chromium: fluxo principal (41 verificações); oito larguras 320/360/390/768/1024/1366/1440/1920; testes axe automatizados; reabertura offline; atualização controlada; autosave, dados cifrados, bilateral, revisão, exportação, relatório local, histórico, migração, armazenamento e memória.
- Fluxo novo r20 em 320 px: cadastro, seleção, navegação guiada, preservação de zero, indicação de medida inválida, estatística, período, busca sem acento, ferramentas, JSON completo sem lista no DOM; aprovado.
- Diagnóstico rápido: 40 PASS / 0 FAIL / 1 WARN / 7 BLOQUEADO = 48.
- Diagnóstico completo: 94 PASS / 0 FAIL / 1 WARN / 7 BLOQUEADO = 102.
- Auditoria: 102 PASS / 0 FAIL / 1 WARN / 7 BLOQUEADO = 110. Cancelamento também testado, incluindo durante operação de armazenamento nativa. O cofre real não foi alterado.
- Teste de estresse nativo: 100, 1.000, 10.000 e 50.000 registros, restauração e reabertura aprovadas. Quota física não comprovada.
- Acessibilidade automática não substitui teste humano com leitor de tela. A ergonomia foi testada mecanicamente, não com grupo de usuários iniciantes.
- A candidata técnica está apta ao uso de inspeção. Permanecem sete requisitos externos, inclusive validação científica independente, instrumento, instalação física Android/Windows, quota real, pasta, privacidade/direitos e auditoria independente. **Não declarar homologação plena de produção.**
