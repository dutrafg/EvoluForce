# EvoluForce — CONT09 (0.20.49-cont.9)

Base exclusiva: pacote EvoluForce-F20-CONT08-FONTE.zip. Escopo: itens 01–04 do documento EvoluForce-analise-CONT08.md, com preservação dos sete destinos independentes da CONT08.

## Implementação

| Item | Alteração | Resultado |
|---|---|---|
| 01 | Rotas antigas `#muscular` e `#funcional` resolvidas para `avaliar` junto com `#avaliacao-unificada`; tela Em planejamento removida. `#fisica` continua histórico. | Implementado e testado |
| 02 | Textos de avaliação muscular e funcional atualizados; rótulos comuns de nome, cadastro, salvamento e migração simplificados. Avisos explícitos de inspeção e ensaio fictício mantidos. | Implementado |
| 03 | Remoção dos dois botões redundantes de Evolução e Estatística na ficha; abas e módulos diretos preservados. Estado vazio de Avaliações mostra mensagem útil sem duplicar botões. | Implementado e testado |
| 04 | Botão flutuante oculto na rota de avaliação; rodapé sem reserva artificial de 74 px; link Voltar às avaliações visível, protegido pelo mecanismo existente de saída e rascunho. Barra lateral desktop preservada. | Implementado e testado |

## Testes e evidências

- Diagnóstico interno final: 476 PASS, 0 FAIL. ARQ09, VER02 e ENG02 foram atualizados para o contrato real de redirecionamento; nenhuma verificação válida foi removida.
- Regressão Node de 39 arquivos: 274 PASS e 1 FAIL inicial (expectativa antiga de rota no ENG02, refletida no teste de diagnóstico de cadastro). Após corrigir o contrato esperado de reentrância, reexecução específica do teste de cadastro PASS. Dois novos testes de rotas PASS. Total de 277 casos distintos aprovados nas execuções combinadas; não houve nova execução integral única depois da correção.
- TypeScript integral e service worker: PASS; build com hashes SHA-256 idênticos em duas execuções.
- Chromium em HTML isolado: sete módulos, três aliases, retorno às Avaliações e menu ativo nas cinco dimensões (320×700, 390×844, 844×390, 768×1024, 1366×768). No celular: dois avaliados sintéticos, abas sem botões redundantes, histórico vazio, análises independentes, seletor de etapas, confirmação de saída cancelada preservando peso, conclusão e acesso ao PDF, atalhos de dados e segurança. Capturas reais em evidências.
- Nove arquivos de testes Node dependentes de Playwright não executados; o ensaio visual acima é independente deles e não comprova persistência nativa, download físico ou instalação PWA. Não foram repetidos os testes de armazenamento de 50 mil sessões, nem auditoria de dependências ou validação científica.

## Limites e próximos passos

Nenhuma alteração nos contratos de dados, criptografia, fórmulas, motor PDF ou migração definitiva. O aviso de inspeção continua visível; a reorganização global do cabeçalho fica para o item 05. Próxima rodada CONT10: 05 centralizar aviso, 06 simplificar Início, 07 consolidar sete módulos sem removê-los, 08 desacoplar a renderização de análises. R55/R70 e otimização de memória em larga escala continuam pendentes. GO apenas inspeção fictícia; NO-GO produção.
