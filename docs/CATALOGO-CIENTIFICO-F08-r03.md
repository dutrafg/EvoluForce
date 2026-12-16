# Referências científicas e limites · F08-r03

A revisão reutiliza o motor físico de F08-r02. Os testes de regressão conferem as saídas já implementadas e a separação entre métodos. A conferência das populações de origem e o teste da implementação computacional têm escopos distintos.

| Contrato | Entrada e interpretação | Fonte |
|---|---|---|
| Jackson–Pollock masculino | Dobras em mm e idade civil. População de 18 a 61 anos no estudo original. | [Jackson e Pollock, 1978](https://pubmed.ncbi.nlm.nih.gov/718832/) |
| Jackson–Pollock feminino | Dobras em mm e idade civil. Amostra de 18 a 55 anos, com cautela adicional acima de 40 anos. | [Jackson, Pollock e Ward, 1980](https://pubmed.ncbi.nlm.nih.gov/7402053/) |
| Conversão de Siri | Densidade estimada em g/cm³ convertida em percentual de gordura. | [Siri, 1961](https://pubmed.ncbi.nlm.nih.gov/8286893/) |
| Bioimpedância | Entrada manual com proveniência do equipamento. Massa gorda e massa livre dependem de peso e percentual de gordura; massa muscular informada fica separada. Unidades e escalas proprietárias exigem manual do modelo. | Contratos físicos e complementares F08-r02 |
| Perimetria e conjuntos de dobras | Somatórios dependem do conjunto completo. Proporções regionais descrevem espessuras somadas. As diferenças bilaterais são expressas em cm. | Contratos físicos e complementares F08-r02 |
| Conversão de força para a futura F09 | 1 kgf = 9,80665 N. A conversão exige que o equipamento declare a leitura como força. A unidade kg é massa. | [NIST SP 811, apêndice B.9](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9) |
| Fixação em ensaio isométrico futuro | Estudo de confiabilidade em dinamômetro e sistema de fixação específicos. Resultados não se transferem a balanças de suspensão sem qualificação. | [Estudo de fixação de dinamômetro portátil](https://pmc.ncbi.nlm.nih.gov/articles/PMC11369342/) |

Força física por suspensão permanece bloqueada. A documentação para avaliação inclui fabricante, modelo, finalidade prevista, capacidade, resolução, calibração, registro de pico e certificação ou validação dos acessórios e da ancoragem. Nenhum procedimento físico foi homologado nesta entrega.
