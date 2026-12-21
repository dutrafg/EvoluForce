# EvoluForce 2.0 — beta.2-r76
## Demonstração e consolidação da homologação

Base técnica: R75. Candidata de inspeção, não publicada. 
### Implementação
- HTML DEMO pré-carregado no primeiro acesso a um banco próprio: Ana — Exemplo 01, Bruno — Exemplo 02, Clara — Exemplo 03. Datas das avaliações relativas à data civil local de abertura, três avaliações combinadas concluídas por pessoa, um rascunho de força inferior experimental para Clara, três metas e três compromissos. Dois instrumentos fictícios. Total: 21 registros canônicos, 9 avaliações concluídas e 1 rascunho.
- Cada pessoa possui UUID v4 reservado para a demonstração, distinto das outras; testes e tentativas também têm identificadores únicos. Persistência pelo mesmo repositório AES-GCM e manifesto autenticado. Criação transacional apenas se vazio, sem sobrescrever/duplicar dados. Dados gerados são fictícios e não prescrevem atividade ou classificação clínica.
- HTML DEMO usa IndexedDB e preferências separados da inspeção e da PWA. Exportações manuais/automáticas identificadas com DEMO no nome. Importação de backup contendo IDs dos exemplos bloqueada na interface normal; DEMO recusa backup sem IDs dos exemplos. Um backup de demonstração editado pode entrar em conflito com a amostra pré-carregada de outra data; não sobrescrevemos divergências. Não usar a demonstração para pessoas reais.
- O HTML de inspeção normal não semeia registros e mantém o banco de inspeção anterior.
- Novo botão Ajustes → Dados e backup → Conferir integridade do armazenamento. Autentica registros e manifesto do cofre atual, sem gravar ou exportar dados. Falhas recebem aviso e evento técnico de código fixo; erro não sugere apagar dados.
- Teste de amostra, identidade, ausência de duplicação, séries compatíveis e isolamento de backup. Teste de navegação, PDFs, gráficos, metas, agenda, persistência e verificação do cofre com 3 exemplos. PWA mantém semeadura desativada.

## Tratamento das pendências R75
| Pendência externa | Evidência interna disponível | O que falta para fechar |
|---|---|---|
| Validação científica independente | Contratos, unidades, limites, séries compatíveis e bloqueios de classificação executados. | Revisão por profissional independente com referências autorizadas. |
| Balança de suspensão | Cadastro, seleção, leituras de visor e rascunho recarregado; bloqueio de conclusão preservado. | Identificar aparelho real e validar fisicamente calibração/método. |
| Pasta externa e autorização | OPFS real, escrita/fechamento/leitura/SHA-256; cenários com seletor injetado, recusa e fallback. | Teste do seletor nativo e autorização no Android/Windows real. |
| Quota física/memória | 100–50.000 registros, cota simulada, rollback IndexedDB real por DataError, medição de heap apenas indicativa. | Ambiente Chromium ignorou quota imposta via CDP. Testar quota/disco realmente limitados sem comprometer dados; não preencher disco do usuário. |
| Instalação e offline no dispositivo | Service Worker, reabertura offline, atualização controlada e preservação dos dados em Chromium. | Instalar e reabrir no Android/Windows físicos com dados fictícios. HTML não é instalável. |
| Privacidade/distribuição | Dados cifrados localmente, exportação individual, isolamento DEMO, logs sem texto livre; recuperação sem senha remota. | Revisão independente sobre privacidade, retenção e direitos de uso das referências antes de distribuição. |
| Auditoria independente | Testes internos de segurança, integridade, acessibilidade automatizada e regressão. | Auditor independente e testes manuais com tecnologias assistivas. |

### Roteiro de homologação presencial (dados fictícios)
1. Na distribuição PWA de teste por HTTPS, instalar pelo navegador. Registrar dispositivo, navegador, revisão e resultado; não usar o HTML DEMO para testar instalação.
2. Criar cadastro, salvar rascunho, fechar totalmente, ativar modo avião e reabrir PWA. Conferir rascunho e revisão; voltar online, exportar e verificar backup; repetir atualização manual.
3. Selecionar pasta de teste vazia, conferir recusa e concessão; exportar PDF/backup e abrir o arquivo fora da PWA. Conferir arquivo com senha; revogar acesso e usar download alternativo.
4. Testar espaço limitado apenas em perfil/ambiente descartável, com backup verificado, usando restrição controlada; não encher armazenamento real. Conferir que falha não é anunciada como sucesso e que os dados prévios permanecem íntegros.
5. Medir/calibrar os instrumentos com profissional responsável, registrar modelo e edição verdadeiros. Não concluir força inferior experimental nem ativar normas sem validação científica.
6. Testar teclado, leitor de tela e zoom, inclusive formulários, notificações, calendário e PDF. Submeter evidências à revisão independente.
7. Avaliar política de uso, acesso, retenção, dados pessoais e permissões de distribuição com responsáveis qualificados. Manter candidata até decisão documentada.

## Resultados finais
- ESLint, TypeScript strict, sintaxe, build determinístico: aprovados. Testes Node: 173/173. Suítes Chromium: 28/28 encerradas com código zero (inclusive teste DEMO e inspeção em um mesmo perfil; recusa de importação indevida nos dois sentidos). As verificações nativas de quota foram explicitamente BLOQUEADO; o cenário de rollback real por DataError foi aprovado.
- Central em modo auditoria: 162 verificações, 154 PASS, 0 FAIL, 1 WARN (estimativa de heap não padronizada), 7 BLOQUEADO (homologações externas). Modos rápido e completo e cancelamentos também conferidos. Nenhuma pendência externa foi declarada concluída sem evidência.
- Estresse: 100, 1.000, 10.000, 50.000 registros restaurados e reabertos. No maior cenário: 6,821 s para restaurar e 2,781 s para reabrir, apenas neste ambiente. Cota física não foi imposta pelo Chromium.
- Build repetido e hashes idênticos. Os dois HTMLs foram produzidos do mesmo bundle; dados de demonstração ativados somente pelo marcador do HTML específico.
- Candidata técnica entregue para inspeção. Main não alterada. Não há garantia de ausência absoluta de bugs.
