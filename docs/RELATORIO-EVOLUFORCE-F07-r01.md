# EvoluForce F07-r01 — F06 e F07 consolidadas

Base F05-r07, versão 0.5.6. Nova versão 0.7.0. Sem deploy. As duas fases foram implementadas no mesmo pacote, não foram geradas distribuições intermediárias F06.

## Implementação
- Bioimpedância manual: peso, estatura, percentual de gordura, massa muscular e água corporal; IMC, massa gorda e massa livre.
- Antropometria: 14 circunferências, sete dobras, soma de sete, RCQ; estimativa JP3/Siri opcional com faixa etária.
- Histórico separado por UUID de avaliado, método, equipamento e protocolo. Arquivamento preserva histórico; exclusão com avaliações bloqueada.
- Migração interna de formato 1 para 2, mesma infraestrutura de cofre; backup e CAS abrangem as avaliações.
- UI com prévia, confirmação de ID/nome, limpeza ao mudar aluno ou bloquear sessão.

## Evidências reais
285/285 verificações internas (255 anteriores preservadas por ID/status; VER02 atualizado para quatro módulos planejados). 45/45 testes Node; 64/64 interface física em quatro resoluções; 72/72 interface herdada; 72/72 acessibilidade herdada. Tipagem strict e build reproduzível aprovados. Cobertura V8 do novo contrato de domínio: 100% linhas, 100% funções, 91% ramos; não é cobertura integral.

Migração testada com fixture cifrada pela F05-r07 original. Web Crypto real, armazenamento simulado; rollback e concorrência não homologam o IndexedDB nativo. O ESLint falhou por ausência da ferramenta (127); Playwright npm ausente, ensaios nativos não executados. npm ci, auditoria e testes PWA reais não reexecutados. TalkBack/NVDA e desempenho físico pendentes.

## Limitações
As seis pendências herdadas continuam. O fluxo de correção/anulação auditável, paginação integral, validação cruzada de idade, campos específicos da balança e protocolos operacionais permanecem em aberto. Consulte a matriz e o contrato de avaliação. Nenhum dado pessoal real, nenhuma publicação. NO-GO integral para uso real e F08.

## Desempenho sintético
| Avaliações | Validar (ms) | Cifrar (ms) | Abrir (ms) |
|---:|---:|---:|---:|
| 100 | 4.31 | 5.69 | 6.21 |
| 1000 | 41.76 | 33.63 | 53.21 |
| 10000 | 261.2 | 321.58 | 432.9 |

Node, em memória, sem IndexedDB nem derivação de senha por operação.
