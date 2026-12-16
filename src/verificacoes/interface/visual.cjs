'use strict';
const { CHAVE, TEMAS, normalizarTema, lerTema, salvarTema } = require('../../interface/aparencia.cjs');
const { validarMedida, filtrarResultados } = require('../../interface/formularios.cjs');
const { ICONES } = require('../../interface/icones.cjs');
const { MODULOS } = require('../../nucleo/modulos.cjs');

/** Armazenamento sintético exclusivo dos testes, sem dados reais. */
function memoria() {
  /** @type {Map<string,string>} */
  const valores = new Map();
  return { getItem: (/** @type {string} */ k) => valores.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => { valores.set(k, v); } };
}
const {criarSelecaoAnalise}=require('../../interface/selecao-analise.cjs');
const {destinoTeclado}=require('../../interface/abas.cjs');
const {criarAcaoNovaAvaliacao}=require('../../interface/experiencia-ui.cjs');
module.exports = [
  ['VIS01', 'Temas permitidos e imutáveis', () => Object.isFrozen(TEMAS) && TEMAS.length === 3],
  ['VIS02', 'Tema desconhecido segue sistema', () => normalizarTema('outro') === 'sistema'],
  ['VIS03', 'Tema claro explícito', () => normalizarTema('claro') === 'claro'],
  ['VIS04', 'Tema escuro explícito', () => normalizarTema('escuro') === 'escuro'],
  ['VIS05', 'Preferência ausente segue sistema', () => lerTema(memoria()) === 'sistema'],
  ['VIS06', 'Preferência persistida e recuperada', () => { const m = memoria(); return salvarTema(m, 'escuro') && lerTema(m) === 'escuro'; }],
  ['VIS07', 'Entrada não permitida não persiste', () => { const m = memoria(); return !salvarTema(m, 'dados') && m.getItem(CHAVE) === null; }],
  ['VIS08', 'Leitura bloqueada não quebra interface', () => lerTema(null) === 'sistema'],
  ['VIS09', 'Escrita bloqueada não lança exceção', () => !salvarTema(null, 'claro')],
  ['VIS10', 'Ícones associados às rotas', () => MODULOS.every((m) => Object.hasOwn(ICONES, m.id))],
  ['VIS11', 'Catálogo visual imutável', () => Object.isFrozen(ICONES)],
  ['VIS12', 'Preferências independentes', () => { const a = memoria(), b = memoria(); salvarTema(a, 'claro'); return lerTema(b) === 'sistema'; }],
  ['VIS13', 'Campo opcional vazio aceito', () => validarMedida('peso', ' ') === ''],
  ['VIS14', 'Decimal com vírgula aceito', () => validarMedida('peso', '80,5') === ''],
  ['VIS15', 'Peso zero rejeitado na interface', () => Boolean(validarMedida('peso', '0'))],
  ['VIS16', 'Estatura negativa rejeitada', () => Boolean(validarMedida('altura', '-1'))],
  ['VIS17', 'Percentual zero preservado', () => validarMedida('gordura', '0') === ''],
  ['VIS18', 'Percentual maior que 100 sinalizado', () => Boolean(validarMedida('gordura', '101'))],
  ['VIS19', 'Texto parcial rejeitado', () => Boolean(validarMedida('cintura', '90cm'))],
  ['VIS20', 'Identificador de campo desconhecido rejeitado', () => Boolean(validarMedida('outro', '1'))],
  ['VIS21', 'Filtro de falhas preserva relatório integral', () => {
    const dados = [{ status: 'PASS' }, { status: 'FAIL' }];
    return filtrarResultados(dados, 'FAIL').length === 1 && dados.length === 2;
  }],
  ['VIS22', 'Filtro desconhecido mostra todos os casos', () => filtrarResultados([{ status: 'PASS' }], 'outro').length === 1],
  ['VIS23', 'Filtro de aprovados funciona', () => filtrarResultados([{ status: 'PASS' }, { status: 'FAIL' }], 'PASS')[0].status === 'PASS'],
  ['VIS24', 'Lista de resultados inválida é tratada', () => filtrarResultados(/** @type {never} */ (null), 'todos').length === 0],
  ['VIS25', 'Perfil não substitui seleção global de análise', () => {const s=criarSelecaoAnalise();s.sugerir('ficha-a');s.selecionar('ficha-b');s.sugerir('ficha-c');return s.consultar()==='ficha-b';}],
  ['VIS26', 'Seleções de análise são independentes e podem ser limpas', () => {const a=criarSelecaoAnalise(),b=criarSelecaoAnalise();a.sugerir('ficha-a');b.sugerir('ficha-b');a.limpar();return a.consultar()===''&&b.consultar()==='ficha-b';}],
  ['VIS27','Abas: navegação circular, Home e End',()=>destinoTeclado(0,3,'ArrowLeft')===2&&destinoTeclado(2,3,'ArrowRight')===0&&destinoTeclado(1,3,'Home')===0&&destinoTeclado(1,3,'End')===2&&destinoTeclado(0,0,'ArrowRight')===-1],
  ['VIS28','Nova avaliação retoma sessão aberta sem substituí-la',()=>{let aberta=false,retomadas=0,escolhas=0;const acao=criarAcaoNovaAvaliacao(()=>aberta,()=>retomadas++,()=>escolhas++);acao();aberta=true;acao();return retomadas===1&&escolhas===1;}],
];
