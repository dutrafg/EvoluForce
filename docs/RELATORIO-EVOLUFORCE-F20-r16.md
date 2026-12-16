# EvoluForce F20-r16 — 0.20.15
Base: pacote fonte oficial r15. Referência: análise visual r14 enviada pelo usuário, reavaliada contra r15.

## Implementação
- Histórico: tabela com thead/tbody, alinhamento numérico, alternância de linhas, contêiner rolável. Gráfico com tokens claro/escuro, guias, primeiro/último valor e ponto final destacado. Regra de compatibilidade preservada.
- Mapa corporal: classes temáticas para silhueta e marcador.
- Trilha: nomes e números no desktop; etapa atual distinta e passos anteriores identificados sem afirmar que foram concluídos. Seletor mobile preservado.
- Cartões: destaque elevado, ferramentas de inspeção discretas, aviso de dados fictícios destacado.
- Ícones distintos para física/funcional, marca com seta, lados D/E com acentos distintos, transições condicionadas à preferência do sistema, selos semânticos de diagnóstico.
- Sem mudanças nos cálculos, persistência, protocolo SFT, Cooper ou PDF. Nenhuma publicação.

## Validação executada
130/130 testes Node não nativos; 414/414 verificações internas; 264/264 verificações visuais (6 dimensões x 2 temas); 92/92 fluxo completo (4 dimensões, incluindo gráfico Cooper e tabela). Tipagem estrita, worker, build reproduzível e CSP aprovados. Os dois ensaios iniciais de automação foram preservados: seleção de indicador não comparável e seletor ambíguo; o ensaio final passou após cadastrar cronômetro fictício e selecionar Cooper. O gráfico foi verificado com um ponto; séries com múltiplos pontos não foram testadas nesta rodada. Selos WARN/BLOCKED/NOT_APPLICABLE implementados, mas não individualmente exercitados em navegador nesta rodada. Os ensaios visuais r15 de componentes novos não foram repetidos integralmente. Sem homologação nativa, ESLint, cobertura integral, auditoria científica, teste de zoom 200% ou alto contraste nesta revisão. NO-GO produção.

## Ainda pendente da proposta
Consolidação global CSS, reorganização completa de Configurações, exibição/medidor de senhas, diferença bilateral (depende de critérios comparáveis), cabeçalho fixo por lado, outros refinamentos de estados vazios e escala tipográfica. Sem inventar métricas ou reintroduzir simetria.
