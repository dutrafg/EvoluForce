// @ts-check
'use strict';

const {PROTOCOLOS,SFT_ATUAIS,medir,instrumento,duracaoFixa,vo2Cooper}=require('../funcional/contrato.cjs');
const {criarCronometro}=require('../funcional/cronometro.cjs');
const {geradorTemporario}=require('../avaliados/acesso-local.cjs');
const {montarSeletor}=require('./equipamento-seletor.cjs');
const {numero}=require('../numeros.cjs');
const {avaliar,descricao,iafg,FONTE,CLASSES}=require('../funcional/sft-normas.cjs');
const {mostrarPerfilSft}=require('./sft-perfil-ui.cjs');
const {montarCronometroCampo}=require('./cronometro-campo.cjs');
const {modeloFuncional}=require('../sessoes/modelo.cjs');

/** @typedef {import('../funcional/contrato.cjs').Teste} Teste */
/** @typedef {import('../funcional/contrato.cjs').Tentativa} Tentativa */
/** @typedef {ReturnType<import('./avaliados-ui.cjs').iniciarAvaliados>} Cadastro */

/** @param {HTMLElement} destino @param {string} nome @param {()=>void} acao */
function botao(destino,nome,acao){
  const b=destino.ownerDocument.createElement('button');
  b.type='button';b.textContent=nome;b.className='secundario';b.onclick=acao;destino.append(b);return b;
}

/** @param {HTMLElement} destino @param {string} nome @param {string} valor @param {(v:string)=>void} alterar @param {string[][]} [opcoes] */
function campo(destino,nome,valor,alterar,opcoes){
  const doc=destino.ownerDocument, l=doc.createElement('label');
  const c=opcoes?doc.createElement('select'):doc.createElement('input');
  if(c instanceof HTMLSelectElement&&opcoes)for(const [v,n] of opcoes)c.append(new Option(n,v));
  if(c instanceof HTMLInputElement){c.maxLength=400;if(/^(Distância|Duração efetiva|Tempo|Carga utilizada|Repetições)/.test(nome))c.inputMode=nome==='Repetições'?'numeric':'decimal';}
  c.setAttribute('aria-label',nome);c.value=valor;c.oninput=()=>alterar(c.value);l.append(nome,c);destino.append(l);return c;
}

/** Apresenta os cinco níveis sem depender de cor ou atribuir nível a resultados ambíguos.
 * @param {HTMLElement} destino @param {ReturnType<typeof avaliar>} r @param {string} unidade
 */
function mostrarClassificacao(destino,r,unidade){
  const doc=destino.ownerDocument;destino.dataset.classe=r.classe||'indisponivel';
  const resultado=doc.createElement('strong');resultado.textContent=(r.valorBruto===null?'':r.valorBruto.toLocaleString('pt-BR')+' '+unidade+' · ')+descricao(r);
  destino.replaceChildren(resultado);
  const escala=doc.createElement('span');escala.className='escala-sft';escala.setAttribute('aria-hidden','true');
  for(const [i,nome] of CLASSES.entries()){
    const nivel=doc.createElement('span');nivel.className='escala-sft-nivel';nivel.dataset.nivel=String(i);nivel.dataset.ativo=String(r.classe===nome);
    const barra=doc.createElement('span');barra.className='escala-sft-barra';const rotulo=doc.createElement('small');rotulo.textContent=nome;nivel.append(barra,rotulo);escala.append(nivel);
  }
  destino.append(escala);
}

/** Relógio de ensaio. Perda de visibilidade invalida a execução em andamento.
 * @param {HTMLElement} grupo @param {Tentativa} t @param {()=>void} alterou @param {(limpar:()=>void)=>void} registrar
 */
