# EvoluForce — F05-r07 (0.5.6)

## Escopo e veredito

Base oficial F05-r06 (0.5.5), código-fonte preservado como referência. Revisão corretiva P0–P2 sem iniciar F06. **NO-GO integral**: testes críticos nativos e físicos não executados. Nenhum dado pessoal real ou publicação.

## Alterações

- CAS compara todos os campos do envelope sem serializar toda a cifra novamente; preserva o contrato base64 canônico. Decodificação usa laço de bytes em vez de callback por byte.
- Tratamento de quota excedida sem confirmar cadastro ou perder os snapshots existentes. Testes em protocolo IDB simulado, não motor real.
- Resgate da cópia anterior autenticada a partir da tela de acesso, independente do atual. Exporta cifra sem gravação. Recuperação conservadora em cofre vazio isolado; não substitui registros silenciosamente.
- Troca de senha exige autenticação atual, novo sal, chave e ID do envelope; mantém UUIDs dos avaliados, revisões e reservas. CAS atômico atualiza e descarta snapshot anterior. Bloqueia sessão após sucesso; outras sessões detectam mudança ao atualizar. Não revoga imediatamente dados já abertos em outra aba.
- Retenção local de uma cópia anterior; descarte explícito com confirmação. Não garante apagamento físico; arquivos externos antigos mantêm a senha original.
- Erro de nome vinculado ao campo por aria-describedby, foco e limpeza de credenciais. Novos ensaios de teclado, AX, reflow a 200% e cores forçadas.
- Testes nativos preparados de colisão após reabertura, quota, duas abas, rotação, descarte, backup e recuperação via formulário. Não executados neste ambiente.
- Comando mestre verifica dependências instaladas e acesso ao registro antes de considerar auditoria. Build não passa por comparação de diretórios vazios. Lockfile existente conferido estruturalmente.

## Evidências atuais

255 PASS / 0 FAIL no diagnóstico interno; todos os 251 IDs anteriores mantêm status. 38 PASS / 0 FAIL em Node, incluindo testes de Web Crypto, worker VM, CAS em memória e duplo de protocolo IDB. 72 PASS de interface e 72 PASS de acessibilidade em Chromium com origem opaca e modo temporário (UUID injetado somente pelo ensaio). Tipagem strict, sintaxe e hashes do build reproduzível aprovados. Cobertura dos módulos de produção carregados no Node: 84,39% linhas, 88,39% ramificações, 89,72% funções; não inclui toda a interface/IDB nativo.

Desempenho da última execução em memória: abertura de 100 perfis 10,15 ms; 1.000 68,61 ms; 10.000 650,33 ms. Cifra de 10.000: 418,77 ms. Em r06 foi registrado 1.938,67 ms de abertura; comparação de execuções isoladas, não benchmark controlado ou hardware físico. O cofre ainda é integral, com limite 8 MiB de conteúdo antes da cifra e 10.000 entidades, 50.000 reservas.

## Limitações

Chromium retornou ERR_BLOCKED_BY_ADMINISTRATOR ao navegar para localhost; nenhuma política foi alterada. npm ci offline retornou ENOTCACHED, npm ping EAI_AGAIN, ESLint ausente. Auditoria offline não é evidência atual. TalkBack/NVDA, instalação PWA e hardware físico não disponíveis. Consultar matriz e roteiro de validação. Não contabilizar simulação como homologação nativa.
