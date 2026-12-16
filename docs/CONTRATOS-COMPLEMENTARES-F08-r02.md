# EvoluForce F08-r02 — Complementos de avaliação física (0.8.1)

## Origem e limites

Referências funcionais: Citius Avaliação e Guia para Medições, página 1 de cada documento. Os arquivos pessoais não foram incluídos no código, nem seus dados foram utilizados em ensaios. Os PDFs fornecem campos e layout, não a validação de equações. A avaliação postural fica na F16; gráficos comparativos na F17; relatórios na F18. Agrupamento explícito de sessões por UUID fica em especificação futura, sem agrupar registros por nome ou data.

## Contrato aditivo

Mantém o formato de cofre 3 e os sete campos obrigatórios do contrato físico anterior. Novos campos são opcionais, não sintetizados em registros antigos. Leitores anteriores não suportam estes campos e devem recusar novos registros; não faça downgrade. UUID, revisões, equipamentos e vínculos existentes permanecem. Novas equações têm identificadores próprios e não substituem JP3. A escala visceral é um campo textual opcional de nível de registro, obrigatório quando `medidas.indiceVisceral` estiver presente. O mesmo identificador de equipamento/modelo (ou referência imutável `eq:`) serve como proveniência dos indicadores.

| Campo | Unidade | Validação de engenharia (não clínica) |
|---|---|---|
| muscularPct | % | 0 a 100; não converte em massa livre |
| idadeMetabolica | anos | 0 a 150; valor do fabricante |
| tmbInformada | kcal/dia | 1 a 10.000; confirmar unidade |
| indiceVisceral | índice do fabricante | 0 a 1.000; escala textual declarada obrigatória, sem interpretação automática |
| biceps / panturrilha | mm | 0,1 a 100; não fazem parte do JP7 |
| ombros | cm | 1 a 300; mesmo contrato de perímetros |

Limites são guardas técnicas provisórias, não intervalos de saúde. O manual e o modelo da balança devem confirmar as unidades e a escala real antes de uso profissional. Nenhuma classificação proprietária ou validação automática do intervalo declarado foi presumida.

## Conjuntos fixos de indicadores

- `soma7`: conjunto anterior inalterado — peitoral, axilar média, tríceps, subescapular, abdominal, suprailíaca, coxa.
- `soma9`: sete pontos anteriores mais bíceps e panturrilha. Não substitui `soma7`.
- `soma15Perimetros`: cintura, quadril, tórax, abdômen, braço relaxado D/E, braço flexionado D/E, antebraço D/E, coxa D/E, panturrilha D/E, ombros. Valores em cm. Conjunto próprio do EvoluForce, não um indicador clínico validado. Não comparar conjuntos distintos. Pontos anatômicos e técnica de coleta ainda precisam de homologação prática.
- `distribuicao9` v1: MMSS = bíceps + tríceps; MMII = coxa + panturrilha; tronco = peitoral + axilar + subescapular + abdominal + suprailíaca. Cada numerador dividido pela soma dos nove pontos, vezes 100. São proporções do somatório das espessuras em locais selecionados, não percentuais de gordura regional. Não estimam composição de segmentos corporais. Qualquer ponto ausente implica resultado nulo. Percentuais arredondados na interface podem não somar exatamente 100.

## Jackson–Pollock de sete pontos

`jp7-m-v1`, homens de 18–61 anos: D = 1.112 − 0.00043499*S + 0.00000055*S² − 0.00028826*idade.

`jp7-f-v1`, mulheres de 18–55 anos: D = 1.097 − 0.00046971*S + 0.00000056*S² − 0.00012828*idade.

S = soma dos sete pontos em mm. Siri: gordura estimada (%) = 495/D − 450. Ausência de ponto, idade fora da amostra, entrada inválida, trecho não monotônico ou resultado fora de 0–100 bloqueiam cálculo. O profissional seleciona explicitamente a referência; idade civil é calculada pelo nascimento quando disponível. Equações de populações adultas, com cautela adicional para mulheres acima de 40 anos. Idade válida não garante representatividade individual. Os coeficientes masculinos foram confrontados com a tabela 4 original; os femininos foram verificados em publicação científica que reproduz a equação e no resumo do estudo original para população/faixa etária. Não foi feita validação clínica independente da ferramenta.

Referências:
- Jackson AS, Pollock ML. Generalized equations for predicting body density of men. Br J Nutr. 1978;40:497–504. https://pubmed.ncbi.nlm.nih.gov/718832/ — DOI 10.1079/BJN19780152.
- Jackson AS, Pollock ML, Ward A. Generalized equations for predicting body density of women. 1980;12:175–181. https://pubmed.ncbi.nlm.nih.gov/7402053/.
- Jagim et al. Validation of skinfold equations and alternative methods for the determination of fat-free mass in young athletes. 2023. Tabela 1, DOI 10.3389/fspor.2023.1240252 — https://pmc.ncbi.nlm.nih.gov/articles/PMC10453806/.

## Testes e segurança

20 casos CIT01–CIT20, dois ensaios Node adicionais (incluindo integração Web Crypto/backup), 68 verificações novas de interface. Equipamentos continuam sujeitos às regras de tipo e capacidade. Avaliações de força por suspensão continuam bloqueadas. A homologação do IndexedDB nativo, backup pela interface em origem segura, instalação PWA e manual do fabricante permanece pendente. Uso exclusivamente sintético.