function montarRelogio(grupo,t,alterou,registrar){
  const doc=grupo.ownerDocument, caixa=doc.createElement('fieldset'), legenda=doc.createElement('legend');
  legenda.textContent='Cronômetro integrado';caixa.append(legenda);grupo.append(caixa);
  let modo='progressivo', duracao='30', som='nao', informado=false;
  campo(caixa,'Modo do cronômetro',modo,v=>{modo=v;},[['progressivo','Progressivo'],['regressivo','Contagem regressiva']]);
  campo(caixa,'Duração da contagem regressiva (s)',duracao,v=>{duracao=v;});
  campo(caixa,'Aviso sonoro',som,v=>{som=v;},[['nao','Desligado'],['sim','Ligado']]);
  let relogio=criarCronometro(()=>performance.now()), limite=0;
  let ultimoReal=Date.now(), ultimoMono=performance.now();
  function marcar(){ultimoReal=Date.now();ultimoMono=performance.now();}
  /** @type {AudioContext|null} */ let audio=null;
  const visor=doc.createElement('output');visor.textContent='0,00 s';caixa.append(visor);
  const mensagem=doc.createElement('p');mensagem.setAttribute('role','status');caixa.append(mensagem);
  function emitir(){
    if(!audio||audio.state!=='running')return;
    const fonte=audio.createOscillator(), volume=audio.createGain();
    volume.gain.value=0.08;fonte.frequency.value=560;fonte.connect(volume);volume.connect(audio.destination);
    fonte.start();fonte.stop(audio.currentTime+0.16);
  }
  function mostrar(){
    const r=relogio.ler(), valor=limite?limite-r.ms:r.ms;
    visor.textContent=(valor/1000).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+' s';
    if(r.estado==='concluido'&&!informado){
      informado=true;t.tempo=(r.ms/1000).toFixed(3);
      if(t.interrupcao==='Cronometragem não confirmada')t.interrupcao='';
      leitura.value=t.tempo;
      mensagem.textContent='Tempo registrado · '+t.tempo+' s';
      emitir();alterou();
    }
  }
  const leitura=campo(caixa,'Tempo registrado (s)',t.tempo,v=>{t.tempo=v;alterou();});
  botao(caixa,'Iniciar',()=>{
    if(doc.hidden||relogio.ler().estado!=='pronto')return;
    const segundos=numero(duracao);
    if(modo==='regressivo'&&(segundos===null||segundos<1||segundos>3600)){mensagem.textContent='Informe uma duração entre 1 e 3.600 segundos.';return;}
    limite=modo==='regressivo'?(segundos||0)*1000:0;
    if(som==='sim'&&!audio&&typeof AudioContext!=='undefined'){audio=new AudioContext();void audio.resume().catch(()=>{});}
    t.tempo='';leitura.value='';
    if(!t.interrupcao||t.interrupcao==='Cronometragem interrompida')t.interrupcao='Cronometragem não confirmada';
    relogio=criarCronometro(()=>performance.now(),limite||null);marcar();relogio.iniciar();alterou();mostrar();
  });
  botao(caixa,'Pausar',()=>{relogio.pausar();mostrar();});
  botao(caixa,'Retomar',()=>{if(relogio.ler().estado==='pausado'){marcar();relogio.iniciar();}mostrar();});
  botao(caixa,'Finalizar',()=>{relogio.finalizar();mostrar();});
  function invalidar(){
    if(!relogio.emUso())return;
    relogio.invalidar();mensagem.textContent='Tempo invalidado por interrupção.';
    t.tempo='';leitura.value='';t.interrupcao='Cronometragem interrompida';alterou();mostrar();
  }
  botao(caixa,'Cancelar cronômetro',invalidar);
  botao(caixa,'Reiniciar cronômetro',()=>{relogio.reiniciar();informado=false;t.tempo='';leitura.value='';
    if(['Cronometragem interrompida','Cronometragem não confirmada'].includes(t.interrupcao))t.interrupcao='';
    mensagem.textContent='';alterou();mostrar();});
  const visibilidade=()=>{if(doc.hidden)invalidar();};
  const timer=window.setInterval(()=>{
    const real=Date.now()-ultimoReal, monotono=performance.now()-ultimoMono;
    if(relogio.ativo()&&(real>1500||monotono>1500||Math.abs(real-monotono)>750))invalidar();
    marcar();
    mostrar();
  },100);
  doc.addEventListener('visibilitychange',visibilidade);
  const ambiente=doc.defaultView;ambiente?.addEventListener('pagehide',invalidar);ambiente?.addEventListener('blur',invalidar);doc.addEventListener('freeze',invalidar);
  registrar(()=>{invalidar();window.clearInterval(timer);doc.removeEventListener('visibilitychange',visibilidade);ambiente?.removeEventListener('pagehide',invalidar);ambiente?.removeEventListener('blur',invalidar);doc.removeEventListener('freeze',invalidar);if(audio)void audio.close().catch(()=>{});});
}

