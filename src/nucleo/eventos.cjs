// @ts-check
'use strict';
const CODIGOS=['GRAVACAO_FALHOU','ABERTURA_FALHOU','BACKUP_FALHOU','INTEGRIDADE_FALHOU','ERRO_INTERFACE'];
/** Registro circular fixo; não aceita mensagens, IDs, valores ou parâmetros do usuário. @param {unknown} entrada */
function validarEventos(entrada){
  if(!Array.isArray(entrada))return [];
  return entrada.filter(r=>r&&CODIGOS.includes(r.codigo)&&typeof r.data==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(r.data)&&Number.isFinite(Date.parse(r.data))).slice(-100).map(r=>({codigo:r.codigo,data:r.data}));
}
/** Retorna eventos estritamente permitidos. */
function chave(){return typeof document!=='undefined'&&document.documentElement.dataset.demonstracao==='sim'?'ef2-demo-eventos-tecnicos':typeof document!=='undefined'&&document.documentElement.dataset.distribuicao==='inspecao'?'ef2-inspecao-eventos-tecnicos':'ef2-eventos-tecnicos';}
function lerEventos(){try{return validarEventos(JSON.parse(localStorage.getItem(chave())||'[]'));}catch{return [];}}
/** Registra somente códigos conhecidos, sem interferir na gravação principal. @param {string} codigo */
function registrarEvento(codigo){if(!CODIGOS.includes(codigo))return;try{localStorage.setItem(chave(),JSON.stringify([...lerEventos(),{codigo,data:new Date().toISOString()}].slice(-100)));}catch{/* Diagnóstico não impede a operação principal. */}}
module.exports={validarEventos,lerEventos,registrarEvento};
