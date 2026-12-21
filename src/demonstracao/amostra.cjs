// @ts-check
'use strict';
const {cadastro}=require('../avaliados/cadastro.cjs');
const {sessao}=require('../sessoes/contrato.cjs');
const {equipamento}=require('../equipamentos/contrato.cjs');
const {PROTOCOLO,SUSPENSAO,testePreensao}=require('../muscular/preensao.cjs');
const {compromisso,meta,somarDias}=require('../planejamento/contrato.cjs');
const {hojeCivil}=require('../nucleo/data-coleta.cjs');
/** UUIDs reservados exclusivamente para a demonstração, consistentes em qualquer abertura. @param {number} n */
function id(n){return 'de760000-0000-4000-8000-'+String(n).padStart(12,'0');}
/** Identifica origem de exemplo sem depender de nome ou observações editáveis. @param {unknown} registros */
function contemDemonstracao(registros){return Array.isArray(registros)&&registros.some(r=>typeof r?.id==='string'&&/^de760000-0000-4000-8000-\d{12}$/.test(r.id));}
/** Cria exemplos sintéticos de todos os fluxos principais. Nenhum resultado é orientação clínica. @param {string} [data] */
function amostra(data=hojeCivil()){
  let contador=100;
  const ref=()=>id(contador++);
  const dinamometro=equipamento({tipo:'dinamometro',nome:'Camry EH101 — DEMO',modelo:'Camry EH101',edicao:'FICTÍCIO A',observacoes:'Instrumento fictício para inspeção, sem certificado.'});
  const balanca=equipamento({tipo:'suspensao',nome:'Balança — DEMO',modelo:'Modelo fictício 200 kg',edicao:'FICTÍCIO B',observacoes:'Somente rascunho experimental.'});
  /** @type {{id:string,tipo:string,rev:number,excluido:boolean,dados:any}[]} */
  const itens=[{id:id(10),tipo:'equipamento',rev:1,excluido:false,dados:dinamometro},{id:id(11),tipo:'equipamento',rev:1,excluido:false,dados:balanca}];
  const pessoas=[{nome:'Ana — Exemplo 01',nascimento:'1958-04-12',categoria:'feminina',base:13,forca:24},{nome:'Bruno — Exemplo 02',nascimento:'1986-09-23',categoria:'masculina',base:18,forca:39},{nome:'Clara — Exemplo 03',nascimento:'1965-11-08',categoria:'feminina',base:10,forca:19}];
  /** Adiciona um registro canônico da demonstração. @param {string} tipo @param {any} dados @param {string} [uuid] */
  function adicionar(tipo,dados,uuid=ref()){itens.push({id:uuid,tipo,rev:1,excluido:false,dados});}
  for(const [i,p] of pessoas.entries()){
    const avaliadoId=id(i+1);
    adicionar('avaliado',cadastro({...p,observacoes:'DADOS FICTÍCIOS — demonstração. Não representam pessoa real.'}),avaliadoId);
    for(let j=0;j<3;j++){
      const resultados={'sft-cadeira-30s-v1':p.base+j*2,'sft-flexao-30s-v1':p.base+2+j,'sft-alcance-sentado-v1':-4+i+j,'sft-costas-v1':-8+i+j,'sft-244-v1':8+i-j*.5,'sft-6min-v1':400+i*35+j*20};
      const muscular=['direito','esquerdo'].map((lado,k)=>testePreensao({id:ref(),tipo:'preensao',protocolo:PROTOCOLO,unidade:'kg',lado,dominancia:'direita',ajuste:'A',posicao:'Sentado — fictício',equipamentoId:id(10),equipamento:{...dinamometro,rev:1},tentativas:[{id:ref(),valor:p.forca+j-k,descanso:60,desconforto:'',interrompida:false},{id:ref(),valor:p.forca+j-k+.5,descanso:60,desconforto:'',interrompida:false}]}));
      adicionar('sessao',sessao({avaliadoId,data:somarDias(data,-(2-j)*30-1),modelo:'combinada',estado:'concluida',resultados,testeIds:Object.fromEntries(Object.keys(resultados).map(k=>[k,ref()])),muscular,observacoes:'Avaliação fictícia para testar evolução e PDF.',parecer:'Exemplo de texto; não é parecer profissional.'}));
    }
    adicionar('compromisso',compromisso({avaliadoId,data:somarDias(data,i+2),hora:'09:00',titulo:'Reavaliação fictícia',estado:'agendada'}));
    adicionar('meta',meta({avaliadoId,indicador:'sft-cadeira-30s-v1',alvo:p.base+6,sentido:'maior',ate:somarDias(data,30),arquivada:false}));
  }
  // A força inferior não pode ser concluída; o exemplo demonstra a preservação do rascunho.
  adicionar('sessao',sessao({avaliadoId:id(3),data,modelo:'muscular',estado:'rascunho',muscular:[testePreensao({id:ref(),tipo:'suspensao',protocolo:SUSPENSAO,unidade:'kg',lado:'direito',dominancia:'direita',perfil200:true,movimento:'Exemplo fictício',grupo:'Exemplo fictício',ajuste:'A',posicao:'Exemplo fictício',equipamentoId:id(11),equipamento:{...balanca,rev:1},tentativas:[{id:ref(),valor:25,descanso:60,desconforto:'',interrompida:false}]})],observacoes:'Rascunho experimental fictício, não concluível.'}));
  return itens;
}
/** Somente banco vazio de demonstração; não sobrescreve registros, inclusive reservas. @param {import('../armazenamento/repositorio.cjs').Repositorio} repo */
async function prepararAmostra(repo){if(repo.exportar().length)return false;try{await repo.restaurar(amostra());return true;}catch(e){if(e&&typeof e==='object'&&'codigo' in e&&e.codigo==='CONFLITO')throw Error('Outra aba abriu a demonstração. Recarregue para consultar os exemplos.',{cause:e});throw e;}}
module.exports={amostra,contemDemonstracao,prepararAmostra};
