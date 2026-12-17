# EvoluForce

Versão de inspeção F20-CONT26, 0.20.49-cont.26. Aplicativo local de avaliação física, muscular e funcional com acompanhamento longitudinal e relatórios. O uso com dados pessoais e instrumentos reais permanece condicionado à homologação externa.

## Inspeção

Extraia a distribuição PWA completa. No Windows, com Node.js instalado, execute Iniciar-EvoluForce.cmd e abra http://127.0.0.1:8765. O HTML de teste funciona em memória, mas permite exportar e abrir um arquivo de trabalho cifrado quando Web Crypto estiver disponível. A gravação automática no navegador continua exclusiva da PWA em origem segura. Use o mesmo navegador, perfil, endereço e porta para recuperar os dados locais.

Em HTTPS, sirva os arquivos da distribuição com o manifesto e o service worker na mesma origem. Verifique as permissões de armazenamento do navegador. O servidor local não publica o aplicativo na internet.

## Desenvolvimento

Requer Node.js compatível com as versões do package-lock.json.

    npm ci
    npm run lint
    npm run typecheck
    npm run build
    npm test
    npm run coverage
    npm run check

Os testes de navegador usam Playwright. Instale Chromium para Playwright ou defina CHROMIUM_PATH para um executável compatível. O comando check retorna código 2 quando a homologação integral permanece bloqueada, incluindo instalação PWA física não comprovada.

## Estrutura

- src contém domínio, armazenamento, interface, relatórios e diagnóstico.
- tools contém build, servidor local e verificações.
- tests contém testes sintéticos e de navegador.
- docs contém decisões, contratos, manuais e limites.
- exemplos-pdf contém exemplos de relatórios com dados fictícios.

## Segurança

A credencial local permite acesso por quem controla o mesmo perfil do navegador. Faça exportação portátil com senha própria e mantenha uma cópia externa. A versão não foi liberada para dados pessoais reais. Consulte a matriz de pendências.

## Revisões pós-F20 (r03–r10)
Consulte docs/RELATORIO-EVOLUFORCE-F20-r10.md, docs/MATRIZ-PENDENCIAS-F20-r10.md e docs/CHECKPOINT-F20-r10.md. Os relatórios anteriores são históricos. A r10 contém exemplos PDF regenerados e evidências de testes atuais. Não retornar à r02 com um banco já gravado pela r10: novas máscaras, datas de reavaliação e reservas de IDs podem ser incompatíveis com o leitor antigo. Preserve backup antes de atualizar.

## F20-r11 (0.20.10)
Nova coleta de força e aptidão funcional. Consulte `docs/RELATORIO-F20-r11.md`, `docs/MATRIZ-PENDENCIAS-F20-r11.md` e `docs/CHECKPOINT-F20-r11.md`. O HTML autônomo é temporário; para persistência, use o pacote PWA extraído e o servidor local. Não utilizar dados reais. Os protocolos e registros legados permanecem para compatibilidade histórica.

## F20-r12 (0.20.11)
Revisão visual inspirada no EvoluFísico2, com identidade própria. Menu compacto, Dashboard, perfil e formulários remodelados. CSS em `tools/estilos.css`, embutido no build. Consulte `docs/RELATORIO-F20-r12.md` e `docs/MATRIZ-PENDENCIAS-F20-r12.md`.

## F20-r13 (0.20.12)
Direção Precisão esportiva, correções do relatório visual recebido, navegação inferior mobile, configuração por assunto e diálogos acessíveis. Consulte `docs/RELATORIO-F20-r13.md`, `docs/MATRIZ-PENDENCIAS-F20-r13.md` e `docs/CHECKPOINT-F20-r13.md`.

## Revisão r16
Polimento visual: histórico tabular e gráfico com tokens semânticos, mapa corporal adaptado ao tema, etapas legíveis, distinção bilateral, estados do diagnóstico e hierarquia visual. Contratos de avaliação preservados.

