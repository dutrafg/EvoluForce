# EvoluForce — F20-r50 (0.20.49)

Base exclusiva: R47 (0.20.46). R48–R50 consolidadas. Somente dados fictícios; nenhuma publicação em produção. Não houve alteração no cofre ativo.

## Entregas e limites

| Revisão | Implementação | Estado |
|---|---|---|
| R48 | Cifra AES-GCM por entidade com chave PBKDF2-SHA256 de 600 mil iterações; índice cifrado autentica hash, identidade, ordem e revisão; reaproveitamento de registros inalterados; adaptador IndexedDB isolado com CAS e gravação de linhas/índice na mesma transação. | Implementado em sandbox; testes de criptografia reais em Node e protocolo CAS simulado. IDB nativo bloqueado. |
| R49 | Importação autenticada de arquivo legado para destino vazio com senha própria; exportação autenticada e recuperação para banco novo; bloqueio de outra linhagem e regressão de reservas/exclusões; proteção contra conflito de revisão. | Implementado e testado em memória; migração da UI e banco ativo desativada. |
| R50 | Oito testes novos, dois casos puros de diagnóstico, regressão dos 33 arquivos Node sem Playwright, compilação e estresse de 100/1.000 sessões. | PASS no escopo executado. Não encerra homologação de produção. |

### Arquitetura e segurança

O novo módulo usa chaves de linhas opacas. Nenhuma informação clínica ou nome é armazenada em claro na geração; tamanho, quantidade de registros, revisão e identidade aleatória do cofre ainda são metadados observáveis. O índice autenticado detecta ausência, duplicação e alterações de linhas. O CAS compara a geração completa anteriormente autenticada, inclusive o conteúdo das linhas, antes de gravar. A publicação remove as linhas substituídas ou excluídas e grava apenas as novas mais o índice. O ensaio ainda lê e valida a coleção inteira, inclusive no CAS; não é uma arquitetura de leitura incremental de baixa memória. A fundação inteira é uma linha, e tanto ela quanto o índice estão limitados a 24 MiB por item. O limite global de cifra continua explícito. Não existe proteção contra rollback integral do banco entre reinícios nem apagamento físico garantido. Backups externos continuam recuperáveis e devem ser gerenciados pelo titular.

A recuperação cria um destino vazio, com nova identidade criptográfica, sem modificar a fonte. A migração de arquivo portátil usa o leitor legado autenticado e valida o cadastro; não migra um banco real automaticamente. O adaptador IDB não está conectado à interface. O cofre ativo mantém seu limite de 24 MiB. Não usar dados reais.

## Evidências desta revisão

- Diagnóstico interno: 469 PASS, 0 FAIL (dois casos puros novos; não comprova IndexedDB).
- Node v22.16.0: 237 PASS, 0 FAIL, 0 ignorados, oito novos testes. Executados todos os arquivos de teste sem dependência de Playwright. Testes criptográficos usam Web Crypto; CAS/rollback em memória simulam o contrato, não o motor de armazenamento do navegador.
- TypeScript 5.8.3 instalado no ambiente e validação do worker: PASS. Versão de TS declarada no lockfile não foi reinstalada. Dois builds produziram hashes SHA-256 idênticos.
- Ensaio de 100 sessões/200 avaliações: 302 linhas, 2 recifradas, 300 reutilizadas; pico RSS 59 MiB; PASS. Ensaio de 1.000 sessões/2.000 avaliações: 3.002 linhas, 2 recifradas, 3.000 reutilizadas; pico RSS 156 MiB; PASS. O índice também foi recifrado nos dois ensaios. A integridade foi conferida por SHA-256 dos cadastros normalizados, após decifragem. Medidas Node, não celular. 10 mil/50 mil sessões não executadas no novo formato.
- Chromium nativo: BLOCKED (ERR_BLOCKED_BY_ADMINISTRATOR), mesmo após servidor local confirmado na porta 8765. O roteiro de ensaio nativo acompanha o fonte e não teve execução das asserções. As nove suítes Playwright anteriores não foram repetidas.
- Registro npm: BLOCKED (EAI_AGAIN). Auditoria de vulnerabilidades, lint com dependências do lockfile e cobertura integral não foram homologados.

## Matriz residual

| Grupo | Estado | Requisito restante |
|---|---|---|
| P0-01 | Parcial | Homologar IDB incremental em origem segura, quota, interrupções, grandes volumes, uso de memória e migração/integração ao serviço ativo. |
| P0-02 | Parcial | Homologar senha e privacidade, retenção, LGPD e instrumentos; política de rollback e backups externos. |
| P1-03 | Parcial | Salvamento/concorrência/recuperação nativos e integração do novo repositório. |
| P1-04 | Parcial | Imagens/downloads nativos. |
| P1-05 | Pendente | Instalação/atualização/offline PWA. |
| P1-06 | Pendente | Validação científica independente. |
| P1-07 | Parcial | Auditoria de dependências, lint, cobertura nativa. |
| P2-08 | Parcial | Acessibilidade/cronômetros em dispositivos reais. |
| P2-09 | Parcial | Glifos Unicode reais e impressão. |
| P2-10 | Parcial | Consolidação CSS e regressão visual/exportações. |

**GO para inspeção sintética; NO-GO para produção.** Nenhum grupo foi integralmente encerrado; esta revisão entrega um avanço estrutural testado isoladamente, não ativa o armazenamento experimental. O HTML continua com a funcionalidade de armazenamento anterior.
