// @ts-check
'use strict';
/** Referências bibliográficas, sem redistribuir tabelas adicionais nem anunciar validação clínica. */
const REFERENCIAS=Object.freeze([
 {id:'sft',nome:'Senior Fitness Test',fonte:'UDESC/CEFID; Rikli e Jones, 2013, DOI 10.1093/geront/gns071; manual 2ª ed. ISBN 9781450411189',estado:'Validação e direitos de distribuição pendentes',protocolos:['sft-cadeira-30s-v1','sft-flexao-30s-v1','sft-alcance-sentado-v1','sft-costas-v1','sft-244-v1','sft-6min-v1']},
 {id:'cooper',nome:'Cooper 12 minutos',fonte:'Augmented Cooper test: Biomechanical contributions to endurance performance, 2022, PMC9515446, eq. 2',estado:'Equação conferida; estimativa indireta, adequação populacional pendente',protocolos:['cooper-12min-v1']},
 {id:'preensao',nome:'Preensão EH101',fonte:'Identificação do instrumento fornecida pelo usuário; manual, verificação metrológica e protocolo independente pendentes',estado:'Somente leitura de visor; sem classificação',protocolos:['preensao-eh101-visor-v1']},
 {id:'suspensao',nome:'Força inferior por balança de suspensão',fonte:'Instrumento declarado 200 kg; validação física e metodologia pendentes',estado:'Leitura experimental do visor; sem classificação normativa',protocolos:[]}
].map(r=>Object.freeze({...r,protocolos:Object.freeze(r.protocolos)})));
module.exports={REFERENCIAS};
