// @ts-check
'use strict';
const { clonar } = require('../nucleo/clonar.cjs');
const { confirmarAcao } = require('./dialogos.cjs');

const { exigirElemento } = require('./dom.cjs');
const {definirOpcoesAbertas}=require('./layout.cjs');
const { rotulo } = require('./fisica-ui.cjs');
const { hojeCivil } = require('../avaliados/contrato.cjs');
const { DOBRAS, CIRC, CAMPOS_BIA, idadeCivil, normalizar, calcular } = require('../fisica/contrato.cjs');
const { entradasFisicas, FLUXO_ATUAL } = require('../sessoes/contrato.cjs');
const {geradorTemporario}=require('../avaliados/acesso-local.cjs');
const {montarFuncional,mostrarFuncionais}=require('./funcional-ui.cjs');
const {vazio,copiarContexto}=require('../contexto.cjs');
const {montarContexto}=require('./contexto-ui.cjs');
const { montarMuscular, mostrarMuscular } = require('./muscular-ui.cjs');
const {mascara,preenchidas,compativel}=require('../sessoes/etapas.cjs');
const {pendenciasColeta}=require('../sessoes/pendencias.cjs');
const {referenciaAnterior,preset,revisarEtapas}=require('../sessoes/revisao.cjs');
const {ultimoModelo,etapasModelo}=require('../sessoes/modelo.cjs');

/** @typedef {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} Cadastro */
/** @typedef {import('../avaliados/cadastro.cjs').Avaliado} Avaliado */
/** @typedef {import('../sessoes/contrato.cjs').Sessao} Sessao */
/** @typedef {{aluno:Avaliado,data:string,campos:Record<string,string>,testes:import('../muscular/contrato.cjs').Teste[],funcionais:import('../funcional/contrato.cjs').Teste[],referencia:Sessao|null,contexto:import('../contexto.cjs').Contexto,auditoria?:import('../sessoes/contrato.cjs').AuditoriaSessao,modelo?:Sessao}} Coleta */

const ETAPAS = ['Dados', 'Observações do profissional', 'Perimetria (histórico)', 'Adipometria (histórico)', 'Bioimpedância (histórico)', 'Força Membros inferiores', 'Força Membros superiores', 'Simetria (histórico)', 'Senior Fitness Test', 'Teste de Cooper', 'Resistência muscular', 'Mapa corporal', 'Postura observacional', 'Questionários (histórico)', 'Revisão'];
// Os índices históricos são mantidos para leitura e revisão sem remapear medições.
const COLETA_ATUAL = [5,6,8,9,10,11,12];
const MASCARA_ATUAL='000110111110';
/** Conecta o assistente ao mesmo serviço cifrado dos cadastros e das avaliações.
 * @param {Document} doc @param {Cadastro} cadastro @param {(id:string)=>void} voltar
 */
