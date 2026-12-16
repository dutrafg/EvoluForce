# EvoluForce — homologação F05-r06 (0.5.5)

Base exclusiva: F05-r05 (0.5.4), hash SHA-256 registrado no relatório JSON e em `evidencias/homologacao-r06/base.sha256`. Nenhum deploy, nenhuma F06. Uso somente sintético.

## Veredito

**NO-GO integral para F06 e produção.** Os controles críticos nativos não foram executados. Isso não comprova um defeito P0 nem permite afirmar que não há P0.

## Correções e reprodução

- HOM-PWA01 (P1, corrigida em VM): o worker distribuído não recusava redirecionamentos no precache. Reintroduzidos `redirect: error` e `credentials: same-origin`.
- HOM-PWA02 (P1, corrigida em VM): mensagem de ativação aceitava origem não autorizada. Restaurada validação do documento no escopo. A política de recursos e cache agora é compartilhada com o núcleo pelo build, evitando divergência futura.
- Os quatro testes do worker distribuído apresentaram 2 PASS e 2 FAIL antes e 4 PASS depois da correção. Os dois novos testes do cofre verificam bloqueio antes da cifragem e durante CAS já entregue ao disco. Uma gravação já confirmada pode ser recuperada ao reabrir, mas não repopula a sessão bloqueada.
- Os testes da atualização futura usam a versão de ensaio 0.5.6; não é uma distribuição entregue.

## Resultados reexecutados na r06

| Controle | Resultado |
|---|---|
| Diagnóstico interno | 251 PASS, 0 FAIL; mesmos IDs/status da r05 |
| Node, núcleo + cadastro + worker | 31 PASS, 0 FAIL |
| Chromium, modo temporário | 72 PASS, 0 FAIL em 320/360/768/1440 px |
| Tipagem estrita de src e worker gerado | PASS |
| Sintaxe JS | PASS |
| Dois builds, hashes idênticos | PASS |
| Cobertura parcial Node | 83,89% linhas; 88,76% ramificações; 89,53% funções |

Cobertura apenas dos módulos de produção carregados pelo Node, excluindo verificações sintéticas e testes. Não abrange integralmente interface, IndexedDB e worker nativo. Os testes de interface usam origem opaca, sem persistência; UUID injetado somente no ensaio. Web Crypto Node é real; CAS e quota são simulados. Evidências anteriores preservadas, não contabilizadas como aprovação atual.

## Bloqueios

Chromium retornou ERR_BLOCKED_BY_ADMINISTRATOR ao navegar para o servidor de ensaio em porta efêmera. npm ci offline retornou ENOTCACHED e npm ping EAI_AGAIN. ESLint, auditoria atual de dependências, IndexedDB nativo, restauração pelo formulário em origem segura, instalação/atualização/reabertura PWA não homologados. TalkBack/NVDA e hardware físico indisponíveis. Não há autorização de dados pessoais reais.

## Desempenho

Medições sintéticas de 100, 1.000 e 10.000 perfis estão no JSON de qualidade. São ensaios em memória, sem IndexedDB ou hardware físico. A leitura integral de snapshots grandes e a política de retenção e chaves permanecem pendentes para produção.

## Próximo gate

Executar `npm ci`, `npm run check` com navegador Playwright e Chromium compatíveis em ambiente autorizado, `npm run test:core`, e testes físicos conforme `docs/VALIDACAO-EM-DISPOSITIVO.md`. Confirmar especificamente duas abas, reservas após fechar, rollback/quota real, backup pelo formulário, atualização sem perda de cadastro e instalação pelo sistema. A restauração de cópia antiga em um cofre totalmente vazio não conhece exclusões posteriores; não alegar garantia global além da linhagem/reservas disponíveis. A F06 permanece não iniciada.
