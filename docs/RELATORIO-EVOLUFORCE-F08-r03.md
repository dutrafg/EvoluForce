# EvoluForce F08-r03 · 0.8.2 · Inspeção da Nova Avaliação

Entrega parcial das rodadas HOM01–HOM08, construída a partir da F08-r02. A aprovação é restrita aos ensaios sintéticos executados. O marco integral F01–F15 segue pendente. A distribuição é privada, sem publicação.

No **Perfil Unificado**, abra o avaliado e selecione **Nova avaliação física**. A sessão oferece Dados, Objetivos, Perimetria, Adipometria, Bioimpedância e Revisão. Em Dados, selecione as etapas de coleta. Os campos pertencem ao mesmo UUID de sessão. A gravação mantém os métodos em registros separados e confirma ambos em conjunto. Em modo persistente, o cofre cifrado também armazena os rascunhos. Em modo temporário, o navegador mantém os registros desta sessão em memória.

## Verificação

| Controle | F08-r02 reproduzida | F08-r03 |
|---|---:|---:|
| Diagnóstico interno | 354 PASS | 361 PASS |
| Núcleo e navegador | 58 PASS no núcleo. O ensaio completo inicial registrou uma falha no cenário de configuração da quota. | 64 PASS, 0 FAIL, incluindo a quota isolada e a sessão unificada |
| Interface e acessibilidade | 447 PASS | 447 PASS |
| Domínio científico | — | 100% das linhas e 94,42% das ramificações |
| Armazenamento | — | 99,29% das linhas |
| npm audit | — | 0 vulnerabilidades reportadas na execução |
| Build | Conteúdo idêntico à distribuição oficial comparada | Repetição com hashes idênticos |
| PWA | Reabertura offline e atualização exercitadas | Worker, reabertura offline e atualização exercitados. Instalação nativa bloqueada pelo navegador disponível |

A quota do cofre é verificada em um contexto novo, com a quota simulada pelo protocolo do Chromium antes de abrir o IndexedDB. O teste usa a implementação nativa do banco e confirma os dois snapshots após a recusa. O ensaio da Nova Avaliação verifica recuperação de rascunho após recarga, conclusão dos dois métodos e isolamento entre homônimos. A suíte também verifica exportação e importação do snapshot novo, incluindo uma anulação individual. Estresse realizado com 100, 1.000, 10.000 e 50.000 rascunhos. O último conjunto excedeu o limite de serialização antes da cifragem.

A interface de referência do EvoluFísico2 foi consultada em leitura. O fluxo observado reaproveita a seleção do aluno e mantém navegação progressiva por etapas. O EvoluForce separa visualmente Adipometria e Bioimpedância e usa os contratos do próprio aplicativo. A pesquisa inicial de força consta no catálogo científico. A balança de suspensão ainda exige documentação e qualificação próprias.

## Reprodução

- `npm ci`
- `CHROMIUM_PATH=/caminho/do/chromium npm run check`
- `node tools/estresse-sessoes.cjs`

No HTML autônomo, use o modo de ensaio com registros fictícios. No pacote PWA, disponibilize os arquivos em uma origem de teste segura. O ZIP de fonte inclui arquitetura, matriz, referências e histórico de mudanças. O veredito do comando mestre permanece restrito enquanto a instalação nativa estiver bloqueada.
