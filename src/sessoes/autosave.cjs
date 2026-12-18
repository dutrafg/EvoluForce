// @ts-check
'use strict';
/** Controla debounce, invalida agendamentos antigos e permite cancelar antes do commit.
 * @param {number} [atraso] */
function criarAutosave(atraso=1200){
  /** @type {ReturnType<typeof setTimeout>|undefined} */ let timer;
  function cancelar(){clearTimeout(timer);timer=undefined;}
  /** @param {()=>void} tarefa */
  function agendar(tarefa){cancelar();timer=setTimeout(()=>{timer=undefined;tarefa();},atraso);}
  return {agendar,cancelar};
}
module.exports={criarAutosave};
