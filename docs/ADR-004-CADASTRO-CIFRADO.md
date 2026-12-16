# ADR-004 — unidade de persistência do cadastro F05

## Decisão

A unidade cifrada contém a fundação F04 (IDs, origens, revisões, reservas e excluídos) e os perfis F05. A validação exige correspondência 1:1 de cada perfil a um registro de avaliado com o mesmo ID e revisão. Inclusão, edição, arquivamento e exclusão continuam utilizando `aplicarLote` da F04. A função de cadastro é pura em relação ao disco; o serviço prepara uma cópia, cifra e só atualiza o estado confirmado após compare-and-swap da revisão/envelope no IndexedDB. O envelope anterior é salvo na mesma transação. Não há `localStorage` para perfil, senha ou chave. A chave AES-GCM 256 é não exportável, derivada via PBKDF2-SHA256 (600.000 iterações), com sal aleatório de 16 bytes, IV de 12 bytes e autenticação de metadados com domínio distinto da F04.

## Consequências

O banco de ensaio tem nome estável `evoluforce-f05-cadastro-ensaio-v1`, isolado dos bancos sintéticos F04. O bloqueio descarta referências da sessão e limpa a interface; JavaScript não garante apagamento físico imediato de todas as cópias em memória. A exportação conserva o envelope, a autenticação precede a interpretação e o merge rejeita colisões de identidade, divergência de conteúdo e mistura de linhagens não vazias. Um backup anterior a uma exclusão não pode reativar o ID numa base que conhece a reserva. Em uma base nova e vazia não há como conhecer exclusões posteriores ao backup importado; o operador deve utilizar a cópia mais recente. A estratégia não garante detecção de rollback malicioso de todo o banco fora da aplicação. O snapshot anterior no mesmo banco não substitui backup externo.

## Limitações e pendências

O processamento integral dos perfis favorece atomicidade e simplicidade nesta fase, mas deverá ser medido em hardware alvo e revisto antes de grandes bases. IVs aleatórios e controle de repetição na sessão não são um registro global histórico de IVs entre abas/reaberturas; política de rotação e ciclo de vida de chaves deverão ser revisados na homologação de segurança. A validação nativa do CAS, da reabertura, da quota e das duas abas permanece bloqueada. Uso exclusivamente sintético. Os futuros dados de avaliações exigirão evolução explícita do contrato; não anexar dados clínicos a este esquema sem migração/teste.
