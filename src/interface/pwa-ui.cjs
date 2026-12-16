// @ts-check
'use strict';

const { exigirElemento } = require('./dom.cjs');

const { permitePwa } = require('../pwa/politica.cjs');

/** Evento de instalação oferecido por navegadores compatíveis.
 * @typedef {Event & {prompt:()=>Promise<unknown>,userChoice:Promise<{outcome:string}>}} EventoInstalacao
 */

/** Configura atualização manual, sem recarregar automaticamente ou perder entradas. */
/** @param {Document} doc @param {Window} ambiente @param {()=>boolean} [bloqueiaRecarga] */
function iniciarPwa(doc, ambiente = window, bloqueiaRecarga=()=>false) {
  const status = exigirElemento(doc, 'pwa-status', HTMLElement);
  const verificar = exigirElemento(doc, 'pwa-verificar', HTMLButtonElement);
  const ativar = exigirElemento(doc, 'pwa-ativar', HTMLButtonElement);
  const recarregar = exigirElemento(doc, 'pwa-recarregar', HTMLButtonElement);
  const instalar = exigirElemento(doc, 'pwa-instalar', HTMLButtonElement);
  const instalacaoStatus = exigirElemento(doc, 'pwa-instalacao-status', HTMLElement);
  /** @type {EventoInstalacao|null} */
  let convite = null;
  const nav = ambiente.navigator;
  /** @type {ServiceWorkerRegistration|null} */
  let registro = null;
  let ocupado = false;
  /** @type {ServiceWorker|null} */
  let controlador = null;

  /** Atualiza os controles conforme o registro real, sem declarar instalação nativa. */
  function refletir() {
    if (!registro) return;
    verificar.disabled = ocupado;
    ativar.hidden = !registro.waiting;
    if (registro.waiting) status.textContent = 'Nova versão pronta. Conclua suas atividades antes de ativar.';
    else if (registro.installing) status.textContent = 'Preparando recursos locais…';
    else if (nav.serviceWorker.controller) status.textContent = 'Cache offline ativo. A instalação no dispositivo é opcional.';
    else status.textContent = 'Recursos em preparação; aguarde a ativação do cache.';
  }

  /** Acompanha a transição de cada novo worker até o estado de espera. */
  /** @param {ServiceWorker|null} worker */
  function acompanhar(worker) {
    if (worker) worker.addEventListener('statechange', refletir);
  }

  const distribuicao = doc.querySelector('meta[name="ef-distribuicao"]')?.getAttribute('content') ?? '';
  if (!permitePwa(distribuicao, ambiente.location.protocol, ambiente.isSecureContext, 'serviceWorker' in nav)) {
    status.textContent = distribuicao==='html'?'HTML de inspeção: salve e confira o arquivo de trabalho antes de substituir o HTML. Instalação e atualização automática não se aplicam a este arquivo.':'A PWA exige um navegador em contexto seguro com suporte a Service Worker. Não há confirmação de cache offline neste contexto.';
    verificar.hidden=true;instalar.hidden=true;
    return;
  }
  // O navegador decide quando disponibilizar o convite de instalação.
  ambiente.addEventListener('beforeinstallprompt', evento => {
    evento.preventDefault();
    convite = /** @type {EventoInstalacao} */ (evento);
    instalar.hidden = false;
    instalacaoStatus.textContent = 'Instalação disponível neste navegador.';
  });
  ambiente.addEventListener('appinstalled', () => {
    convite = null;
    instalar.hidden = true;
    instalacaoStatus.textContent = 'Instalação confirmada pelo navegador.';
  });
  instalar.addEventListener('click', async () => {
    if (!convite) return;
    const atual = convite;
    convite = null;
    instalar.hidden = true;
    try {
      await atual.prompt();
      const escolha = await atual.userChoice;
      instalacaoStatus.textContent = escolha.outcome === 'accepted'
        ? 'Solicitação aceita. Aguarde a confirmação do navegador.'
        : 'Instalação cancelada. Você pode usar o menu do navegador.';
    } catch {
      instalacaoStatus.textContent = 'O convite não está disponível. Consulte o menu do navegador.';
    }
  });
  if (ambiente.matchMedia('(display-mode: standalone)').matches) {
    instalacaoStatus.textContent = 'Aplicativo aberto em modo independente.';
  }
  controlador = nav.serviceWorker.controller;
  nav.serviceWorker.addEventListener('controllerchange', () => {
    const anterior = controlador;
    controlador = nav.serviceWorker.controller;
    refletir();
    if (anterior && anterior !== controlador) {
      recarregar.hidden = false;
      status.textContent = 'Atualização ativada. Recarregue somente após concluir as atividades desta tela.';
    }
  });
  nav.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then((reg) => {
    registro = reg;
    reg.addEventListener('updatefound', () => { acompanhar(reg.installing); refletir(); });
    acompanhar(reg.installing);
    refletir();
  }).catch(() => { status.textContent = 'Não foi possível preparar o cache offline. Tente novamente ao abrir o aplicativo.'; });

  verificar.addEventListener('click', async () => {
    if (!registro || ocupado) return;
    ocupado = true;
    refletir();
    try {
      await registro.update();
      ocupado = false;
      refletir();
      if (!registro.waiting && !registro.installing) status.textContent = 'Verificação concluída. Nenhuma atualização em espera.';
    } catch {
      ocupado = false;
      refletir();
      status.textContent = 'Não foi possível verificar atualizações. O pacote local permanece disponível.';
    }
  });
  ativar.addEventListener('click', () => {
    if (!registro?.waiting) return;
    if(bloqueiaRecarga()){status.textContent='Conclua a avaliação ou salve e volte ao perfil antes de ativar a atualização.';return;}
    registro.waiting.postMessage({ tipo: 'EVOLUFORCE_ATIVAR' });
    ativar.hidden = true;
    status.textContent = 'Ativação solicitada. Nenhuma recarga automática será realizada.';
  });
  recarregar.addEventListener('click', () => {
    if(bloqueiaRecarga()){status.textContent='Há uma atividade em andamento ou dados não confirmados. Salve e feche a atividade antes de recarregar.';return;}
    ambiente.location.reload();
  });
}

module.exports = { iniciarPwa };
