# EvoluForce — R42 (0.20.41)

Base: R41 (0.20.40). Estabilização incremental sem novos módulos, sem dados pessoais reais, sem publicação em produção.

## Alterações

- P0-02: exclusão definitiva da ficha agora descarta as cópias anteriores e o histórico local na mesma transação CAS que publica o novo cofre. Mantém outras fichas e reservas permanentes. O aviso de confirmação informa a perda de todas as gerações anteriores locais; arquivos externos e cópias físicas não são apagados. As futuras gravações retomam o histórico a partir da base já expurgada. A operação é restrita à exclusão já permitida pelo domínio (ficha arquivada sem avaliações ou sessões não canceladas). Não remove cadastros com avaliações, nem representa garantia de descarte físico/seguro ou conformidade LGPD integral.
- P0-02/P1-03: exportação atual, normal e portátil, passa a recusar revisão inferior à confirmada na sessão ou conteúdo diferente na mesma revisão; troca de chave bloqueia a sessão. Exportação histórica explicitamente escolhida continua disponível. Não constitui proteção contra rollback integral entre reinícios nem contra manipulação por terceiros com acesso ao perfil do navegador.
- Engenharia: política de retenção e classificação da revisão separadas em módulo testável. Três casos sintéticos incorporados ao diagnóstico. Sem alteração de formato, algoritmo criptográfico ou limites de capacidade. Importação de reservas já excluídas não provoca descarte desnecessário.

## Evidências R42

- TypeScript e worker: PASS.
- Diagnóstico interno: 465 PASS, 0 FAIL (462 anteriores + 3).
- Regressão Node: 222 PASS, 0 FAIL, em duas partes independentes (131 + 91). Seis novos testes (três de política pura e três de integração com Web Crypto e protocolo de IDB simulado). Uma primeira execução sequencial foi interrompida pelo limite do ambiente; não foi contabilizada. As suítes nativas com Playwright não foram executadas nesta revisão.
- Testes confirmam exclusão e reabertura sem o cadastro, preservação de outros cadastros, recuperação de backups novos sem a ficha excluída, rollback de quota mantendo cofre/histórico/ficha e recusa de exportação de revisão antiga.
- O banco experimental por entidades não foi integrado à aplicação. Testes de estresse R40/R41 não repetidos nesta revisão; não extrapolar seus resultados. Dependências e validação científica independente continuam não homologadas. Não foi tentado contornar os bloqueios de navegador e npm das revisões anteriores.

## Matriz residual

| Grupo | Estado | Falta |
|---|---|---|
| P0-01 | Parcial | Arquitetura incremental cifrada por entidades, índices, migração segura, quota, desempenho móvel e recuperação física |
| P0-02 | Parcial | Autenticação explícita de usuário, retenção de fichas clínicas e arquivos externos, rollback entre reinícios, LGPD e qualificação dos instrumentos |
| P1-03 | Parcial | Concorrência, gravação e recuperação reais em Android/Windows |
| P1-04 | Parcial | Imagens e downloads nativos |
| P1-05 | Pendente | Instalação, atualização e offline PWA |
| P1-06 | Pendente | Validação científica independente dos protocolos e tabelas |
| P1-07 | Parcial | Auditoria atual de dependências, lint e cobertura do navegador |
| P2-08 | Parcial | Acessibilidade, zoom, leitores de tela e cronômetros reais |
| P2-09 | Parcial | Unicode integral e impressão física |
| P2-10 | Parcial | Regressão visual e exportações campo a campo |

Veredito: GO somente para inspeção com dados fictícios; NO-GO para produção. A exclusão é lógica e o aplicativo não foi validado em aparelho físico. Prioridade seguinte: armazenamento incremental e autenticação de usuário, seguidos dos demais pontos de implementação e homologação.