## F20-r18 — conclusão e arquivo de trabalho
No HTML, acesse **Avaliados → Arquivo de trabalho**, informe uma senha própria de pelo menos 12 caracteres e salve. Se o seletor nativo for suportado, escolha o destino; caso contrário, toque no link de download preparado. Verifique o arquivo selecionando-o e informando a senha. Na próxima versão, abra o arquivo autenticado. Concluídas podem ser revisadas no histórico sem destruir a avaliação original. Para salvar a coleta em andamento, grave o rascunho e volte ao perfil antes de exportar. O arquivo não é salvo automaticamente e não existe vínculo permanente com uma pasta. Use somente dados fictícios até homologação.

## Manutenção r31

Avaliações ativas permanecem acessíveis ao trocar de módulo. A gravação de rascunho usa versões monotônicas; mantenha o arquivo de trabalho cifrado atualizado no HTML. Não reative simetria ou bioimpedância no fluxo atual. Consulte o relatório e a matriz de estabilização para limites da homologação.

## F20-r35 (0.20.34)
Revisão P2 de inspeção: CSV, visualização resumida, acessibilidade, PDF e comparações. Ver docs/RELATORIO-P2-r35.md para evidências e limitações. NO-GO.

## F20-r36 (0.20.35)
Auditoria consolidada de estabilidade: autenticação da geração segmentada antes da publicação, proteção de exportações, CSV numérico e confirmação de diálogos. Ver docs/RELATORIO-AUDITORIA-r36.md. 202 testes Node selecionados e 455 verificações internas aprovadas. NO-GO; migração experimental não ativada.

## F20-r40 (0.20.39) — consolidação R37–R40
Serialização segmentada incremental experimental, CAS de segmentos, migração de credencial atômica, correções PDF e auditoria. 209 testes Node selecionados e 459 verificações internas aprovadas. Ensaio experimental de 50 mil sessões concluído; cofre ativo não migrado. NO-GO para produção. Ver `docs/RELATORIO-R37-R40.md`.

## Atualização R41 — 0.20.40
Correção de inicialização atômica do cofre e validação base64 em blocos. Consulte `docs/RELATORIO-AUDITORIA-r41.md` para resultados atuais e pendências não encerradas. Os resultados históricos R40 não constituem resultados R41. Uso exclusivamente de inspeção sintética.

## R42 — 0.20.41

Estabilização P0/P1: descarte lógico de cópias locais anteriores no mesmo commit da exclusão definitiva de uma ficha, mediante aviso na interface; mantém a reserva de UUID. A importação de reservas antigas não aciona a limpeza. A exportação atual recusa retrocesso em relação à revisão confirmada na sessão aberta. Não constitui proteção contra rollback integral entre reinícios nem apagamento físico. A arquitetura ativa permanece inalterada e o uso real não está homologado.

## R47 — 0.20.46

Revisões R43–R47 consolidadas sobre R42. Veja `docs/RELATORIO-AUDITORIA-r47.md` para as mudanças, limites e evidências. A proteção local por senha é opcional; exporte backup e guarde a senha antes de ativar. O planejador incremental é experimental e não substitui o cofre ativo. Distribuição de inspeção, somente dados fictícios.

## R50 — 0.20.49

R48–R50: cifra por entidade, índice autenticado, publicação incremental isolada, migração de arquivo portátil e recuperação para banco vazio. O novo serviço não está ligado à UI nem ao cofre ativo. Consulte `docs/RELATORIO-AUDITORIA-r50.md` para escopo, resultados e limites. Para os ensaios Node: `node --test tests/auditoria-r50.test.cjs` e `node tools/estresse-incremental-r50.cjs`. Para o ensaio IDB nativo, compile, sirva `dist` pelo servidor de teste na porta 8765 e execute `python tools/validar-incremental-r50.py` em ambiente autorizado com Playwright e Chromium. Não use dados reais.

## CONT05 — índice particionado experimental

