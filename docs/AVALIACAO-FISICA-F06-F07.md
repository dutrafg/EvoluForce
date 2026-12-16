# F06–F07 — avaliação física (0.7.1)

## Contrato e uso
A distribuição de inspeção reúne as duas fases na revisão F07-r02. Abra Avaliados e inicie uma sessão fictícia; em Avaliação física, selecione nome e UUID, método, data civil e identificação do equipamento. O histórico integral é paginado em 50 eventos por página, por ID. Um arquivado mantém histórico consultável, mas não recebe novos registros. Exclusão do avaliado com histórico é recusada. A correção e a anulação são eventos vinculados ao original, com motivo obrigatório e UUID próprio. Consulte ADR-005. Nenhum dado real autorizado.

### F06 — Bioimpedância
Peso obrigatório (kg); estatura (cm), percentual de gordura, massa muscular declarada (kg), água corporal (%) opcionais. Não converte massa muscular em massa livre de gordura. Não presume equivalência entre equipamentos. IMC = kg/(m²); massa gorda = peso × percentual/100; massa livre = peso − massa gorda. Ausências não geram zero. A BIA é entrada manual de resultados do aparelho, não estima impedância elétrica. Campos de outros fabricantes, como gordura visceral, metabolismo basal e massa óssea, não foram incluídos sem contrato de unidade e aparelho.

### F07 — Antropometria e adipometria
Peso e estatura opcionais; 14 circunferências em cm, sete pontos de dobra em mm. RCQ = cintura/quadril. A soma de sete só é calculada com todos os pontos. Jackson–Pollock de três dobras opcional, idade na data da avaliação calculada a partir do nascimento quando disponível, ou declarada manualmente na ausência deste e seleção explícita da população de referência; não inferida do nome. Referência masculina (18–61 anos): peitoral, abdominal, coxa; densidade = 1.10938 − 0.0008267 S + 0.0000016 S² − 0.0002574 idade. Referência feminina (18–55 anos): tríceps, suprailíaca, coxa; densidade = 1.0994921 − 0.0009929 S + 0.0000023 S² − 0.0001392 idade. Siri: %G = 495/densidade − 450. Fora da faixa, sem pontos ou além do vértice da regressão, resultado recusado. Limites numéricos são proteção de entrada, não faixas clínicas de normalidade. Os valores são estimativas populacionais; não foram validados em campo. A idade divergente de nascimento conhecido é bloqueada na gravação; legados divergentes são preservados e sinalizados, sem resultados vigentes até correção. O registro recebe a medida final, não armazena as tentativas da dobra; padronização detalhada de protocolos está na F08.

Referências:
- Jackson AS, Pollock ML. Generalized equations for predicting body density of men (1978). https://pubmed.ncbi.nlm.nih.gov/718832/
- Jackson AS, Pollock ML, Ward A. Generalized equations for predicting body density of women (1980). https://pubmed.ncbi.nlm.nih.gov/7402053/
- Coeficientes e pontos de três dobras, referência técnica secundária: https://www.lifelongathletics.com/exam-prep/trainer-toolkit-3

## Persistência
O estado de cadastro passa do formato interno 1 para 2; a leitura do formato 1 preserva perfis e reservas, e começa com avaliações vazias. Mantido envelope AES-GCM, mesma chave/identidade de banco e CAS; a versão antiga não deve ser usada para abrir estado novo. Exportar cópia cifrada antes de atualizar. Backup inclui histórico; conflito de UUID ou de conteúdo é rejeitado. Não há mescla por nome. Avaliações têm UUID próprio; o gerador reserva IDs de alunos e avaliações, e inclusão de aluno com colisão de ID de avaliação falha sem gravar. Não apaga avaliações nesta revisão; anulações são terminais e preservam o original. Os resultados derivados são calculados com valores do próprio registro; método e protocolo não se misturam.

## Homologação
Consulte as evidências F07. Os testes Node usam Web Crypto real e CAS simulado; o Chromium executa a interface em origem opaca com UUID injetado somente nos testes. A suíte nativa foi ampliada e não executada pela falta do Playwright npm e bloqueio anterior de navegação. O HTML não substitui instalação PWA. Sem uso real e sem publicação.
