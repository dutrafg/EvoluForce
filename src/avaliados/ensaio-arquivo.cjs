// @ts-check
'use strict';
const {criarCadastro}=require('./cadastro.cjs');
const {salvarArquivo,abrirArquivo}=require('./arquivo-trabalho.cjs');
/** Exercita o arquivo portátil em memória com identidades fictícias. Não abre arquivos reais nem grava na origem.
 * @param {Crypto} crypto
 */
async function ensaiarArquivoTrabalho(crypto){
  const hoje=()=> '2026-12-15',senha=crypto.randomUUID();
  const c=criarCadastro(crypto,hoje),a=c.incluir({nome:'Ensaio de arquivo fictício',nascimento:'',sexoSft:'',objetivo:'',atividade:'',dor:'',restricoes:'',medicamentos:'',observacoes:''});
  const s=c.salvarSessao(a.id,a.revisao,hoje(),{fluxo:'funcional-v3',etapas:'000000000000',relatoProfissional:'Relato de ensaio'},'concluida');
  const txt=await salvarArquivo(crypto,hoje,c.snapshot(),senha);
  if(txt.includes(a.perfil.nome)||txt.includes('Relato de ensaio'))return false;
  const base=criarCadastro(crypto,hoje,await abrirArquivo(crypto,hoje,txt,senha));
  if(JSON.stringify(base.snapshot())!==JSON.stringify(c.snapshot()))return false;
  const r=base.salvarSessao(a.id,a.revisao,hoje(),{...s.campos,relatoProfissional:'Relato revisado de ensaio'},'concluida',null,[],[],{anteriorId:s.id,motivo:'Revisão sintética'});
  const final=criarCadastro(crypto,hoje,await abrirArquivo(crypto,hoje,await salvarArquivo(crypto,hoje,base.snapshot(),senha),senha));
  if(final.listarSessoes(a.id).length!==2||final.listarSessoes(a.id).find(x=>x.id===r.id)?.auditoria?.anteriorId!==s.id)return false;
  try{await abrirArquivo(crypto,hoje,txt,crypto.randomUUID());return false;}catch{return true;}
}
module.exports={ensaiarArquivoTrabalho};
