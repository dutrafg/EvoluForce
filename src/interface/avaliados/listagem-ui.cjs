// @ts-check
'use strict';
const {exigirElemento}=require('../dom.cjs');
const {confirmarAcao}=require('../dialogos.cjs');
const {filtrarTurma,contarNomes,paginar,iniciais,ordenar}=require('./lista.cjs');
const {formatarData}=require('../../datas.cjs');
/** @typedef {import('../../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** @typedef {ReturnType<import('../../avaliados/cadastro.cjs').criarCadastro>} Cadastro */
/** @typedef {Awaited<ReturnType<import('../../avaliados/servico.cjs').abrirServico>>|Awaited<ReturnType<import('../../avaliados/ensaio/servico-incremental.cjs').abrirServicoIncremental>>} Servico */
/** Renderiza lista e ações usando exclusivamente a sessão do coordenador.
 * @param {Document} doc @param {{base:()=>Cadastro|Servico|null,geracao:()=>number,
 * mostrarCapacidade:()=>void,limparCsv:()=>void,mudou:()=>void,
 * operar:(fn:()=>Promise<void>)=>Promise<void>,alterar:(fn:(c:Cadastro)=>unknown)=>Promise<unknown>,
 * abrir:(r:Avaliado|null)=>void,fechar:()=>void,fecharPerfil:()=>void,abrirPerfilPorId:(id:string)=>void,
 * focar:(e:HTMLElement)=>void,botao:(s:string,fn:()=>void)=>HTMLButtonElement}} contexto
 */
function criarListagem(doc,contexto){
  const {base,geracao,mostrarCapacidade,limparCsv,mudou,operar,alterar,abrir,fechar,fecharPerfil,abrirPerfilPorId,focar,botao}=contexto;
  const el=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLElement);
  const bot=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLButtonElement);
  const inp=(/** @type {string} */ id)=>exigirElemento(doc,'av-'+id,HTMLInputElement);
  const novo=bot('novo'),busca=inp('busca'),lista=el('lista'),status=el('status'),resumo=el('resumo');
  const filtro=exigirElemento(doc,'av-filtro',HTMLSelectElement),turmaFiltro=exigirElemento(doc,'av-turma-filtro',HTMLSelectElement);
  const ordem=exigirElemento(doc,'av-ordem',HTMLSelectElement);
  let pagina=0,paginas=1;const porPagina=50;
  /** Atualiza a listagem a partir do serviço confirmado. */
  function renderizar() {
    mostrarCapacidade();
    const c = base(); if (!c) return;
    const r=c.resumo(); resumo.textContent=`${r.ativos} ativos · ${r.arquivados} arquivados`;
    limparCsv();lista.replaceChildren();const todas=c.listar('',filtro.value==='arquivados'), escolhida=turmaFiltro.value;turmaFiltro.replaceChildren(new Option('Todas',''),...Array.from(new Set(todas.map(r=>r.perfil.turma||'').filter(Boolean))).sort((a,b)=>a.localeCompare(b,'pt-BR')).map(t=>new Option(t,t)));turmaFiltro.value=Array.from(turmaFiltro.options).some(o=>o.value===escolhida)?escolhida:'';const registros=ordenar(filtrarTurma(c.listar(busca.value,filtro.value==='arquivados'),turmaFiltro.value),ordem.value);
    if (!registros.length) { const p=doc.createElement('p'); p.className='muted'; p.textContent='Nenhum avaliado encontrado.'; lista.append(p); }
    const intervalo=paginar(registros.length,pagina,porPagina);
    pagina=intervalo.indice;const totalPaginas=intervalo.paginas;paginas=totalPaginas;
    el('paginacao').hidden=totalPaginas===1; el('pagina').textContent=`Página ${pagina+1} de ${totalPaginas}`;
    bot('prev').disabled=pagina===0; bot('next').disabled=pagina+1>=totalPaginas;
    const contagem=contarNomes([...c.listar('',false),...c.listar('',true)]);
    for (const registro of registros.slice(intervalo.inicio,intervalo.fim)) {
      const item=doc.createElement('article'); item.className='av-item';
      const h=doc.createElement('h3'); h.textContent=registro.perfil.nome;
      const meta=doc.createElement('p'); meta.className='muted av-id'; meta.textContent=(registro.arquivado?'Arquivado':'Ativo')+((contagem.get(registro.perfil.nome)||0)>1?' · Ficha '+registro.id.slice(-6).toUpperCase():'');
      const detalhe=doc.createElement('p'); detalhe.className='muted'; detalhe.textContent=`Nascimento: ${formatarData(registro.perfil.nascimento)||'Não informado'}`+(registro.perfil.turma?' · '+registro.perfil.turma:'');
      const identidade=doc.createElement('div');identidade.className='lista-identidade';
      const avatar=doc.createElement('span');avatar.className='perfil-avatar';avatar.setAttribute('aria-hidden','true');avatar.textContent=iniciais(registro.perfil.nome);
      const texto=doc.createElement('div');texto.className='lista-texto';texto.append(h,meta,detalhe);identidade.append(avatar,texto);
      const acoes=doc.createElement('div'); acoes.className='actions lista-acoes';
      const perfil=botao('Ver perfil',()=>abrirPerfilPorId(registro.id));perfil.setAttribute('aria-label','Ver perfil · '+registro.perfil.nome+' · '+registro.id.slice(-6));acoes.append(perfil);
      const menu=doc.createElement('details'),titulo=doc.createElement('summary');titulo.textContent='Mais';menu.className='lista-mais';menu.append(titulo);acoes.append(menu);
      const mudar=()=>{ void operar(async()=>{ await alterar(c=>c.arquivar(registro.id,registro.revisao,!registro.arquivado)); fechar(); fecharPerfil(); renderizar(); focar(novo); status.textContent=registro.arquivado?'Cadastro reativado.':'Cadastro arquivado.'; }); };
      if (!registro.arquivado) menu.append(botao('Editar',()=>abrir(registro)),botao('Arquivar',mudar));
      else menu.append(botao('Reativar',mudar),botao('Excluir definitivamente',async()=>{
        const ciclo=geracao();
        if (!await confirmarAcao(doc,'Excluir definitivamente este cadastro? No armazenamento local, todas as cópias anteriores de recuperação também serão descartadas para não preservar seus dados. Arquivos externos não serão apagados. No modo arquivo, salve a nova versão e gerencie as cópias antigas separadamente.','Excluir cadastro')||ciclo!==geracao()) return;
        void operar(async()=>{ await alterar(c=>c.excluir(registro.id,registro.revisao)); fecharPerfil(); renderizar(); focar(novo); status.textContent='Cadastro excluído.'; });
      }));
      item.append(identidade,acoes); lista.append(item);
    }
    mudou();
  }
  /** Restaura a disponibilidade correta depois da fila de operações. */
  function sincronizarPaginacao(){bot('prev').disabled=pagina===0;bot('next').disabled=pagina+1>=paginas;}
  function reiniciar(){pagina=0;paginas=1;}
  function filtrar(){reiniciar();renderizar();}
  ordem.addEventListener('change',filtrar);turmaFiltro.addEventListener('change',filtrar);busca.addEventListener('input',filtrar);filtro.addEventListener('change',filtrar);
  bot('prev').addEventListener('click',()=>{if(pagina>0){pagina--;renderizar();}});
  bot('next').addEventListener('click',()=>{if(pagina+1<paginas){pagina++;renderizar();}});
  return {renderizar,reiniciar,sincronizarPaginacao};
}
module.exports={criarListagem};
