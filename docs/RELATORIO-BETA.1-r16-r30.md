# EvoluForce 2.0 — Beta.1-r30 — fechamento r16–r30
Base: pacote r15 e análise comercial fornecida. Data: 18/12/2026. Distribuição beta de inspeção; homologação técnica local com dados sintéticos, sem aprovação científica/clínica/comercial.

## Revisões
| Revisão | Implementação |
|---|---|
| r16 | Mapeamento do parecer, escopo e critérios de regressão. |
| r17 | Hierarquia, marca, contraste, estados visuais e responsividade. |
| r18 | Pesquisa por nome no início e menu desktop recolhível. |
| r19 | Filtros, ordenação e perfil de avaliados, identificação de homônimos. |
| r20 | Referência funcional anterior do mesmo UUID, conferência e ambiguidade; sem preenchimento automático. |
| r21 | Mediana, comparabilidade, períodos e tratamento de datas ambíguas. |
| r22 | Amostragem visual de até 1200 pontos preservando extremos; tabela completa. |
| r23 | CREF, estabelecimento e contato opcionais cifrados; composição HOM35. |
| r24 | Ajustes em grupos e acesso a todos os ajustes. |
| r25 | Calibração declarada, vencimento, referência de certificado e snapshots históricos. |
| r26 | Conferência de backup cifrado sem restaurar, instruções de recuperação e estado da cópia externa por sessão. |
| r27 | Exportação individual cifrada, sessões e equipamentos vinculados, sem dados de terceiros. |
| r28 | Catálogo de fontes e limites científicos; nenhuma norma nova liberada. |
| r29 | Centralização de bloqueio do cofre, concorrência de exportação e escolha de pasta, limpeza de interface. |
| r30 | Central ampliada, regressão final e artefatos. |

Os cinco destinos e o armazenamento externo permanecem. O motor PDF HOM35 e sua fonte incorporada têm SHA256 idênticos à r15; os três modelos foram testados. A r30 aceita preferências legadas; backups com novos campos opcionais podem não ser aceitos por leitores anteriores. Não foi criado bypass de senha, chave independente de recuperação, exclusão integral de histórico, consentimento LGPD formal ou upload de logo. A recuperação depende de possuir backup íntegro e sua senha. Metadados de calibração são declaratórios, não validação física. Referências históricas não equivalem a classificação validada. Os resultados de memória não provam ausência de vazamentos.

## Evidências
- Checagem lint, TypeScript, testes e build em cada uma das 15 revisões; 76 testes Node finais, zero falhas.
- 20 suítes Chromium finais com código de saída zero: 15 PWA e 5 HTML de inspeção. Incluem coleta, autosave, migração nativa, PDF, pastas (OPFS e simulações), concorrência, atualização PWA, acessibilidade automática, privacidade e diagnóstico.
- Diagnóstico rápido 16 PASS, completo 49 PASS, auditoria 57 PASS, todos zero FAIL, 1 WARN de heap e 7 BLOQUEADO. Cancelamentos e limpeza do sandbox também verificados.
- Restauração/reabertura nativa: 100: 12/70 ms; 1.000: 84/103 ms; 10.000: 835/543 ms; 50.000: 4811/2464 ms. Dados sintéticos; valores específicos do ambiente de ensaio.
- Amostragem CDP de heap JS em 50.000 registros: 46 leituras, pico amostrado 103831256 bytes; não é memória total nem pico exato. A quota imposta via CDP não foi respeitada; estimativa simulada e rollback nativo passaram.
- Falhas intermediárias detectadas e corrigidas: contraste em transição de tema, seletor ambíguo no roteiro, erro de tipos e bloqueio de navegação pós-login. As primeiras tentativas não são usadas como homologação final.
- Logs locais em evidencias/r16-r30 e evidencias/r30-final; JSONs de auditoria exportados em evidencias/r30. O lote preliminar em evidencias/r30 contém tentativas não homologadas; usar r30-final para a regressão final.

## Bloqueios externos
1. Validação científica independente dos protocolos e normas.
2. Balança de suspensão: calibração e método físico.
3. Seletor de pasta e permissões reais do sistema operacional.
4. Quota física e memória total do dispositivo.
5. Instalação e reabertura offline em Android/Windows físicos.
6. Direitos de distribuição, privacidade e finalidade comercial.
7. Auditoria independente de segurança e acessibilidade.

Autorizada a integração em main como beta de inspeção, não como certificação para uso em avaliações reais. A CI remota deve ser acompanhada após a integração.