/** @param {HTMLElement} destino @param {number} fase @param {Teste[]} testes @param {Cadastro} cadastro @param {string} data
 * @param {()=>void} alterou @param {()=>void} atualizar @param {(limpar:()=>void)=>void} registrar @param {number|null} [idade] @param {string} [sexo] @param {import('../sessoes/contrato.cjs').Sessao|null} [modelo]
 */
function montarFuncional(destino,fase,testes,cadastro,data,alterou,atualizar,registrar,idade=null,sexo='',modelo=null){
  const doc=destino.ownerDocument;
  const bateria=fase===13,cooper=fase===14,novoFluxo=bateria||cooper;
  const lista=bateria?SFT_ATUAIS.map(id=>/** @type {[string,(typeof PROTOCOLOS)[keyof typeof PROTOCOLOS]]} */ ([id,PROTOCOLOS[id]])):Object.entries(PROTOCOLOS).filter(([id,p])=>p.fase===fase&&(!novoFluxo||id==='cooper-12min-v1')); 
  const idsAtuais=new Set(lista.map(([id])=>id));
  const aviso=doc.createElement('p');
  aviso.className='muted';
  aviso.textContent=bateria?'Bateria para pessoas idosas. Registre os seis testes na ordem apresentada, conforme as condições do avaliado. Classificação conforme idade e sexo de referência do cadastro. Tabela fornecida: 60 a 94 anos. Referência ainda não homologada independentemente.':cooper?'Corrida/caminhada de 12 minutos. O VO₂ máximo é uma estimativa, não medição direta. O teste exige avaliação prévia de aptidão, percurso medido e supervisão. Não é substituto da bateria para idosos.':'Registre as tentativas e interrupções. Use somente dados fictícios nesta versão.';
  destino.append(aviso);
  const total=doc.createElement('output');total.className='sft-total';
  const perfil=doc.createElement('div');
  function atualizarTotal(){const v=iafg(testes,idade,sexo);total.textContent=v===null?'IAFG: disponível com os seis testes classificados.':'IAFG: '+v.toLocaleString('pt-BR')+' / 100 pontos';perfil.replaceChildren();if(testes.some(t=>idsAtuais.has(t.protocolo)))mostrarPerfilSft(perfil,testes,idade,sexo);}
  if(bateria){atualizarTotal();destino.append(total);const detalhes=doc.createElement('details');detalhes.className='cadastro-secao';const resumo=doc.createElement('summary');resumo.textContent='Perfil dos seis testes';detalhes.append(resumo,perfil);destino.append(detalhes);}
  let escolhido=lista[0][0];
  if(!novoFluxo)campo(destino,'Protocolo',escolhido,v=>{escolhido=v;},lista.map(([id,p])=>[id,p.nome]));
  const id=()=>geradorTemporario(globalThis.crypto).randomUUID();
  const tentativa=()=>({id:id(),distancia:'',tempo:'',repeticoes:'',observacoes:'',interrupcao:'',fadiga:''});
  const mudou=()=>{alterou();atualizar();};
  /** Adiciona apenas um teste explicitamente selecionado, sem inventar medições. @param {string} protocolo */
  function adicionar(protocolo){
    if(testes.length>=30)return;
    testes.push({id:id(),protocolo:/** @type {import('../funcional/contrato.cjs').Protocolo} */(protocolo),
      modo:'sintetico',lado:'',condicoes:'',auxilio:'',equipamentoId:'',...modeloFuncional(modelo,protocolo,new Set(cadastro.equipamentos().filter(e=>!e.arquivado).map(e=>e.id))),tentativas:[tentativa()]});mudou();
  }
  const paineis=new Map();
  if(novoFluxo){
    const selecao=doc.createElement('div');selecao.className='testes-disponiveis';
    for(const [protocolo,p] of lista){
      const painel=doc.createElement('div');painel.className='teste-posicao';painel.dataset.protocolo=protocolo;selecao.append(painel);paineis.set(protocolo,painel);
      if(testes.some(t=>t.protocolo===protocolo))continue;
      const card=doc.createElement('div');card.className='teste-disponivel';
      const nome=doc.createElement('strong');nome.textContent=p.nome.replace(/^SFT · |^Cooper · /,'');card.append(nome);
      const b=botao(card,'Registrar',()=>adicionar(protocolo));b.setAttribute('aria-label','Registrar '+nome.textContent);b.disabled=testes.length>=30;
      painel.append(card);
    }
    destino.append(selecao);
    const antigos=testes.filter(t=>PROTOCOLOS[t.protocolo].fase===fase&&!idsAtuais.has(t.protocolo));
    if(antigos.length){const detalhes=doc.createElement('details'),titulo=doc.createElement('summary');titulo.textContent='Testes anteriores preservados';detalhes.append(titulo);mostrarFuncionais(detalhes,antigos);destino.append(detalhes);}
  }else botao(destino,'Adicionar teste funcional',()=>adicionar(escolhido)).disabled=testes.length>=30;
  for(const teste of lista.flatMap(([id])=>testes.filter(t=>t.protocolo===id))){
    const bloco=doc.createElement('fieldset'), titulo=doc.createElement('legend'), p=PROTOCOLOS[teste.protocolo];
    titulo.textContent=p.nome;bloco.className='teste-coleta';bloco.append(titulo);(paineis.get(teste.protocolo)||destino).append(bloco);
    const fixo=duracaoFixa(teste.protocolo);
    const classificacao=doc.createElement('output');classificacao.className='sft-classificacao';classificacao.setAttribute('aria-live','polite');
    function atualizarClasse(){if(!bateria)return;const r=avaliar(teste,idade,sexo);mostrarClassificacao(classificacao,r,p.unidade);atualizarTotal();}
    function mudouTeste(){alterou();atualizarClasse();}
    if(teste.protocolo==='sft-braco-v1'){const nota=doc.createElement('p');nota.className='muted';nota.textContent='Adaptação descrita no PDF: 2 kg para mulheres, 4 kg para homens. Registre a carga efetiva; carga diferente impede classificação.';bloco.append(nota);}
    if(teste.protocolo==='sft-alcance-v1'||teste.protocolo==='sft-costas-v1'){const nota=doc.createElement('p');nota.className='muted';nota.textContent='Use valor negativo para falta de alcance, zero para contato e positivo para ultrapassagem.';bloco.append(nota);}
    if(p.lateral)campo(bloco,teste.protocolo==='sft-alcance-v1'?'Perna estendida':teste.protocolo==='sft-costas-v1'?'Mão por cima':teste.protocolo==='sft-braco-v1'?'Braço testado':'Lateralidade',teste.lado,v=>{teste.lado=v;mudouTeste();},[['','Selecione'],['direito','Direito'],['esquerdo','Esquerdo']]);
    const detalhes=doc.createElement('details'),resumo=doc.createElement('summary');resumo.textContent='Condições e equipamento';detalhes.append(resumo);bloco.append(detalhes);
    campo(detalhes,'Condições de execução',teste.condicoes,v=>{teste.condicoes=v;alterou();});
    if(teste.protocolo==='sft-braco-v1')campo(bloco,'Carga utilizada (kg)',teste.auxilio,v=>{teste.auxilio=v;mudouTeste();});
    else if(novoFluxo)campo(detalhes,'Auxílio utilizado',teste.auxilio,v=>{teste.auxilio=v;mudouTeste();});
    montarSeletor(detalhes,cadastro,instrumento(teste.protocolo),data,teste.equipamentoId,id=>{teste.equipamentoId=id;alterou();});
    teste.tentativas.forEach((t,i)=>{
      const linha=doc.createElement('fieldset'), l=doc.createElement('legend');l.textContent='Tentativa '+(i+1);linha.append(l);bloco.append(linha);
      const resultado=doc.createElement('output');resultado.className='resultado-cooper';
      function atualizarResultado(){if(teste.protocolo==='cooper-12min-v1'){const v=vo2Cooper(t);resultado.textContent=v===null?'VO₂ máximo estimado: indisponível':'VO₂ máximo estimado: '+v.toLocaleString('pt-BR',{maximumFractionDigits:2})+' mL/kg/min';}}
      function mudouValor(){mudouTeste();atualizarResultado();}
      if(p.metrica==='distancia'||p.metrica==='velocidade')campo(linha,'Distância ('+(p.metrica==='velocidade'?'m':p.unidade)+')',t.distancia,v=>{t.distancia=v;mudouValor();});
      if(p.metrica==='repeticoes')campo(linha,'Repetições',t.repeticoes,v=>{t.repeticoes=v;mudouValor();});
      if(fase===15)montarRelogio(linha,t,alterou,registrar);
      else if(fixo!==null||p.metrica==='tempo'||p.metrica==='velocidade'){
        const tempoCampo=campo(linha,fixo!==null?'Duração efetiva (s) · esperado '+fixo:'Tempo (s)',t.tempo,v=>{t.tempo=v;mudouValor();});
        // O clique declara a duração de fato executada; nunca inventa tempo de teste.
        if(fixo!==null){
          botao(linha,'Confirmar '+fixo+' s executados',()=>{t.tempo=String(fixo);tempoCampo.value=t.tempo;mudouValor();});
          montarCronometroCampo(linha,fixo,()=>{t.tempo='';tempoCampo.value='';t.interrupcao='Cronometragem não confirmada';const motivo=linha.querySelector('[aria-label="Motivo de interrupção (se houver)"]');if(motivo instanceof HTMLInputElement)motivo.value=t.interrupcao;mudouValor();},completo=>{t.tempo=completo?String(fixo):'';tempoCampo.value=t.tempo;t.interrupcao=completo?'':'Cronometragem interrompida';const motivo=linha.querySelector('[aria-label="Motivo de interrupção (se houver)"]');if(motivo instanceof HTMLInputElement)motivo.value=t.interrupcao;mudouValor();},registrar);
        }
      }
      if(teste.protocolo==='cooper-12min-v1'){atualizarResultado();linha.append(resultado);}
      if(fase===15)campo(linha,'Fadiga relatada',t.fadiga,v=>{t.fadiga=v;alterou();});
      campo(linha,'Compensações e observações',t.observacoes,v=>{t.observacoes=v;alterou();});
      campo(linha,'Motivo de interrupção (se houver)',t.interrupcao,v=>{t.interrupcao=v;mudouValor();});
      botao(linha,'Remover tentativa',()=>{teste.tentativas.splice(i,1);mudou();});
    });
    if(bateria){atualizarClasse();bloco.append(classificacao);}
    botao(bloco,'Adicionar tentativa',()=>{teste.tentativas.push(tentativa());mudou();}).disabled=teste.tentativas.length>=12;
    botao(bloco,'Remover teste funcional',()=>{testes.splice(testes.indexOf(teste),1);mudou();});
  }
}

