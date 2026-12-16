# EvoluForce F20-r34 — 0.20.33 — Correções P1

Base: ZIP F20-r33 fornecido na conversa. Nenhuma publicação, alteração de dados reais ou ativação da migração experimental P0. Canal de inspeção.

## P1-03 — Salvamento, concorrência e recuperação (parcial)
- Gravação direta de arquivo de trabalho somente declara a base salva se os bytes relidos correspondem ao arquivo produzido **e** o snapshot atual coincide com o snapshot exportado, na mesma sessão, sem avaliação aberta. A cópia de uma revisão anterior não confirma a nova base.
- Regressões do serviço CAS, quota simulada, reabertura, backup e rascunhos aprovadas na suíte Node. Não foi alterado o formato de persistência, nem implementada fusão automática de edições concorrentes.
- Pendente: CAS multiaba nativo, quota real, seleção de pasta, interrupções e reabertura em Android/Windows. O guard de gravação direta ainda exige exercício nativo.

## P1-04 — Imagens e downloads (parcial)
- Novo módulo imagem-local: aceita cabeçalhos PNG/JPEG com dimensões válidas, limita a decodificação a 16 milhões de pixels, além do limite prévio de 2 MB. Confere novamente as dimensões após decodificação. O navegador continua responsável por validar o arquivo completo. Fallback de imagem e cancelamento por geração preservados.
- Novo módulo download-local: centraliza downloads automáticos de PDF de análise, JSON de diagnóstico e backup sintético. Anexa link ao documento, remove o elemento e mantém URL independente por 120 s; falha síncrona revoga imediatamente. Não garante download físico, nem modifica a revogação de links manuais quando a sessão é encerrada.
- Testes sintéticos de PNG/JPEG, truncamento, dimensões, exportações consecutivas e exceções aprovados. Pendente: leitura real em Safari/WebView/Android, download demorado e confirmação física.

## P1-05 — PWA (parcial)
- Ativação e recarga manuais impedidas enquanto avaliação está aberta, cadastro está em edição, operação está em curso ou arquivo temporário não foi confirmado. Não há recarga automática.
- Teste de controlador simulado e regressões do worker em VM aprovados. Não garante coordenação de outras abas ou proteção de todos os editores não persistidos.
- Pendente: instalação, atualização, cache offline, IndexedDB, suspensão e retomada nativos.

## P1-06 — Validação científica (parcial)
- Classificação SFT recusa contagem negativa/fracionária, distância negativa de caminhada, tempo de agilidade não positivo e alcance fora do contrato. Os limites são os mesmos controles de domínio existentes, não critérios clínicos novos.
- Tabelas originais mantidas. Auditoria das 84 colunas e das lacunas/sobreposições documentadas aprovada; nenhum intervalo inventado. Testes de idade, sexo, tentativas interrompidas e carga de referência preservados.
- Pendente: revisão científica independente da referência e validação profissional de instrumentos, protocolos e aplicabilidade populacional. Não atribuir classificação a intervalos ambíguos.

## P1-07 — Engenharia (parcial)
- Módulos locais separados, comentários PT-BR, nove testes novos e seis casos novos de diagnóstico.
- Regressão Node sem Playwright: 183/183, incluindo nove testes novos. Diagnóstico 446/446. TypeScript global `tsc --noEmit` e checagem do worker aprovados. Sintaxe dos arquivos CJS verificada. Build concluído.
- Cobertura exploratória Node disponível em evidencias/cobertura-node-r34.log; total agregado inclui arquivos de teste e não equivale à cobertura integral de produção. As nove suítes que importam Playwright foram excluídas da execução Node.
- Chromium nativo: ERR_BLOCKED_BY_ADMINISTRATOR ao abrir HTML. Registro npm: EAI_AGAIN. Dependências locais de desenvolvimento ausentes; ESLint e auditoria atualizada não executados. A resposta do npm audit offline NÃO comprova ausência de vulnerabilidades. Não foram alteradas dependências para contornar a limitação.

## Veredito
NO-GO. Cinco grupos P1 trabalhados, todos ainda parcialmente abertos; P0 (2) e P2 (3) permanecem abertas. Não usar dados pessoais reais até homologação e revisão de segurança. Os ensaios executados usam dados sintéticos. Evidências r34 no ZIP fonte; logs antigos referem-se a outras revisões, não homologam r34.
