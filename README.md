# EvoluForce 2.0 — beta.2-r78

Reconstrução independente, evolução incremental da alpha.1. Estado: candidata técnica para inspeção com dados fictícios. **NO-GO para produção** até as validações científicas, de dispositivo e profissional.

## Executar

Node.js 24 recomendado para ferramentas de desenvolvimento. O produto não possui dependências npm de produção.
```sh
npm ci --ignore-scripts
npm run check
python3 -m http.server 8080 --directory dist
```
Abra http://localhost:8080; use apenas dados sintéticos. O build gera a PWA em dist. Não edite o HTML/CSS/JS gerados; altere src e public.

## Qualidade

- npm run lint: ESLint e verificação sintática.
- npm run typecheck: TypeScript strict, checkJs de módulos-fonte e scripts.
- npm test: unidade, contratos, adaptador IndexedDB simulado.
- npm run test:browser: Chromium real, fluxo de interface e axe.
- npm run test:autosave: salvamento automático e recuperação do último commit válido.
- npm run test:pendencias: novas edições, integridade, SFT experimental, elegibilidade da PWA e offline.
- npm run test:revisao: descarte de rascunho, exportação de diagnóstico e foco.
- npm run test:bilateral: comparação de preensão e PDF.
- npm run test:muscular: fluxo muscular e acessibilidade no Chromium.
- npm run test:stress: IndexedDB nativo cifrado, 100/1.000/10.000/50.000 registros, merge, transações.
- npm run test:pwa: atualização controlada, preservação do cadastro.
- npm audit: dependências de desenvolvimento.
- Evidências atuais: evidencias/beta2-r78 e evidencias/beta2-r78-local (candidata). Gerações anteriores preservadas.
- Para os testes Python, instale Playwright compatível e seu Chromium. Em Linux, a dependência de desenvolvimento @sparticuz/chromium fornece um binário isolado; para utilizá-lo, exporte CHROMIUM_PATH com a saída de `node -e 'import("@sparticuz/chromium").then(m=>m.default.executablePath()).then(console.log)'`. Não integre esse binário no pacote PWA.

## Entrada direta (beta.2-r21)

O aplicativo abre sem senha. Se já existir um cofre com senha, a senha anterior será solicitada uma única vez para migração autenticada. Backups externos continuam cifrados com senha própria. A chave AES local não exportável é guardada no mesmo perfil do navegador; a entrada direta não protege contra terceiros com acesso a esse perfil. Proteja o dispositivo com bloqueio de tela. Consulte [R21](docs/BETA2-R21.md).

## Revisão beta.2-r78

Congelamento de funcionalidades: correções de sinalização experimental e ordem das dependências de CI; nenhuma classificação nova. Ver [R78](docs/BETA2-R78-LOCAL.md) e [homologação externa](docs/HOMOLOGACAO-EXTERNA-R78.md).

## Revisão beta.2-r77

Conclusão de avaliação completa habilitada com medidas válidas dos três componentes. Leitura inferior experimental, sem classificação normativa. Ver [R77](docs/BETA2-R77.md).

## Revisão beta.2-r76

Ver [R76: demonstração isolada e homologação](docs/BETA2-R76.md). Para gerar os exemplos: `node scripts/build-inspecao.cjs ../EvoluForce-demo.html --demo`. O HTML normal e a PWA não criam exemplos.

## Revisões beta.2-r63–r75

Ver [Consolidação R75](docs/BETA2-R63-R75.md). Agenda e metas são registros cifrados vinculados por UUID, com backup completo e individual. Versões antigas não reconhecem esses novos tipos: não faça downgrade depois de gravá-los.

## Revisão beta.2-r62

Ver [Navegação superior e limpeza CSS](docs/BETA2-R62.md). Teste responsivo: `python3 test/navegacao_r62_browser.py`.

## Revisão beta.2-r61

Ver [Auditoria e consolidação R61](docs/BETA2-R61.md).

## Revisões beta.2-r46–r60

Ver [Consolidação R60](docs/BETA2-R46-R60.md), com matriz de revisão, testes e limites de homologação.

## Revisões beta.2-r34–r45

Ver [Consolidação R45](docs/BETA2-R34-R45.md). A inspeção local parte da R33 recuperada do HTML entregue, sobre a base R30.

## Revisões beta.2-r11–r20

Ver [registro de alterações e homologação](docs/BETA2-R11-R20.md). A nova avaliação pode começar pelo seletor de pessoa, com modo guiado opcional. A Central de Diagnóstico apresenta somente totais, duração e exportação JSON.

## Navegação

Cinco destinos: Início, Avaliados, Resultados, Relatórios e Ajustes. O HTML de inspeção não é instalável; a PWA gerada em dist é a distribuição instalável em origem adequada.

## Limitações conhecidas