function iniciarSessao(doc, cadastro, voltar) {
  const el = (/** @type {string} */ id) => exigirElemento(doc, 'ses-' + id, HTMLElement);
  const painel = el('painel'), conteudo = el('campos'), status = el('status');
  /** @type {Coleta|null} */ let coleta = null;
  let etapa = 0;
  let ocupado = false;
  let salvandoAutomatico = false;
  /** @type {(()=>void)|null} */ let pedidoManual = null;
  let versaoEdicao = 0, versaoSalva = 0;
  const pendente = () => versaoEdicao !== versaoSalva;
  function reiniciarVersoes(){versaoEdicao=0;versaoSalva=0;}
  /** Agenda somente edições ainda não confirmadas, sem depender de texto da interface. */
  function agendarGravacao(){
    window.clearTimeout(timer);
    if (!coleta || !cadastro.persistente() || coleta.auditoria || !pendente()) return;
    timer=window.setTimeout(()=>{if(!ocupado&&pendente()&&coleta)void gravar('rascunho',true);},900);
  }
  let timer = 0;
  /** @type {Array<()=>void>} */ const limpezas=[];
  function limparEtapa(){for(const limpar of limpezas.splice(0))limpar();}

  /** @param {HTMLElement} destino @param {string} texto @param {()=>void} acao @param {boolean} [ativo] */
  function botao(destino, texto, acao, ativo = true) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'secundario';
    b.textContent = texto;
    b.disabled = !ativo;
    b.addEventListener('click', acao);
    destino.append(b);
    return b;
  }

  /** Agenda a gravação cifrada e preserva a última edição durante uma gravação em curso. */
  function alterou() {
    versaoEdicao++;
    status.textContent = 'Alterações ainda não gravadas.';
    status.dataset.tipo='pendente';
    el('estado').dataset.gravacao='pendente';
    agendarGravacao();
  }

  /** @param {Coleta} c @param {string} chave @param {string} nome @param {string} [tipo] */
  function campo(c, chave, nome, tipo = 'text') {
    const label = doc.createElement('label');
    const input = doc.createElement('input');
    input.id = 'ses-campo-' + chave;
    input.type = tipo === 'decimal' ? 'text' : tipo;
    input.maxLength = tipo === 'decimal' ? 16 : 500;
    if (tipo === 'decimal') {input.inputMode = 'decimal';label.classList.add('campo-decimal');}
    if (tipo === 'date' && chave==='data') input.max = hojeCivil(new Date());
    if(tipo==='date'&&chave==='proximaReavaliacao')input.min=c.data;
    input.value = chave === 'data' ? c.data : c.campos[chave] || '';
    input.addEventListener('input', () => {
      if (chave === 'data') {
        c.data = input.value;
        el('idade').textContent = idade(c);
      } else c.campos[chave] = input.value;
      alterou();
    });
    label.append(nome, input);
    if(['peso','estatura'].includes(chave)){
      const nota=doc.createElement('small');nota.className='referencia-anterior';
      const atualizar=()=>{const anterior=referenciaAnterior(cadastro.sessoes(c.aluno.id),c.aluno.id,c.data,chave,c.auditoria?.anteriorId);
        nota.textContent=anterior?'Registro anterior: '+anterior.valor+' '+(chave==='peso'?'kg':'cm')+' · '+anterior.data+' (referência informativa, método não conferido).':'Sem registro anterior inequívoco.';};
      atualizar();const data=doc.getElementById('ses-campo-data');data?.addEventListener('input',atualizar);label.append(nota);
    }
    conteudo.append(label);
  }

  /** @param {Coleta} c */
  function idade(c) {
    const anos = idadeCivil(c.aluno.perfil.nascimento, c.data);
    return anos === null ? 'Idade indisponível para a data informada' : anos + ' anos na data da avaliação';
  }

  /** Determina as etapas visíveis, preservando valores de etapas desmarcadas no rascunho.
   * @param {Coleta} c
   */
  function etapasAtivas(c) {
    const m = mascara(c.campos.etapas);
    return [0,...COLETA_ATUAL.filter(i=>m[i-2]==='1'),1,14];
  }

  /** Configura todas as etapas; dados preenchidos não são ocultados. @param {Coleta} c */
  function configurarEtapas(c) {
    const grupo=doc.createElement('fieldset'),legenda=doc.createElement('legend');
    legenda.textContent='Etapas de coleta';grupo.append(legenda);
    const m=mascara(c.campos.etapas),usadas=preenchidas(c.campos,c.testes,c.funcionais,c.contexto);
    const aviso=doc.createElement('p');aviso.textContent='Etapas com medições ficam selecionadas até a remoção explícita dos dados.';
    grupo.append(aviso);
    /** @param {string} valor */
    function aplicar(valor){
      if(!compativel(valor,usadas)){status.textContent='A seleção ocultaria dados existentes. Remova os dados na etapa antes de desmarcar.';return false;}
      c.campos.etapas=valor;alterou();renderizar();return true;
    }
    if(!c.referencia&&!c.auditoria){
      const anterior=ultimoModelo(cadastro.sessoes(c.aluno.id),c.aluno.id);
      if(anterior){const nota=doc.createElement('p');nota.className='muted';nota.textContent=c.modelo?'Configuração anterior selecionada. Confira equipamento, lado e carga antes de medir. Nenhuma medida foi copiada.':'Reutilize a configuração anterior sem copiar resultados medidos.';grupo.append(nota);botao(grupo,'Usar configuração anterior',()=>{const nova=etapasModelo(anterior);if(!compativel(nova,usadas)){status.textContent='A configuração anterior ocultaria dados já preenchidos.';return;}c.modelo=anterior;aplicar(nova);});}
    }
    const legado=!c.campos.fluxo;
    const base=legado?m:'000000000000';
    const presets=doc.createElement('div');presets.className='preset-acoes';grupo.append(presets);
    botao(presets,'Avaliação completa',()=>{aplicar(preset(base,usadas,COLETA_ATUAL,true));});
    botao(presets,'Avaliação rápida · força',()=>{aplicar(preset(base,usadas,COLETA_ATUAL,false));});
    botao(grupo,'Somente observações',()=>{aplicar(Array.from({length:12},(_,i)=>COLETA_ATUAL.includes(i+2)?(usadas[i]?'1':'0'):base[i]).join(''));});
    for(const i of COLETA_ATUAL){
      const label=doc.createElement('label'),controle=doc.createElement('input');
      label.classList.add('campo-opcao');controle.type='checkbox';controle.checked=m[i-2]==='1';controle.disabled=usadas[i-2]&&controle.checked;
      label.append(controle,ETAPAS[i]);grupo.append(label);
      controle.addEventListener('change',()=>{aplicar(m.slice(0,i-2)+(controle.checked?'1':'0')+m.slice(i-1));});
    }
    if(legado&&usadas.some((u,i)=>u&&!COLETA_ATUAL.includes(i+2))){const nota=doc.createElement('p');nota.textContent='Os dados de etapas retiradas foram preservados nesta avaliação anterior. Consulte a revisão e o histórico.';grupo.append(nota);}
    conteudo.append(grupo);
  }

  /** @param {Coleta} c */
  function revisar(c) {
    const problemas=pendenciasColeta(c.testes,c.funcionais);
    if(problemas.length){
      const caixa=doc.createElement('section');caixa.className='pendencias-coleta';
      const h=doc.createElement('h4');h.textContent='Antes de concluir, confira '+problemas.length+' teste(s).';caixa.append(h);
      for(const problema of problemas){const p=doc.createElement('p');p.textContent=problema.texto;caixa.append(p);botao(caixa,'Corrigir · '+ETAPAS[problema.etapa],()=>navegar(problema.etapa));}
      const nota=doc.createElement('p');nota.textContent='Você pode salvar como rascunho ou remover explicitamente um teste não realizado. Nenhum dado será descartado automaticamente.';caixa.append(nota);conteudo.append(caixa);
    }
    const usadas=preenchidas(c.campos,c.testes,c.funcionais,c.contexto);
    const etapas=doc.createElement('section');etapas.className='revisao-etapas';const titulo=doc.createElement('h4');titulo.textContent='Conferência das etapas';etapas.append(titulo);
    for(const item of revisarEtapas(etapasAtivas(c),usadas,problemas,!!c.data,!!c.campos.relatoProfissional?.trim())){
      const linha=doc.createElement('div');linha.className='revisao-linha';linha.dataset.situacao=item.estado;
      const nome=doc.createElement('span');nome.textContent=ETAPAS[item.etapa];
      const estado=doc.createElement('span');estado.className='situacao';estado.textContent=item.estado==='pendencia'?'! Pendência':item.estado==='registrada'?'✓ Registro presente':'○ Sem registro';
      linha.append(nome,estado,botao(linha,'Conferir',()=>navegar(item.etapa)));etapas.append(linha);
    }conteudo.append(etapas);
    const naoRealizadas=COLETA_ATUAL.filter(i=>mascara(c.campos.etapas)[i-2]==='1'&&!usadas[i-2]);
    if(naoRealizadas.length){const aviso=doc.createElement('p');aviso.className='muted';aviso.textContent='Etapas selecionadas sem registros (não serão interpretadas como zero): '+naoRealizadas.map(i=>ETAPAS[i]).join('; ');conteudo.append(aviso);}
    const resumo = doc.createElement('p');
    resumo.textContent = [c.data, idade(c), c.campos.peso && c.campos.peso + ' kg',
      c.campos.estatura && c.campos.estatura + ' cm',
      c.campos.avaliador, c.campos.estabelecimento,c.campos.proximaReavaliacao&&'Próxima reavaliação: '+c.campos.proximaReavaliacao].filter(Boolean).join(' · ');
    conteudo.append(resumo);
    const camposFisicos = [
      ['Perimetria', CIRC], ['Adipometria', DOBRAS], ['Bioimpedância', CAMPOS_BIA],
    ];
    for (const [i, [nome, chaves]] of camposFisicos.entries()) {
      if (typeof nome !== 'string' || typeof chaves === 'string') continue;
      const p = doc.createElement('p');
      const valores = chaves.filter(chave => c.campos[chave]?.trim())
        .map(chave => rotulo(chave) + ' ' + c.campos[chave]);
      if(valores.length){p.textContent=nome+' (dados anteriores) · '+valores.join(' / ');conteudo.append(p);}
    }
    const campos = {...c.campos};
    if (c.aluno.perfil.nascimento) campos.idade = String(idadeCivil(c.aluno.perfil.nascimento, c.data) ?? '');
    const entradas = entradasFisicas(c.data, campos, cadastro.equipamentos(true));
    if(c.contexto.marcas.length||c.contexto.postura.length||c.contexto.questionarios.length){const notaContexto=doc.createElement('p');notaContexto.textContent='Mapa: '+c.contexto.marcas.length+' · Postura: '+c.contexto.postura.length+(c.contexto.questionarios.length?' · Registros anteriores: '+c.contexto.questionarios.length:'');conteudo.append(notaContexto);}
    if(c.campos.relatoProfissional?.trim()){const relato=doc.createElement('p');relato.className='relato-profissional';relato.textContent='Observações do profissional: '+c.campos.relatoProfissional;conteudo.append(relato);}
    mostrarMuscular(conteudo,c.testes,c.campos.peso);
    mostrarFuncionais(conteudo,c.funcionais,idadeCivil(c.aluno.perfil.nascimento,c.data),c.aluno.perfil.sexoSft||'');
    if (!c.campos.relatoProfissional?.trim() && !entradas.length && !c.testes.length && !c.funcionais.length && !c.contexto.marcas.length && !c.contexto.postura.length && !c.contexto.questionarios.length) {
      const aviso = doc.createElement('p');
      aviso.textContent = 'Registre pelo menos um teste, uma observação ou um registro corporal para concluir.';
      conteudo.append(aviso);
    }
    for (const entrada of entradas) {
      const nome = entrada.metodo === 'bia' ? 'Bioimpedância' : 'Antropometria e adipometria';
      const p = doc.createElement('p');
      const normalizada = normalizar(entrada, hojeCivil(new Date()));
      if (!normalizada) p.textContent = nome + ' · Confira medidas, equipamento e protocolo.';
      else {
        const r = calcular(normalizada);
        const resultados = [['IMC', r.imc], ['RCQ', r.rcq], ['Gordura (%)', r.gordura],
          ['Massa gorda (kg)', r.massaGorda], ['Massa livre de gordura (kg)', r.massaLivre],
          ['Soma de 7 dobras (mm)', r.soma7], ['Soma de 9 dobras (mm)', r.soma9],
          ['Soma de 15 perímetros (cm)', r.soma15Perimetros]];
        for (const [rotuloPar, direita, esquerda] of [
          ['Braço relaxado', 'bracoD', 'bracoE'], ['Braço contraído', 'bracoFlexD', 'bracoFlexE'],
          ['Antebraço', 'antebracoD', 'antebracoE'], ['Coxa', 'coxaD', 'coxaE'],
          ['Panturrilha', 'panturrilhaD', 'panturrilhaE'],
        ]) {
          const d = normalizada.medidas[direita], e = normalizada.medidas[esquerda];
          if (d !== undefined && e !== undefined) resultados.push(['Diferença D–E · ' + rotuloPar + ' (cm)', d - e]);
        }
        p.textContent = nome + ' · ' + entrada.equipamento + ' · ' + resultados
          .filter(([, v]) => v !== null).map(([k, v]) => k + ' ' + v?.toLocaleString('pt-BR', {maximumFractionDigits:2})).join(' / ');
      }
      conteudo.append(p);
    }
  }

  /** Renderiza somente a etapa em foco. */
  function renderizar() {
    limparEtapa();
    const c = coleta;
    if (!c) return;
    el('nome').textContent = c.aluno.perfil.nome;
    el('referencia').textContent = c.auditoria ? 'Revisão de avaliação' : c.referencia ? 'Avaliação em andamento' : 'Nova avaliação';
    el('estado').textContent = c.auditoria ? 'A revisão é registrada ao concluir. Motivo · '+c.auditoria.motivo : cadastro.persistente()
      ? 'Salvamento automático ativo.'
      : 'Modo HTML: salve o rascunho ou conclua e, no perfil, salve o arquivo de trabalho para manter os dados.';
    if(pendente())el('estado').textContent='Alterações ainda não gravadas.';
    el('estado').dataset.gravacao=pendente()?'pendente':c.referencia?'salvo':'novo';
    el('etapa').textContent = ETAPAS[etapa];
    const progresso = exigirElemento(doc, 'ses-progresso', HTMLProgressElement);
    const ativas = etapasAtivas(c);
    const indice = ativas.indexOf(etapa);
    progresso.max = ativas.length;
    progresso.value = indice + 1;
    el('posicao').textContent = (indice + 1) + ' de ' + ativas.length;
    conteudo.replaceChildren();
    const etapas = el('etapas');
    etapas.replaceChildren();
    const salto=exigirElemento(doc,'ses-salto',HTMLSelectElement);salto.replaceChildren();
    salto.onchange=()=>{if(!ocupado)navegar(Number(salto.value));};
    ativas.forEach((i,posicao) => {
      salto.append(new Option(ETAPAS[i],String(i),false,i===etapa));
      const b = botao(etapas, ETAPAS[i], () => navegar(i));
      b.dataset.numero=String(posicao+1); b.title=ETAPAS[i]; b.setAttribute('aria-label',ETAPAS[i]);
      const rotulo=doc.createElement('span');rotulo.textContent=ETAPAS[i];b.replaceChildren(rotulo);
      // Posição na navegação não indica conclusão de um teste.
      b.dataset.estado=i===etapa?'atual':posicao<indice?'anterior':'proxima';
      if (i === etapa) b.setAttribute('aria-current', 'step');
    });
    // Mantém a etapa ativa visível na faixa horizontal, sem deslocar a página.
    const ativa = etapas.querySelector('[aria-current="step"]');
    if (ativa instanceof HTMLElement && etapas.clientWidth > 0) {
      const inicio = ativa.getBoundingClientRect().left - etapas.getBoundingClientRect().left;
      if (inicio < 0 || inicio + ativa.offsetWidth > etapas.clientWidth) etapas.scrollLeft += inicio;
    }
    const acoes = el('acoes');
    acoes.replaceChildren();
    definirOpcoesAbertas(acoes,false);
    botao(acoes, 'Voltar', () => navegar(ativas[indice - 1]), etapa > 0);
    if (indice < ativas.length - 1) {
      botao(acoes, 'Avançar', () => navegar(ativas[indice + 1])).className='';
    } else {
      botao(acoes, 'Concluir avaliação', () => void gravar('concluida'),pendenciasColeta(c.testes,c.funcionais).length===0).className='destaque-acao';
      botao(acoes, 'Concluir e gerar PDF', () => void gravar('concluida',false,false,true),pendenciasColeta(c.testes,c.funcionais).length===0);
    }
    if (!c.auditoria) botao(acoes, 'Salvar rascunho', () => void gravar('rascunho'));
    const mais=doc.createElement('details');mais.className='sessao-opcoes';
    mais.addEventListener('toggle',()=>{if(mais.parentElement===acoes)definirOpcoesAbertas(acoes,mais.open);});
    const resumo=doc.createElement('summary');resumo.textContent='Mais opções';mais.append(resumo);
    botao(mais, 'Voltar ao perfil', async () => {
      if (c.auditoria) {
        if((!pendente()||await confirmarAcao(doc,'Sair da revisão sem gravar as alterações?','Sair da revisão'))&&coleta===c&&!ocupado)fechar(c.aluno.id);
      } else if (pendente()) {
        void gravar('rascunho', false, true);
      } else fechar(c.aluno.id);
    });
    botao(mais, 'Cancelar sessão', async () => {
      if (ocupado || !await confirmarAcao(doc,'Cancelar esta sessão de avaliação?','Cancelar sessão') || coleta!==c || ocupado) return;
      if (c.referencia) void gravar('cancelada');
      else fechar(c.aluno.id);
    }).className='perigo';
    acoes.append(mais);
    if (etapa === 0) {
      campo(c, 'data', 'Data da avaliação', 'date');
      const anos = doc.createElement('p');
      anos.id = 'ses-idade';
      anos.textContent = idade(c);
      conteudo.append(anos);
      campo(c, 'peso', 'Peso (kg)', 'decimal');
      campo(c, 'estatura', 'Estatura (cm)', 'decimal');
      campo(c, 'avaliador', 'Avaliador responsável');
      campo(c, 'estabelecimento', 'Estabelecimento');
      campo(c,'proximaReavaliacao','Próxima reavaliação (opcional)','date');
      configurarEtapas(c);
    } else if (etapa === 1) {
      const label=doc.createElement('label'),texto=doc.createElement('textarea');
      label.classList.add('campo-texto-longo');texto.id='ses-campo-relatoProfissional';texto.rows=8;texto.maxLength=4000;
      texto.value=c.campos.relatoProfissional||'';texto.placeholder='Registre os achados, condições de execução, limitações e seu parecer sobre a avaliação.';
      texto.oninput=()=>{c.campos.relatoProfissional=texto.value;alterou();};
      label.append('Relato e observações da avaliação',texto);conteudo.append(label);
      if(c.campos.observacao){const p=doc.createElement('p');p.textContent='Observações anteriores: '+c.campos.observacao;conteudo.append(p);}
    } else if (etapa === 5 || etapa === 6) {
      montarMuscular(conteudo,etapa === 5 ? 'isometria' : 'preensao',c.testes,cadastro,c.data,alterou,renderizar,c.modelo||null);
    } else if(etapa>=8&&etapa<=10)montarFuncional(conteudo,etapa+5,c.funcionais,cadastro,c.data,alterou,renderizar,limpar=>limpezas.push(limpar),idadeCivil(c.aluno.perfil.nascimento,c.data),c.aluno.perfil.sexoSft||'',c.modelo||null);
    else if(etapa>=11&&etapa<=12)montarContexto(conteudo,etapa,c.contexto,geradorTemporario(globalThis.crypto).randomUUID,alterou,renderizar);
    else revisar(c);
  }

  /** @param {number} indice */
  function navegar(indice) {
    if (!coleta || (ocupado&&!salvandoAutomatico) || !etapasAtivas(coleta).includes(indice)) return;
    if(etapa!==indice&&!coleta.auditoria)alterou();
    etapa = indice;
    renderizar();
    el('etapa').focus();
  }

  /** @param {string} id */
  function fechar(id) {
    limparEtapa();
    window.clearTimeout(timer);
    coleta = null;
    reiniciarVersoes();
    painel.hidden = true;
    voltar(id);
  }

  /** @param {'rascunho'|'concluida'|'cancelada'} destino @param {boolean} [automatico] @param {boolean} [retornar] @param {boolean} [exportar] */
  async function gravar(destino, automatico = false, retornar = false, exportar = false) {
    const c = coleta;
    if (!c) return;
    // Uma intenção explícita não pode sumir enquanto a gravação automática está em curso.
    if (ocupado) {
      if(!automatico&&salvandoAutomatico){pedidoManual=()=>{if(coleta===c)void gravar(destino,false,retornar,exportar);};status.textContent='Aguardando o salvamento automático para executar sua ação.';}
      return;
    }
    if(destino==='concluida'){
      const problemas=pendenciasColeta(c.testes,c.funcionais);
      if(problemas.length){status.dataset.tipo='erro';status.textContent=problemas[0].texto+' Corrija na etapa indicada ou salve o rascunho.';status.focus();return;}
    }
    ocupado = true;
    salvandoAutomatico=automatico;
    const versaoEnviada=versaoEdicao;
    window.clearTimeout(timer);
    const salto=exigirElemento(doc,'ses-salto',HTMLSelectElement);if(!automatico)salto.disabled=true;
    const controles = Array.from(el('acoes').querySelectorAll('button'))
      .concat(Array.from(el('etapas').querySelectorAll('button')));
    const editaveis = Array.from(conteudo.querySelectorAll('input,select,textarea')).filter(campo => campo instanceof HTMLInputElement || campo instanceof HTMLSelectElement || campo instanceof HTMLTextAreaElement);
    const estadoEditaveis=editaveis.map(c=>c.disabled);
    const desabilitados = controles.map(b => b.disabled);
    if(!automatico)for (const b of controles) b.disabled = true;
    if (destino !== 'rascunho') for (const campo of editaveis) campo.disabled = true;
    const campoAnterior = doc.activeElement;
    let commitConfirmado=false;
    try {
      const camposGravacao={...c.campos};
      if(destino==='rascunho')camposGravacao.etapaRascunho=String(etapa);else delete camposGravacao.etapaRascunho;
      c.referencia = await cadastro.salvarSessao(c.aluno.id, c.aluno.revisao, c.data, camposGravacao, destino, c.referencia, clonar(c.testes), clonar(c.funcionais), c.auditoria, clonar(c.contexto));
      commitConfirmado=true;
      versaoSalva=versaoEnviada;
      if (coleta !== c) return;
      if (destino === 'rascunho') {
        status.dataset.tipo=pendente()?'pendente':'salvo';
        status.textContent = pendente()?'Alterações mais recentes aguardam gravação.':'Rascunho salvo.';
        if(cadastro.persistente()&&!pendente())el('estado').textContent='Rascunho salvo às '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'.';
        if(!cadastro.persistente())el('estado').textContent='Rascunho gravado em memória. Volte ao perfil e salve o arquivo de trabalho antes de fechar.';
        if(pendente())el('estado').textContent='Alterações mais recentes aguardam gravação.';
        el('estado').dataset.gravacao=pendente()?'pendente':'salvo';
        el('referencia').textContent = 'Avaliação em andamento';
        if (retornar && !pendente()) {fechar(c.aluno.id);return;}
      }
      else {
        const confirmado=c.referencia;
        fechar(c.aluno.id);
        if(destino==='concluida'&&confirmado){cadastro.confirmarConclusao();if(exportar)cadastro.pdfSessao(c.aluno.id,confirmado.id);}
        return;
      }
    } catch (erro) {
      if(commitConfirmado){cadastro.confirmarConclusao();return;}
      if (coleta !== c) return;
      status.dataset.tipo='erro';
      const codigo = erro instanceof Error ? erro.message : '';
      if(!pendente())versaoEdicao++;
      el('estado').dataset.gravacao='pendente';
      status.textContent = codigo==='SESSAO_INVALIDA'?'Registre ao menos um teste, uma observação profissional ou um registro corporal válido.':codigo==='DATA_AVALIACAO_INVALIDA'?'Confira a data da avaliação: ela não pode ser anterior ao nascimento.':codigo==='COFRE_INDISPONIVEL'?'Armazenamento ocupado ou indisponível. Aguarde a operação atual e tente novamente.':codigo==='REFERENCIA_EQUIPAMENTO'?'Confira o equipamento selecionado nos testes; o vínculo não corresponde ao catálogo.':codigo==='ETAPAS_COM_DADOS'?'Selecione as etapas com medições ou remova explicitamente as medições antes de desmarcar.':codigo==='REAVALIACAO_INVALIDA'?'A data da próxima reavaliação deve ser posterior à data da avaliação.':codigo.startsWith('CONFLITO')
        ? 'Outra aba alterou os dados. Confira a sessão antes de tentar novamente.'
        : (codigo.startsWith('MUSCULAR_') || codigo.startsWith('FUNCIONAL_'))
          ? 'Confira os dados e as tentativas do teste correspondente na etapa correspondente.'
        : codigo === 'LIMITE_COFRE'
          ? 'O armazenamento cifrado atingiu o limite desta versão. Exporte um backup antes de liberar espaço.'
          : codigo === 'QUOTA_EXCEDIDA'
            ? 'O dispositivo recusou a gravação por falta de espaço.'
            : 'Gravação não confirmada. Confira a data, as medidas, o equipamento e o armazenamento. Seus dados continuam na avaliação aberta.';
      if(!automatico)status.focus();
    } finally {
      ocupado = false;salvandoAutomatico=false;salto.disabled=false;
      if(!automatico){controles.forEach((b, i) => { b.disabled = desabilitados[i]; });
      editaveis.forEach((campo,i)=>{campo.disabled=estadoEditaveis[i];});}
      if (!automatico && status.dataset.tipo!=='erro' && campoAnterior instanceof HTMLElement && campoAnterior.isConnected) campoAnterior.focus();
      const proximo=pedidoManual;pedidoManual=null;
      if(proximo)proximo();
      else if (coleta===c && pendente() && commitConfirmado) agendarGravacao();
    }
  }

  /** Abre nova sessão ou rascunho explicitamente selecionado. @param {string} id @param {string} [rascunhoId] */
  async function abrir(id,rascunhoId) {
    const aluno = cadastro.listar().find(r => r.id === id && !r.arquivado);
    if (!aluno || ocupado) return false;
    if(coleta?.aluno.id===id&&rascunhoId&&coleta.referencia?.id===rascunhoId)return true;
    const anteriorColeta=coleta;
    if (coleta && pendente() && !await confirmarAcao(doc,'Há alterações pendentes. Abrir outra avaliação?','Abrir outra avaliação')) return false;
    if(ocupado||coleta!==anteriorColeta||!cadastro.listar().some(r=>r.id===id&&!r.arquivado))return false;
    const anterior = rascunhoId ? cadastro.sessoes(id).find(s=>s.id===rascunhoId&&s.estado==='rascunho') : undefined;
    if(rascunhoId&&!anterior)return false;
    limparEtapa();
    window.clearTimeout(timer);
    reiniciarVersoes();
    coleta = {aluno, data:anterior ? anterior.data : hojeCivil(new Date()),
      campos:anterior ? {...anterior.campos} : {fluxo:FLUXO_ATUAL,etapas:MASCARA_ATUAL}, testes:anterior ? clonar(anterior.musculares || []) : [], funcionais:anterior ? clonar(anterior.funcionais || []) : [], referencia:anterior || null, contexto:anterior && anterior.contexto ? clonar(anterior.contexto) : vazio()};
    const etapaAnterior=Number(anterior?.campos.etapaRascunho??0);
    etapa = etapasAtivas(coleta).includes(etapaAnterior)?etapaAnterior:0;
    painel.hidden = false;
    status.textContent = '';
    renderizar();
    return true;
  }

  /** Abre uma cópia editável e atribui UUIDs novos aos testes e tentativas.
   * @param {string} id @param {Sessao} original @param {string} motivo
   */
  async function abrirRevisao(id,original,motivo) {
    const aluno=cadastro.listar().find(r=>r.id===id&&!r.arquivado);
    if(!aluno||ocupado||original.avaliadoId!==id)return false;
    const anteriorColeta=coleta;
    if(coleta&&pendente()&&!await confirmarAcao(doc,'Abrir a revisão e descartar alterações ainda não gravadas?','Abrir revisão'))return false;
    if(ocupado||coleta!==anteriorColeta||!cadastro.listar().some(r=>r.id===id&&!r.arquivado))return false;
    limparEtapa();
    window.clearTimeout(timer);
    const uuid=geradorTemporario(globalThis.crypto).randomUUID;
    /** @template {{id:string,tentativas:Array<{id:string}>}} T @param {T} teste @returns {T} */
    function copiar(teste){
      return {...teste,id:uuid(),tentativas:teste.tentativas.map(t=>({...t,id:uuid()}))};
    }
    coleta={aluno,data:original.data,campos:{...original.campos},testes:(original.musculares||[]).map(copiar),
      funcionais:(original.funcionais||[]).map(copiar),referencia:null,contexto:original.contexto?copiarContexto(original.contexto,uuid):vazio(),auditoria:{anteriorId:original.id,motivo}};
    reiniciarVersoes();
    etapa=0;
    painel.hidden=false;
    status.textContent='';
    renderizar();
    return true;
  }

  window.addEventListener('beforeunload', evento => {
    if (coleta && (pendente() || ocupado || !cadastro.persistente())) {
      evento.preventDefault();
      evento.returnValue = true;
    }
  });
  /** Remove dados da interface quando o cadastro é fechado ou torna o vínculo indisponível. */
  function atualizar() {
    if (!coleta || (cadastro.aberta() && cadastro.listar().some(r => r.id === coleta?.aluno.id && !r.arquivado))) return;
    limparEtapa();
    window.clearTimeout(timer);
    coleta = null;
    reiniciarVersoes();
    painel.hidden = true;
    el('perfil').hidden = false;
    conteudo.replaceChildren();
    el('nome').textContent = '';
    el('referencia').textContent = '';
    status.textContent = '';
  }
  /** Protege uma mudança de rota: publica o rascunho antes de esconder a coleta.
   * Revisões históricas exigem confirmação explícita para descartar edições.
   */
  async function protegerSaida(){
    if(!coleta)return true;
    if(ocupado)return false;
    if(!pendente())return true;
    if(coleta.auditoria||!cadastro.persistente())return confirmarAcao(doc,'Há alterações sem cópia confirmada. Sair da avaliação?','Sair da avaliação');
    await gravar('rascunho');
    return !pendente()&&!ocupado;
  }
  return {abrir, abrirRevisao, atualizar, renderizar, limparEtapa, aberta:() => !!coleta,protegerSaida};
}

module.exports = { iniciarSessao };
