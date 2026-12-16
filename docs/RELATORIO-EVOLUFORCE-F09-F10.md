# EvoluForce F09 e F10 · Avaliação muscular

Base de desenvolvimento: F08-r03 (0.8.2). A F09-r01 (0.9.0) entrega o fluxo de força isométrica e a F10-r01 (0.10.0) acrescenta preensão palmar. As duas são versões privadas de inspeção com dados fictícios.

## Equipamentos na avaliação

Abra **Avaliados → Ver perfil → Nova avaliação física**. Pela tela de Avaliação física também há um botão **Abrir Nova Avaliação Unificada** após selecionar um avaliado. Em Perimetria, Adipometria, Bioimpedância, Força isométrica ou Preensão palmar, use o seletor do catálogo ou expanda **Cadastrar**. Preencha o nome, ajuste a unidade exibida e salve. É possível acrescentar marca e modelo agora e completar a documentação em Laboratório.

O cadastro rápido seleciona automaticamente a edição que acabou de ser confirmada no IndexedDB. Equipamentos ativos com documentação incompleta aparecem com essa indicação e podem ser vinculados ao ensaio. A sessão armazena o UUID da edição. As avaliações físicas vinculadas à sessão também registram a descrição usada no histórico. Edições substituídas continuam identificáveis quando uma sessão anterior já as referenciava.

| Etapa | Equipamento |
|---|---|
| Perimetria | Fita métrica |
| Adipometria | Adipômetro |
| Bioimpedância | Balança de bioimpedância |
| Força isométrica | Balança de suspensão, apenas para identificar a origem de um ensaio fictício |
| Preensão palmar | Dinamômetro de preensão, apenas para identificar a origem de um ensaio fictício |

## F09 · Força isométrica

A sessão aceita vários testes por movimento e lado. O formulário guarda posição, grupo muscular, equipamento, protocolo sintético, unidade, observações e tentativas com descanso, desconforto e interrupções. Tentativas interrompidas ficam no histórico e são excluídas dos resultados numéricos. A revisão e a ficha exibem força máxima, média, mínima, amplitude quando houver mais de uma tentativa válida e força relativa ao peso da sessão, quando disponível.

A conversão de força utiliza 1 kgf = 9,80665 N. Uma leitura em kg não é interpretada como força. A modalidade física permanece bloqueada. Faltam a comprovação da finalidade, capacidade, resolução, calibração, retenção de pico e validação dos acessórios e da ancoragem do equipamento real.

- [NIST SP 811 · Fatores de conversão](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9)
- [Schindler et al. · Confiabilidade de dinamometria isométrica com sistema específico de fixação](https://pubmed.ncbi.nlm.nih.gov/39088745/)

## F10 · Preensão palmar

O formulário registra mão dominante, lado medido, ajuste do dinamômetro, posição, tentativas, descanso e observações. A diferença bilateral aparece quando há um par inequívoco de medições da sessão com a mesma configuração registrada e resultados válidos. A comparação usa as forças máximas em newtons. A classificação por normas permanece indisponível até a seleção de referências aplicáveis à população, idade, equipamento e procedimento.

- [Roberts et al. · Revisão sobre a padronização da dinamometria de preensão](https://pubmed.ncbi.nlm.nih.gov/21624928/)
- [Dodds et al. · Dados normativos de doze estudos britânicos](https://pubmed.ncbi.nlm.nih.gov/25474696/)

## Persistência e compatibilidade

Os testes musculares são dados aditivos da sessão e salvam no mesmo cofre cifrado. Sessão, teste, tentativa e edição de equipamento têm identidades próprias. A validação rejeita vínculos cruzados, tipos incompatíveis, resultados inválidos e tentativas duplicadas. O backup portátil inclui os novos registros. Faça a inspeção com o build correspondente ao pacote. A F08-r03 não foi preparada para reabrir sessões com o contrato muscular novo. Em HTML autônomo o modo temporário mantém os dados em memória. A persistência foi exercitada em origem de teste com IndexedDB.

## Pendências

A instalação nativa não pôde ser executada no Chromium headless. A homologação em dispositivo, a coleta física, as normas de interpretação da preensão e a validação dos instrumentos do usuário seguem pendentes. A F11 completa não faz parte desta entrega. O comparativo bilateral da F10 está restrito à preensão na mesma sessão. A revisão e a anulação da sessão inteira continuam como pendência da base. Nenhuma revisão foi publicada em produção.

## Evidências executadas

| Controle | F09-r01 | F10-r01 |
|---|---:|---:|
| Diagnóstico interno | 366 PASS | 368 PASS |
| Suíte Node e Chromium | 72 PASS, 0 FAIL | 74 PASS, 0 FAIL |
| Regressão de interface herdada | — | 447 PASS |
| Cobertura total de linhas | 82,78% | 83,03% |
| Cobertura total de ramificações | 83,58% | 83,96% |
| Cobertura de linhas de armazenamento | 99,29% | 99,29% |
| Instalação pelo sistema operacional | BLOCKED | BLOCKED |

Passaram ESLint, TypeScript Strict, build reproduzível, atualização do Service Worker e reabertura offline nas duas revisões. A auditoria npm retornou zero vulnerabilidades na execução. Os testes do navegador cadastram a fita e o equipamento muscular dentro da avaliação, concluem a coleta e reabrem o histórico. Na F10, o roteiro também confirma uma diferença sintética de 20 N entre as mãos. A regressão do catálogo precisou atualizar a contagem esperada para incluir os protocolos sintéticos e continuou verificando o bloqueio físico da suspensão.
