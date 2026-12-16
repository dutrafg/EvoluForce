// Integra F13–F15 à sessão cifrada com tempo controlado no navegador.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {criarServidor}=require('../tools/servidor.cjs');
const {build}=require('../tools/build.cjs');
const {fase}=require('../src/nucleo/versao.cjs');
const etapaAtual=Number(fase.slice(1));

if(etapaAtual>=13)test('Etapas funcionais da fase gravam e reabrem uma sessão em IndexedDB', {timeout:45000},async()=>{
  build();const {servidor}=criarServidor();
  await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+servidor.address().port+'/pwa/index.html#avaliados';
  let browser;
  try{
    browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
    const p=await browser.newPage({viewport:{width:360,height:780}});
    p.setDefaultTimeout(7000);
    const erros=[];p.on('pageerror',e=>erros.push(e.message));
    await p.goto(url);
    await p.locator('#av-novo').click();
    await p.locator('#av-nome').fill('Pessoa de ensaio');
    await p.locator('#av-form button[type=submit]').click();
    const nova=p.getByRole('button',{name:'Nova avaliação',exact:true});
    await nova.click();
    const etapa=nome=>p.locator('#ses-etapas').getByRole('button',{name:nome,exact:true}).click();
    const adicionar=()=>p.getByRole('button',{name:'Adicionar teste funcional',exact:true}).click();
    await etapa('Mobilidade e flexibilidade');await adicionar();
    await p.getByLabel('Lateralidade',{exact:true}).selectOption('direito');
    await p.getByLabel('Distância (cm)',{exact:true}).fill('9,5');
    await p.locator('#ses-campos summary').filter({hasText:'Cadastrar fita métrica'}).click();
    const equipamento=p.locator('#ses-campos details[open] form');
    await equipamento.getByLabel('Nome de identificação').fill('Fita de mobilidade');
    await equipamento.getByRole('button',{name:'Salvar equipamento'}).click();
    await p.getByLabel('Fita métrica do catálogo').locator('option').filter({hasText:'Fita de mobilidade'}).waitFor({state:'attached'});
    assert.match(await p.getByLabel('Fita métrica do catálogo').inputValue(),/^[a-f0-9-]{36}$/);
    if(etapaAtual>=14){
      await etapa('Equilíbrio e capacidade funcional');
      await p.getByLabel('Protocolo',{exact:true}).selectOption('marcha-v1');await adicionar();
      await p.getByLabel('Distância (m)',{exact:true}).fill('6');
      await p.getByLabel('Tempo (s)',{exact:true}).fill('4');
    }
    if(etapaAtual>=15){
      await etapa('Resistência muscular');await adicionar();
      await p.getByLabel('Modo do cronômetro').selectOption('regressivo');
      await p.getByLabel('Duração da contagem regressiva (s)').fill('1');
      await p.getByRole('button',{name:'Iniciar',exact:true}).click();
      await p.getByText('Tempo registrado · 1.000 s',{exact:true}).waitFor();
      await p.getByLabel('Fadiga relatada').fill('Ensaio sintético');
      await p.getByLabel('Protocolo',{exact:true}).selectOption('flexoes-v1');
      await adicionar();
      const interrompido=p.getByRole('group',{name:'Flexões',exact:true});
      await interrompido.getByRole('button',{name:'Iniciar',exact:true}).click();
      await etapa('Revisão');
      await etapa('Resistência muscular');
      assert.equal(await interrompido.getByLabel('Motivo de interrupção').inputValue(),'Cronometragem interrompida');
    }
    await etapa('Revisão');
    await p.getByRole('button',{name:'Concluir avaliação',exact:true}).click();
    await nova.waitFor();
    await p.reload();
    await p.locator('#av-lista').getByRole('button',{name:'Ver perfil'}).click();
    await p.getByText('Sessões concluídas · 1',{exact:true}).click();
    await p.getByText(/Joelho à parede · direito/).click();
    assert.match(await p.locator('#av-perfil-dados').innerText(),/9,5 cm/);
    if(etapaAtual>=14){
      await p.getByText(/Velocidade de marcha · Simulação/).click();
      assert.match(await p.locator('#av-perfil-dados').innerText(),/1,5 m\/s/);
    }
    if(etapaAtual>=15){
      await p.getByText(/Prancha frontal · Simulação/).click();
      assert.match(await p.locator('#av-perfil-dados').innerText(),/Tentativa 1 · 1 s/);
    }
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(erros,[]);
  }finally{await browser?.close();await new Promise(resolve=>servidor.close(resolve));}
});
