# EvoluForce — F20-r47 (0.20.46)

Base: R42 (0.20.41). Rodadas R43–R47 consolidadas em uma única distribuição de inspeção; não foram gerados releases intermediários nem publicado código em produção. Somente dados sintéticos nos testes.

## Revisões realizadas

| Revisão | Alterações efetivamente implementadas | Situação |
|---|---|---|
| R43 | Planejador isolado de delta de entidades (`delta-ensaio.cjs`): valida ambos os snapshots, compara perfis, avaliações, equipamentos e sessões por ID e conteúdo; detecta inclusões, mudanças e exclusões, incluindo alterações da fundação/reservas. | Parcial: ainda não cifra por entidade, não aplica transações incrementais em IndexedDB, não migra a base ativa. |
| R44 | Proteção opcional por senha no cadastro local. Rotação atômica da chave e remoção da credencial automática e do histórico local anterior. Abertura explícita por senha, botão de bloqueio, confirmação de senha e aviso de perda do histórico. Senha incorreta não cria nova base. | Implementado e testado no serviço com Web Crypto e protocolo IDB simulado; UI e navegador real pendentes. Não é autenticação multiusuário ou comprovação de conformidade LGPD. |
| R45 | Quebra de linhas por unidades de caracteres Unicode originais; marcação PDF `/ActualText` em UTF-16BE para texto substituído na apresentação WinAnsi. Extração original conferida com `pdftotext`; render sintético inspecionado. | Parcial: fontes continuam WinAnsi; glifos não suportados ficam representados por códigos explícitos, sem suporte visual integral a Unicode. |
| R46 | Remoção da regra anterior redundante de movimento reduzido, mantendo a regra final de desativação de animações/transições. CSS responsivo para a proteção do cadastro, sem alterar as paletas. | Parcial: não é consolidação integral do CSS; regressão visual e acessibilidade nativas pendentes. |
| R47 | Ampliação do diagnóstico com dois casos puros, regressão Node, checagem de tipos, build repetido, tentativa de ensaio nativo e registro npm. | Aprovado no escopo executado. Homologação de produção não aprovada. |

### Como testar a proteção

Na origem segura HTTP local/HTTPS em que o cadastro persistente estiver disponível, abra Avaliados > Proteção do cadastro local, escolha e confirme senha (mínimo de 12 caracteres), confirme a rotação. O cadastro será bloqueado. Abra com a senha definida. Não use dados reais nesta distribuição. Exporte backup portátil antes de trocar a senha; não existe recuperação automática de senha. As cópias externas antigas não são apagadas pela troca e continuam usando as suas senhas. O modo HTML com arquivo de trabalho permanece independente e não recebe a proteção do banco local. O acesso automático continua padrão até ativação explícita. Um atacante com acesso ao perfil do navegador ou código malicioso durante uma sessão desbloqueada não está coberto por essa proteção.

## Evidências

- Diagnóstico interno: 467 PASS, 0 FAIL (465 anteriores + 2). Escopo de funções puras, não comprovação de armazenamento real.
- Node: 229 PASS, 0 FAIL, 0 ignorados; 32 arquivos de teste sem dependência Playwright (35 + 56 + 28 + 53 + 57). A primeira execução do grupo 1 foi interrompida; suas duas partes completas substituem esse resultado, sem dupla contagem. O primeiro teste de delta falhou por fixture incompleta e foi corrigido; os logs finais completos comprovam a regressão.
- Sete novos testes (cinco no arquivo de auditoria, dois de integração de proteção).
- TypeScript e worker: PASS. Build em duas execuções com hashes idênticos. PDF sintético: texto original extraído, render A4 com fallback visual explícito.
- Testes nativos: BLOCKED, Chromium retornou `ERR_BLOCKED_BY_ADMINISTRATOR` ao tentar a origem local. Nove suítes Playwright não foram executadas integralmente. Registro npm: BLOCKED por falha DNS `EAI_AGAIN`. Lint de projeto e auditoria atual de vulnerabilidades não homologados. Testes de estresse de 10 mil e 50 mil sessões não repetidos nesta versão. Não extrapolar resultados da R40.

## Pendências residuais

| Grupo | Estado | Próximo requisito verificável |
|---|---|---|
| P0-01 | Parcial | Persistência incremental cifrada por entidade e índice autenticado, migração reversível, testes reais de quota e recuperação; o cofre ativo mantém 24 MiB. |
| P0-02 | Parcial | Homologar proteção por senha, políticas de retenção e arquivos externos, rollback entre reinícios e LGPD/qualificação dos instrumentos. |
| P1-03 | Parcial | Concorrência, salvamento e recuperação reais. |
| P1-04 | Parcial | Imagens e downloads nativos. |
| P1-05 | Pendente | Instalação, atualização e offline da PWA. |
| P1-06 | Pendente | Revisão científica independente dos protocolos. |
| P1-07 | Parcial | Dependências, lint e cobertura nativa. |
| P2-08 | Parcial | Acessibilidade e cronômetros em dispositivos reais. |
| P2-09 | Parcial | Glifos Unicode reais no PDF e impressão física. |
| P2-10 | Parcial | Consolidação CSS e regressão visual/exportações completas. |

Veredito: GO para inspeção com dados fictícios; NO-GO para produção. Nenhum grupo residual foi fechado integralmente por esta revisão. Não há implantação da arquitetura incremental no banco ativo.