O novo formato usa segmentos autenticados para bases grandes, mantendo leitura dos índices anteriores. Não abra bases incrementais particionadas em builds antigas. Consulte `docs/RELATORIO-EVOLUFORCE-CONT05.md`. Para reproduzir: `node --test tests/indice-particionado-cont05.test.cjs` e `node --expose-gc tools/estresse-publicacao-cont05.cjs 10000 completo` (Node, dados fictícios). O teste de 50 mil usa `50000 inicial`; a reabertura independente não concluiu no tempo disponível. A migração definitiva segue desativada. Não use dados reais.

## CONT06 — navegação responsiva e abertura por lotes

Preserva a barra inferior móvel e o menu lateral; a abertura incremental autentica lotes de até 32 linhas, sem liberar estado parcial. Consulte `docs/RELATORIO-EVOLUFORCE-CONT06.md` quando disponível e `tools/validar-navegacao-cont06.py`.

## CONT07 — verificação de pré-publicação incremental

A entrada é validada integralmente antes da cifragem. A nova geração é autenticada e comparada registro a registro com essa entrada validada, descartando o plaintext temporário após cada lote. A abertura independente continua validando todos os vínculos. A publicação ou rotação é recusada se qualquer conteúdo divergir. O cofre legado continua ativo por padrão; somente dados fictícios. Para reproduzir: `node --test tests/prepublicacao-cont07.test.cjs`; `node --expose-gc tools/estresse-publicacao-cont07.cjs 10000`; `node --expose-gc --max-old-space-size=2450 tools/estresse-publicacao-cont07.cjs 50000`. Os ensaios em memória não homologam quota, instalação ou desempenho do IndexedDB em dispositivos reais.

## CONT10 — consolidação visual e arquitetura de análise

Aviso global de inspeção, Início compacto, sete módulos preservados e contêineres próprios para análises do perfil e dos módulos independentes. Aba Relatórios desacoplada da renderização de Estatística. Correção de download local. Consulte `docs/RELATORIO-EVOLUFORCE-CONT10.md`.

Repositório oficial: https://github.com/dutrafg/EvoluForce. Branch de trabalho: `desenvolvimento`. A importação inicial integral deve preservar os commits existentes e nunca enviar dados reais ou backups.

## CONT11 — estrutura, rotas e abas

Configurações declaradas no HTML por grupo sem reparentar controles; componente comum de abas com ARIA e teclado; painéis `avaliar` e `biblioteca` canônicos com aliases históricos; ação central de nova avaliação protege sessão aberta. Sete módulos preservados.

## CONT12 — Biblioteca, fonte e build

A Biblioteca tolera áreas ausentes ou adicionais e mantém as seções disponíveis se a navegação de abas faltar. A fonte Unicode original é preservada no repositório; a compilação embute somente seu recurso compactado com Flate/ASCII85, sem dependência de rede e sem remover glifos. O PDF usa o recurso já comprimido. A build de produção é recusada até homologação independente (`node tools/build.cjs --canal=producao`); a build de inspeção conserva o diagnóstico integral. Consulte `docs/RELATORIO-EVOLUFORCE-CONT12.md`. Reproduza com `npm run build`, `node --test tests/cont12.test.cjs` e `python tools/validar-navegacao-cont12.py` em ambiente com Playwright e Chromium. Não utilize dados reais. A branch `desenvolvimento` é a referência de inspeção.

## CONT13 — Modularização e responsividade

A interface de avaliados tem componentes próprios para editor, perfil, CSV, PDF, filtros e arquivo de trabalho. O armazenamento de ensaio e os casos do diagnóstico estão agrupados por responsabilidade, com fachadas para as importações antigas. A build expande as consultas de layout de `src/interface/layout.cjs`; não abra a folha CSS fonte como distribuição independente. O diagnóstico mantém todos os casos anteriores. Consulte `docs/RELATORIO-EVOLUFORCE-CONT13.md`. Valide com `npm run build`, `node --test tests/cont13.test.cjs` e `python tools/validar-navegacao-cont13.py`. Canal de inspeção, sem dados reais.

## CONT14 — Padronização visual e compatibilidade

