// @ts-check
'use strict';
const {texto,exigir,objetoDados,dataCivil}=require('../nucleo/contratos.cjs');
/** Registra identificação e edição do instrumento; cadastro não comprova validade.
 * @param {unknown} dados */
function equipamento(dados){
  exigir(objetoDados(dados),'REGISTRO','Dados inválidos.');
  exigir(typeof dados.tipo==='string'&&['cronometro','dinamometro','suspensao','outro'].includes(dados.tipo),'EQUIPAMENTO','Tipo inválido.');
  const calibracao=dados.calibracao?dataCivil(dados.calibracao):null,validade=dados.validadeCalibracao?dataCivil(dados.validadeCalibracao):null,certificado=texto(dados.certificado??'',120);
  exigir(!calibracao||!validade||calibracao<=validade,'EQUIPAMENTO','A validade não pode ser anterior à calibração informada.');
  return {tipo:dados.tipo,nome:texto(dados.nome,120,true),modelo:texto(dados.modelo??'',120),edicao:texto(dados.edicao??'',80,true),observacoes:texto(dados.observacoes??'',600),...(calibracao?{calibracao}:{}),...(validade?{validadeCalibracao:validade}:{}),...(certificado?{certificado}:{})};
}
/** Estado informativo de datas declaradas; não comprova calibração nem validade científica.
 * @param {{calibracao?:string,validadeCalibracao?:string}} dados @param {string} hoje */
function estadoCalibracao(dados,hoje){dataCivil(hoje);if(dados.calibracao&&dados.calibracao>hoje)return 'Data futura — conferir';if(!dados.validadeCalibracao)return 'Validade não informada';return dados.validadeCalibracao<hoje?'Validade informada vencida':'Validade informada até '+dados.validadeCalibracao;}
module.exports={equipamento,estadoCalibracao};
