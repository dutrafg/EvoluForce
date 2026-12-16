# EvoluForce F20-r18 — 0.20.17

Base oficial: F20-r17. Revisão de inspeção; uso de dados pessoais reais continua bloqueado. Nenhuma publicação.

## Prioridade P0: conclusão e continuidade entre HTMLs
- O HTML roda em memória; a gravação no histórico da sessão não equivale a persistência entre aberturas.
- A revisão apresenta cada teste iniciado incompleto, identifica campos e etapa, e permite retornar para corrigi-los. A coleta não descarta medidas para forçar conclusão. Duração fixa só é preenchida mediante confirmação expressa do profissional.
- Uma intenção de conclusão durante salvamento automático é enfileirada. A operação de PDF é independente do commit da sessão.
- Novo Arquivo de trabalho em Avaliados e atalho no Início e após conclusão. Exporta todo o snapshot existente, incluindo cadastros, equipamentos, avaliações, rascunhos, preferências de relatórios, identidades e histórico, usando o mesmo envelope autenticado AES-GCM/PBKDF2 da exportação portátil. Não altera a persistência da PWA.
- O seletor nativo, quando disponível, escolhe o destino e confere o conteúdo depois de escrever. Caso contrário, disponibiliza link de download acionado pelo usuário. Não declara o download confirmado: a função Verificar arquivo salvo autentica a cópia e compara com o estado em memória.
- A abertura autentica, valida os vínculos, solicita confirmação antes de substituir uma base em memória e não mescla identidades. A revisão da avaliação concluída conserva a anterior. Não permite importar/exportar durante uma coleta aberta: salve o rascunho e volte ao perfil. Senhas não são persistidas. Nenhum arquivo externo é apagado automaticamente.
- A proteção beforeunload é uma tentativa de aviso, não garantia em navegadores móveis. Salve e verifique o arquivo antes de fechar. Sem Web Crypto, o arquivo cifrado é indisponível; não há exportação insegura em texto aberto.

## SFT
- As 84 colunas do PDF foram convertidas em pares de limites numéricos. A varredura confirma as oito combinações com lacunas/sobreposições documentadas; os números impressos foram preservados. Resultados ambíguos ficam sem categoria e indicam as classes envolvidas. Valor bruto/arredondado explicitado quando distinto.
- Indicador segmentado de cinco níveis, com texto e nível ativo identificável. Não se atribui classificação a resultado inválido. IAFG permanece condicionado aos seis testes classificáveis.

## Evidências
- Node: 148/148 testes executados sem dependências nativas de navegador; zero falhas.
- Diagnóstico síncrono: 426/426 PASS. Auditoria no Node: 431 PASS, zero FAIL, dois BLOCKED (IndexedDB e cadastro nativo); inclui arquivo portátil cifrado com reabertura e revisão sintética. Os quatro ensaios de volume são estatísticos, não prova de armazenamento de 50 mil avaliações completas.
- Chromium em contexto HTML simulado offline: 28/28 verificações, 390×844 escuro e 1366×820 claro; conclusão inválida, correção, classificação, registro no histórico, PDF, atalhos e bloqueio explícito sem Web Crypto.
- TypeScript strict, worker e build determinístico: PASS.
- Navegação real por file:// bloqueada por política do ambiente. A escolha nativa de destino e escrita no Android/Windows, a homologação persistente/IndexedDB, a auditoria de dependências, ESLint e cobertura integral não foram aprovadas nesta revisão. Testes de criptografia foram reais em Node; não constituem teste físico do seletor de pasta.

## Próximas revisões
r19–r30 ainda não executadas. Prioridade: verificar arquivo de trabalho e conclusão no aparelho, preservar cópia externa e avançar de forma incremental no plano anterior, incluindo armazenamento segmentado, recuperação e homologação.