O tema escuro tem uma única fonte de tokens em `tools/tema-escuro.css`, aplicada na build aos modos automático e explícito. O perfil, os campos e o menu de ações usam estados/classes explícitos sem depender de `:has()`. Permanecem as regras de prioridade necessárias à ocultação, impressão e movimento reduzido. A navegação dos sete módulos foi preservada. Valide com `npm run build`, `node --test tests/cont14.test.cjs`, `python tools/validar-navegacao-cont14.py` e `python tools/validar-temas-cont14.py` (Playwright Python e Chromium). A comparação com a CONT13 recebe o caminho do HTML anterior como argumento opcional. Consulte `docs/RELATORIO-EVOLUFORCE-CONT14.md`. Canal de inspeção; produção bloqueada.

## CONT15 — Fechamento da modularização e homologação

A listagem renderizada, o backup e a interface de ensaio incremental foram extraídos do coordenador. A sessão e o resgate do banco permanecem sob seu controle. A paginação recalcula a última página, e o backup verifica se a sessão ainda é a mesma após operações assíncronas. Cinco blocos finais de CSS compacto foram consolidados em um; restam cinco ocorrências totais, separadas pela precedência da cascata. A atualização de ensaio do Service Worker aceita versões CONT válidas.

Para reproduzir: `npm ci`, `npm run typecheck`, `npm test`, `npm run check`, `node --expose-gc --max-old-space-size=2400 tools/estresse-publicacao-cont07.cjs 50000`. Os testes Python `tools/validar-navegacao-cont15.py`, `tools/validar-temas-cont15.py` e `tools/validar-nativo-cont15.py` precisam de Playwright Python e Chromium. Crie `evidencias/` antes dos ensaios. O último usa um servidor de loopback e registra bloqueios sem confundi-los com aprovação. Os resultados disponíveis e limites estão em `docs/RELATORIO-EVOLUFORCE-CONT15.md`. A produção permanece bloqueada e a migração definitiva desativada. Não utilize dados reais.

## CONT16 — Canais de distribuição e CSS

`npm run build` gera inspeção em `dist/`; `npm run build:candidato` gera candidato de QA em `dist-candidato/`. Use somente dados fictícios e origens/escopos PWA separados. O candidato tem cadastro em namespace próprio, diagnóstico completo e não disponibiliza os acionadores manuais do piloto. Produção permanece bloqueada. Consulte `docs/RELATORIO-EVOLUFORCE-CONT16.md`. Para reproduzir: `node --test tests/cont16.test.cjs`, `python tools/validar-canais-cont16.py` e `python tools/validar-css-cont16.py caminho/CONT15-TESTE.html`; crie `evidencias/` antes dos ensaios Python com Chromium/Playwright.

## CONT17–20 — Interface profissional

A escala visual foi centralizada; o modo Essencial/Avançado é uma preferência visual em Configurações › Aparência, sem alteração de dados. O Início mostra a próxima ação contextual e indicadores reais. O diagnóstico integral e os sete módulos permanecem em ambos os canais. Consulte `docs/RELATORIO-EVOLUFORCE-CONT20.md`. Testes: `node --test tests/cont20.test.cjs`, `python tools/validar-navegacao-cont20.py`, `python tools/validar-canais-cont20.py`, `python tools/validar-temas-cont20.py` e `python tools/validar-inicio-cont20.py`. Os scripts Python requerem Playwright/Chromium. Produção bloqueada.

## CONT21–26 — Interface e ampliação funcional

Lista e perfil refinados, presets e revisão de pendências, referência anterior informativa, comparações seguras e filtros longitudinais, busca de equipamentos e preferências segmentadas. Diagnóstico e sete módulos preservados. Consulte `docs/RELATORIO-EVOLUFORCE-CONT26.md`. Regressão Node 322/322; diagnóstico 493/493 em cada HTML; homologação nativa e dependências bloqueadas. NO-GO produção. Para reproduzir os testes específicos: `node --test tests/cont26.test.cjs`; para testar o candidato isolado: `npm run build:candidato` e `python tools/validar-candidato-cont26.py`. O teste nativo requer origem segura acessível: `python tools/validar-nativo-candidato-cont26.py`.
