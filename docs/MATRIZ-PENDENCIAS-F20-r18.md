# Pendências F20-r18 (0.20.17)

Preservar todos os controles da matriz r12, sem reintroduzir as etapas removidas na r11.

| ID | Estado |
|---|---|
| P0-01 | BLOCKED — qualificação dos equipamentos e protocolos reais (SFT/Cooper incluídos). |
| P0-02 | BLOCKED — política de retenção, privacidade e proteção de acesso. |
| P1-01 | BLOCKED — homologação nativa, instalação e atualização PWA Android/Windows. Chromium recusou localhost. |
| P1-02 | PARCIAL — 356 verificações Chromium da r16; leitores de tela e impressão física pendentes. |
| P1-03 | BLOCKED — validação científica independente. |
| P1-04 | PARCIAL — gerenciamento de rascunhos; expiração e homologação persistente. |
| P1-05 | PARCIAL — exportação integral por sessão e reexportação pelo histórico aprovadas em HTML temporário; validação persistente e revisão dos demais relatórios continuam. |
| P1-06 | PARCIAL — diagnóstico interno 422; diagnóstico operacional e ensaios nativos pendentes. |
| P1-07 | PARCIAL — B1 corrigido no código e DOM; consultar/exportar versões cifradas em origem persistente e confirmar demais diálogos que alteram dados. |
| P2-01 | PARCIAL — regressão direcionada 28/28, repetição ampla interrompida; ESLint, cobertura integral e auditoria de dependências não reexecutados. |
| P2-02 | BLOCKED — armazenamento segmentado e 50 mil sessões completas. |
| P2-03 | BLOCKED — auditoria independente de segurança e privacidade. |
| P2-04 | PARCIAL — histórico, gráficos, mapa, trilha, cartões técnicos, estados e identidade aprimorados; consolidação global CSS, agrupamento estrutural de configurações, prévia com logotipo e diferença bilateral visual ainda pendentes. |
| P3-01 | FORA DO NOVO ESCOPO — questionários retirados da nova coleta; histórico preservado. |

Não liberar dados pessoais reais nem produção. Itens de homologação não equivalem a bugs reproduzidos.

R14: coleta bilateral e SFT reordenado, sem exclusão de registros históricos. PDF integral aprovado em ensaio sintético; homologação científica e física permanece bloqueada.

R17: classificação SFT e IAFG conforme documento enviado, preservando lacunas e sobreposições. Validação científica externa da norma e uso real continuam bloqueados. PDF com painel de recuperação manual testado em Chromium sintético; confirmar no Android do usuário.

## r18 — prioridade de salvamento
| Controle | Estado |
|---|---|
| Conclusão após corrigir duração/teste incompleto | PASS em ensaio HTML sintético |
| Cifragem, reabertura e revisão preservando IDs | PASS em Node/Web Crypto |
| Arquivo de trabalho em pasta escolhida / download e reabertura no dispositivo | BLOCKED — origem file:// recusada neste ambiente; precisa de ensaio físico |
| Autossalvamento concorrente | Correção implementada; ensaio persistente nativo pendente |
| Normas SFT | 84 colunas, oito exceções documentadas; integridade PASS, validação científica independente BLOCKED |
| Regressão atual | 148 Node, 426 verificações internas, 28 interface PASS; suíte nativa npm, ESLint e cobertura integral pendentes |
| r19–r30 | Pendentes; sem homologação de produção |
