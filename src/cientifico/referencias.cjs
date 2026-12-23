// @ts-check
'use strict';
/** Referências bibliográficas, sem redistribuir tabelas adicionais nem anunciar validação clínica. */
const REFERENCIAS=Object.freeze([
 {id:'sft',nome:'Senior Fitness Test',fonte:'Jones e Rikli (2002), The Journal on Active Aging, tabelas 1 e 2; https://professor.ufop.br/sites/default/files/lenice/files/senior_fitness_test_rikli02.pdf; histórico UDESC preservado',estado:'Faixas de referência publicadas; homologação do protocolo local e direitos da tabela histórica pendentes',protocolos:['sft-cadeira-30s-v1','sft-flexao-30s-v1','sft-alcance-sentado-v1','sft-costas-v1','sft-244-v1','sft-6min-v1']},
 {id:'cooper',nome:'Cooper 12 minutos',fonte:'Cooper (1982), tabela 1.1 reproduzida CEV/UECE Comunicado 14/2023; https://www.cev.uece.br/wp-content/uploads/2023/02/comunicado142023cev.pdf; equação: PMC9515446',estado:'Classificação referencial por idade/sexo; equação indireta, adequação populacional pendente',protocolos:['cooper-12min-v1']},
 {id:'preensao',nome:'Preensão EH101',fonte:'Identificação do instrumento fornecida pelo usuário; manual, verificação metrológica e protocolo independente pendentes',estado:'Somente leitura de visor; sem classificação',protocolos:['preensao-eh101-visor-v1']},
 {id:'suspensao',nome:'Força inferior por balança de suspensão',fonte:'Instrumento declarado 200 kg; validação física e metodologia pendentes',estado:'Leitura experimental do visor; sem classificação normativa',protocolos:[]}
].map(r=>Object.freeze({...r,protocolos:Object.freeze(r.protocolos)})));
module.exports={REFERENCIAS};
