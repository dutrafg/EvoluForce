# EvoluForce F15-r02 · 0.15.1

A revisão corrige o fluxo de sessão concluída, reproduz o bloqueio de armazenamento relatado no HTML e disponibiliza um servidor local no pacote PWA. A publicação permanece limitada aos arquivos privados de inspeção.

## Como abrir com armazenamento persistente

1. Extraia todo o ZIP PWA em uma pasta no computador.
2. Com o Node.js disponível, execute `Iniciar-EvoluForce.cmd` no Windows. Em outro sistema, execute `node abrir-pwa-local.cjs` na pasta extraída.
3. Abra `http://127.0.0.1:8765` no navegador e mantenha o terminal aberto durante o uso pelo servidor.
4. Para voltar aos mesmos dados, use o mesmo navegador, perfil, endereço e porta. Para levar dados de outra origem, exporte e importe um backup pelo aplicativo.

O servidor aceita conexões somente na interface de loopback e só entrega os arquivos da PWA. O HTML autônomo aberto diretamente funciona em modo temporário. A revisão também diferencia erro de abertura do IndexedDB de erro de autenticação do cofre. A persistência continua sujeita às permissões, à política do navegador e à quota.

## Sessão inteira

Em **Avaliados → Ver perfil → Sessões concluídas**, informe o motivo antes de **Revisar sessão** ou **Anular sessão**. A revisão abre uma cópia para edição e grava uma nova versão somente ao concluir. A versão anterior e a justificativa permanecem consultáveis. Anular remove os registros associados dos resultados vigentes e preserva o histórico. Na mesma transação, o cofre encerra também eventuais correções físicas individuais que pertençam à versão anterior.

## Capacidade e compatibilidade

O limite de escrita do snapshot passou para 24 MiB. O formato do envelope e seus parâmetros de autenticação permanecem os mesmos. A F15-r02 lê dados da F15-r01. Voltar ao build anterior exige uma cópia compatível, pois o leitor antigo desconhece a auditoria da sessão e aceita até o limite anterior de 8 MiB.

## Referências para homologação

- Dodds et al., [normas de preensão em doze estudos britânicos](https://pubmed.ncbi.nlm.nih.gov/25474696/). Os estudos usaram mais de um tipo de dinamômetro. Uma norma aplicável depende da seleção da população, do aparelho e do procedimento.
- Aagaard et al., [razão isocinética entre flexores e extensores de joelho](https://pubmed.ncbi.nlm.nih.gov/9548116/). A referência compara momentos articulares em modos e velocidades angulares especificados. Ela não é um critério para classificar leituras genéricas de força de uma balança de suspensão.

## Resultados executados

- 89 testes automatizados aprovados e 379 verificações internas aprovadas.
- 447 verificações de regressão de interface e acessibilidade no Chromium.
- 50.000 rascunhos gravados, reabertos e exportados de modo cifrado com IndexedDB em Chromium. O ensaio separado em Node confirmou o snapshot de 14.200.715 bytes.
- O servidor portátil foi ensaiado em Linux com Chromium. O inicializador `Iniciar-EvoluForce.cmd` aguarda confirmação em Windows físico. O HTML por arquivo exibiu o modo temporário.
- Atualização do service worker e reabertura offline aprovadas. Instalação pelo sistema operacional bloqueada no navegador de ensaio.
- ESLint, TypeScript Strict, build determinístico e auditoria npm aprovados.
