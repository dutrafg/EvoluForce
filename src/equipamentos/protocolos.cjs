// @ts-check
'use strict';
// Catálogo fechado: mudanças científicas exigem nova edição, nunca alteração retroativa.
const {PROTOCOLOS:FUNCIONAIS}=require('../funcional/contrato.cjs');
const {fase}=require('../nucleo/versao.cjs');
const PROTOCOLOS=Object.freeze([
  {id:'manual-v1',nome:'Registro manual físico',versao:1,estado:'registro',tipos:'Bioimpedância / antropometria',unidades:'kg, cm, mm, %',descricao:'Registre os valores originais e o modelo. Para BIA, siga as instruções do fabricante, inclusive condições de preparação e contraindicações. Não há equivalência automática entre aparelhos.'},
  {id:'jp3-m-v1',nome:'Jackson–Pollock 3 dobras — masculino',versao:1,estado:'estimativa',tipos:'Adipômetro',unidades:'mm',descricao:'Peitoral, abdominal e coxa; 18–61 anos. Equação de densidade seguida de Siri. Respeitar técnica do protocolo original; não extrapolar.'},
  {id:'jp3-f-v1',nome:'Jackson–Pollock 3 dobras — feminino',versao:1,estado:'estimativa',tipos:'Adipômetro',unidades:'mm',descricao:'Tríceps, suprailíaca e coxa; 18–55 anos. Equação de densidade seguida de Siri. Respeitar técnica do protocolo original; não extrapolar.'},
  {id:'jp7-m-v1',nome:'Jackson–Pollock 7 dobras — masculino',versao:1,estado:'estimativa',tipos:'Adipômetro',unidades:'mm',descricao:'Sete pontos padronizados, 18–61 anos. Jackson e Pollock (1978), equação 1; Siri. Não inclui bíceps ou panturrilha.'},
  {id:'jp7-f-v1',nome:'Jackson–Pollock 7 dobras — feminino',versao:1,estado:'estimativa',tipos:'Adipômetro',unidades:'mm',descricao:'Sete pontos padronizados, 18–55 anos. Jackson, Pollock e Ward (1980); Siri. Cautela adicional acima de 40 anos. Não inclui bíceps ou panturrilha.'},
  {id:'forca-suspensao-v1',nome:'Força isométrica — suspensão',versao:1,estado:'bloqueado',tipos:'Balança de suspensão',unidades:'N ou kgf confirmados',descricao:'Aguardando validação física do equipamento, capacidade, retenção do pico, adequação do fabricante, ancoragem e protocolo. Não executar teste humano nesta fase.'},
  {id:'isometria-sintetica-v1',nome:'Força isométrica — ensaio sintético',versao:1,estado:'registro',tipos:'Balança de suspensão / aparelho fictício',unidades:'N, kgf',descricao:'Registra tentativas simuladas e calcula resultados por movimento e lado. A coleta física permanece bloqueada.'},
  ...(String(fase)==='F09' ? [] : [{id:'preensao-sintetica-v1',nome:'Preensão palmar — ensaio sintético',versao:1,estado:'registro',tipos:'Dinamômetro de preensão',unidades:'N, kgf',descricao:'Registra tentativas por mão e compara apenas configurações compatíveis. Sem classificação normativa.'}]),
  {id:'preensao-v1',nome:'Preensão palmar — protocolo físico',versao:1,estado:'bloqueado',tipos:'Dinamômetro de preensão',unidades:'N ou kgf confirmados',descricao:'F10: registrar modelo, ajuste da empunhadura, posição corporal, lado, tentativas, descanso e método de agregação. O uso físico depende de homologação do aparelho e do procedimento.'},
  ...Object.entries(FUNCIONAIS).filter(([,p])=>p.fase<=Number(fase.slice(1))).map(([id,p])=>({
    id,nome:p.nome,versao:1,estado:'registro sintético',tipos:'Conforme protocolo',unidades:p.unidade,
    descricao:'Referência de ensaio. A coleta com pessoas depende de validação do procedimento e do equipamento.',
  })),
  {id:'tempo-v1',nome:'Medições cronometradas — planejamento',versao:1,estado:'planejado',tipos:'Cronômetro',unidades:'s',descricao:'F14–F15: definir início, fim, interrupções, condições e resolução segundo cada teste. Não estimar curvas temporais a partir de uma única leitura.'},
].map(p=>Object.freeze(p)));
module.exports={PROTOCOLOS};