- Preensão EH101: leitura do visor em kg, sem conversão, sem classificação normativa. Balança suspensa 200 kg: registro experimental do visor pode ser concluído com contexto e valores válidos; não certifica equipamento ou método e não habilita classificação normativa.
- SFT: classificação histórica experimental optativa (cadeira e agilidade; demais testes sem classe por divergência de unidades/carga), oito exceções preservadas; sem validação científica (HOM21 e HOM34).
- PWA testada em Chromium desktop automatizado; elegibilidade CDP sem erros, painel de instalação e persistência, mas não homologada como instalada em Android ou Windows reais.
- A imposição de quota pelo CDP não foi respeitada pelo navegador headless. Há proteção estimada e rollback nativo comprovado; não é ensaio de disco físico esgotado.
- Acessibilidade axe é automática, não substitui leitor de tela, testes manuais de teclado e auditoria integral.
- Backups mesclam apenas registros novos e ignoram idênticos, bloqueando toda divergência. Cópia prévia cifrada e conferência após gravação. Sem mescla automática de identidades divergentes.
- A revisão cria sessão independente ligada à anterior; sessões superadas, anuladas e descartadas não entram na evolução. Descartar revisão preserva a anterior ativa e permite nova revisão. Backups da alpha.6 com descarte exigem alpha.6 ou posterior; beta.1 retém novas edições de equipamento e referências SFT opcionais, use leitor beta.1.
- Rascunhos válidos são persistidos automaticamente após pausa na edição ou ação explícita de salvar; alterações ainda não salvas recebem aviso antes de sair. Nenhuma garantia contra encerramento abrupto antes de salvar.
- A segurança não protege contra dispositivo comprometido, perda da senha ou limpeza integral do navegador.
- CI da R77 falhou por falta do pdftotext no teste muscular; a R78 local instala a dependência antes das suítes. CI remoto da R78 deve ser conferido após a publicação autorizada. Auditoria profissional e científica pendentes.

O HTML de inspeção é distribuído separadamente do build PWA; consulte a documentação da revisão atual. Não faça downgrade para uma versão que não aceita avaliações de força inferior concluídas (antes da R77).

## Central de diagnóstico r30

A central usa somente registros sintéticos e bancos IndexedDB temporários com UUID exclusivo; os bancos, conexões e diretórios OPFS do teste são removidos ao fim. Não lê o cofre de produção nem solicita acesso à pasta pessoal. Rápido: contratos e ambiente; Completo: persistência, recuperação, concorrência, autosave, histórico, backup e PDF; Auditoria: acrescenta identidade/esquema e gravação/reabertura nativas de 100, 1.000, 10.000 e 50.000 registros. Cancelamento cooperativo: a operação atômica já iniciada termina antes da limpeza; casos pendentes recebem NAO_EXECUTADO. O JSON distingue PASS, FAIL, WARN, BLOQUEADO e NAO_EXECUTADO, natureza, módulo, tempo e métricas. Não inclui UUID de pessoa, resultados individuais, senha ou caminhos escolhidos. Heap e quota são estimativas do navegador, não memória total/disco físico. O renderizador PDF HOM35 e fonte incorporada são idênticos à r15; a composição recebe os campos profissionais opcionais.

Teste da central: `python3 test/diagnostico_browser.py` após `npm run build`; usa Chromium real, exporta os modos, verifica cancelamento e ausência de alteração no cofre do ambiente de teste.

## Consolidação beta.2-r22–r30

Consulte [R22–R30](docs/BETA2-R22-R30.md). Pesquisa paginada, consulta individual com projeção leve para contagens, coleta guiada revisada, proteção contra exportações tardias, correção de detecção de atualização PWA e sete cenários adicionais de diagnóstico (53/111/119 verificações).

### beta.2-r79 — equipamento opcional na coleta muscular

Base: main R78 (commit 526da90111e4443551fa6ec50db6b135b3ccac20). 
- A seleção por teste aceita o tipo real do instrumento, independentemente de marca.
- Registro manual explícito usa identificação e snapshot nulos, sem UUID fictício.
- Mantém protocolos específicos e suas faixas; outros modelos não herdam limites do EH101.
- Leituras manuais não recebem classificação normativa nem comparação entre instrumentos não identificados.
- Ajuste da empunhadura não é obrigatório sem instrumento; posição, contexto inferior e tentativa válida continuam exigidos.
- Diagnóstico: D-R79-01/02. Teste de navegador: `CHROMIUM_PATH=/caminho/chromium python test/equipamento_r79_browser.py`.
- A distribuição HTML é separada da PWA publicada.

### beta.2-r90 — consolidação da auditoria R78 e regressões R79

Base oficial: main `6ad9db4d50b86b9c6ff541f38ccdf091710d78ad`.
- R80: avaliação manual sem cadastrar instrumento, troca de instrumento em rascunho
  ou revisão sem perder os UUIDs de teste e tentativa; arquivamento congela rascunhos
  e reativação permite retomar. Edição concluída cria uma revisão auditável.
- R81–R84: validação local, CSV tabular e individual, visualização de relatório por
  seções, agenda e metas, releitura autenticada sem descartar o formulário em
  conflito entre abas. A edição concorrente do mesmo registro continua recusada.
- R85–R87: melhorias de rótulos, alvos de toque, cabeçalhos, gráficos e ajustes.
  IDs técnicos permanecem disponíveis em detalhes e rastreabilidade; senhas de
  backups independentes não são compartilhadas; mantém-se a opção Todos os ajustes.
- R88–R90: três verificações adicionais no diagnóstico (CSV, troca de
  instrumento/arquivamento e releitura concorrente), teste Chromium da edição,
  TypeScript estrito, lint, testes de contrato e build determinístico.
- Medidas sem instrumento identificado permanecem brutas e sem classificação
  normativa. Posição e contexto da força inferior continuam exigidos; isso não
  constitui validação científica. A edição de avaliação concluída exige motivo.
- A homologação física em Android/Windows e dos instrumentos, bem como
  validações independentes e legais, continuam fora dos testes automatizados.

### R94 (candidata)
Estatística de treinamento integrada, separada de avaliação muscular. Consulte docs/EVOLUFORCE-R94-ESTATISTICA.md. Não publicada na main.