/** @param {HTMLElement} destino @param {Teste[]} testes @param {number|null} [idade] @param {string} [sexo] */
function mostrarFuncionais(destino,testes,idade=null,sexo=''){
  const doc=destino.ownerDocument;
  for(const t of testes){
    const grupo=doc.createElement('details'), cab=doc.createElement('summary'), p=PROTOCOLOS[t.protocolo];
    cab.textContent=[p.nome,t.lado,'Simulação'].filter(Boolean).join(' · ');grupo.append(cab);
    for(const [i,a] of t.tentativas.entries()){
      const linha=doc.createElement('p'), valor=medir(a,t.protocolo);
      linha.textContent=['Tentativa '+(i+1),valor===null?'Sem medida válida':valor.toLocaleString('pt-BR',{maximumFractionDigits:3})+' '+p.unidade,
        t.protocolo==='cooper-12min-v1'&&vo2Cooper(a)!==null?'VO₂ máximo estimado: '+vo2Cooper(a)?.toLocaleString('pt-BR',{maximumFractionDigits:2})+' mL/kg/min':'',a.interrupcao,a.fadiga,a.observacoes].filter(Boolean).join(' · ');grupo.append(linha);
    }
    if((/** @type {readonly string[]} */(SFT_ATUAIS)).includes(t.protocolo)){const r=avaliar(t,idade,sexo),o=doc.createElement('p');o.className='sft-classificacao';mostrarClassificacao(o,r,p.unidade);grupo.append(o);}
    destino.append(grupo);
  }
  if(testes.some(t=>(/** @type {readonly string[]} */(SFT_ATUAIS)).includes(t.protocolo))){const n=iafg(testes,idade,sexo),p=doc.createElement('p');p.textContent=(n===null?'IAFG: não calculado (bateria incompleta ou sem classificação).':'IAFG: '+n.toLocaleString('pt-BR')+' / 100 pontos')+' · '+FONTE;destino.append(p);}
}
module.exports={montarFuncional,mostrarFuncionais};
