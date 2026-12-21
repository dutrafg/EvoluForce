# EvoluForce beta.2-r61 — revisão independente da auditoria externa

Data: 21/12/2026. Base remota R45: bd6f21750a131330cbad51fd2029d21fcd7b0ee7; base local R60.
A publicação consolida R46–R60 e R61. O HTML recebido tinha título r60 e módulo de versão r61; ambos os hashes CSP conferiam. Foram extraídos e comparados 61 módulos. Dez módulos alterados e CSS foram identificados. O HTML não foi publicado diretamente: reconstrução do fonte e build reproduzível.

## Achados e correções

| Frente | Resultado |
|---|---|
| Avaliado provisório | Preservado o atraso de escrita; nenhuma identidade ghost ao abrir/sair. Autosave só cria cadastro provisório junto com sessão que contenha medida ou texto útil. UUID e promoção preservados; botão de retorno acompanha primeiro commit. |
| Avaliação combinada | Exige preensão válida e teste funcional, mantém bloqueada suspensão experimental; integrado aos rótulos e referências no PDF e seletor de relatório. |
| Cronômetros | Removido duplicado na coleta funcional; mantidos os dedicados e presets auxiliares de 30 s, 2, 6 e 12 min. |
| Camry EH101 | Cadastro inline exige identificação fornecida, sem inventar série. Destaque usa leitura canônica, exclui interrupções e medidas inválidas. Comparação ao vivo usa motor bilateral existente, recusando aparelhos, configurações, descansos e quantidades incompatíveis. Barra neutra e texto descritivo, sem faixas coloridas que poderiam parecer classificação clínica. |
| Diálogos | O modal recebido permitia concorrência e navegação assíncrona que perdia mensagens; substituído por diálogo HTML nativo com fundo inerte, foco inicial em Cancelar, Escape, Tab, e sincronização com autosave e navegação. |
| Ferramentas | Cronômetro por presets, IMC e RCQ estritamente matemáticos e não persistidos. |
| CSS | A consolidação recebida provocou contraste insuficiente em escuro/oceano e controles ocultos que apareciam. Restaurada a folha da R60 comprovada, adicionando estilos dos componentes R61 e corrigindo token --danger. Não foi feita consolidação integral sem regressões; permanece melhoria futura. |
| Engenharia | Corrigidos erros de lint e TypeScript; regenerados versão, HTML, hashes CSP e build PWA. Testes antigos que aceitavam confirm nativo passaram a aceitar o modal de forma explícita no ambiente de teste; fluxo R61 testa cancelamento manual e conclusão. |

## Homologação local

- 160 testes Node aprovados; ESLint, sintaxe e TypeScript strict aprovados.
- 24 suítes Chromium com saída zero. Suíte consolidada executada por HTTP e file://, com dados fictícios: cadastro provisório abandonado, cancelamento, autosave, conclusão, medição atípica, promoção, PDF, backup datado, cadastro rápido, avaliação combinada, comparação bilateral compatível e bloqueio quando incompatível ou fora de limite, temporizador 30 s e IMC.
- Central de diagnóstico: rápido 65 PASS / 0 FAIL / 1 WARN / 7 BLOQUEADO (73); completo 133 / 0 / 1 / 7 (141); auditoria 141 / 0 / 1 / 7 (149). Testados cancelamento e isolamento. As verificações R61 novas estão na suíte de código e de navegador, não foram contadas artificialmente na Central.
- IndexedDB nativo: até 50 mil registros sintéticos; restauração 5.620 ms, reabertura 3.314 ms na amostra local. Cota física bloqueada; simulação e rollback passaram.
- 100 ciclos de navegação: listeners 64 → 64. Testes automáticos de acessibilidade, viewport e PDF aprovados.
- A versão não é cientificamente homologada; sete bloqueios externos e aviso do heap continuam. Instalação PWA, pasta real, capacidade física, calibração e validação científica/profissional, direitos de distribuição/privacidade, auditoria independente ainda exigem ensaios. Backups da R61 que contenham o modelo combinado não devem ser restaurados em versões anteriores sem migração validada.

A entrada direta permanece sem senha local, backups externos cifrados. Testar com dados sintéticos; não confundir publicação de código com homologação clínica ou comercial.
