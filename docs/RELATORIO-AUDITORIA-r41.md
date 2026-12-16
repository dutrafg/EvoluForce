# EvoluForce — estabilização residual R41 (0.20.40)

Base: R40 (0.20.39). Revisão de correção sem novos módulos, sem deploy e sem dados pessoais reais. Estado final: NO-GO produção; inspeção sintética permitida.

## Alterações efetivamente mantidas

- P0/P1: inicialização do cofre e publicação da credencial automática no mesmo commit. Falha de quota simulada mantém ambos ausentes; credencial órfã legada compatível pode ser reaproveitada; credencial divergente aborta. Reabertura após outra aba vencer consulta a credencial efetivamente persistida. O duplo IDB foi corrigido para aguardar pedidos encadeados antes de simular o commit. A autenticação automática continua não sendo um controle de acesso contra terceiros com acesso ao perfil do navegador.
- P0: base64 canônico validado em blocos, sem alocação de toda a cifra para validar estruturalmente o envelope. Conversão em blocos alinhados, preservando os bytes e o formato dos cofres existentes. Rejeição de padding não canônico e caracteres estranhos; comparação com o codificador Node de tamanhos variados. Nenhum limite do cofre foi aumentado e nenhum algoritmo criptográfico foi trocado.
- P0 armazenamento segmentado: tentativa de reduzir alocações de texto claro em segmentos foi avaliada e descartada após regressão de memória (585 MiB; reteste parcial 490 MiB). O código de segmentação R40 foi restaurado. A versão final R41 passou em 10 mil sessões e 20 mil avaliações, 41.410.708 bytes, 40 segmentos, 482 MiB RSS, 12.077 ms, conferência SHA-256. R40 registrava 464 MiB; não foi demonstrado ganho de memória de ponta a ponta. R40 testou 50 mil, mas esse volume não foi repetido na R41. A arquitetura continua experimental e inativa; não é armazenamento incremental indexado.

## Evidências

- 216/216 testes Node selecionados, sete a mais que R40. Zero falhas na suíte final. 462/462 verificações internas sintéticas. Três novos casos no diagnóstico.
- TypeScript e worker aprovados; dois builds com hashes iguais.
- Cobertura V8 nativa do Node: 92,63% de linhas, 92,21% de ramificações e 95,25% de funções no conjunto de arquivos carregados (inclui código de testes; não é cobertura integral do aplicativo nem de navegador). Detalhamento no log; não extrapolar para módulos não carregados.
- Uma execução intermediária contou duas falhas de carregamento de suítes nativas por dependência Playwright ausente. Foram excluídas da suíte Node final, tal como as demais suítes nativas, e continuam não homologadas.
- Nova tentativa de ensaio nativo em Chromium: ERR_BLOCKED_BY_ADMINISTRATOR em localhost antes de executar o roteiro. npm ping: EAI_AGAIN. Não há auditoria de vulnerabilidades atual, lint integral nem teste físico.

## Matriz residual e critérios de encerramento

| Grupo | Estado | Critério ainda necessário |
|---|---|---|
| P0-01 armazenamento | Parcial | Banco por entidades e índices, edição incremental, migração verificável, quota e desempenho real no celular; reabertura após desligamento |
| P0-02 segurança | Parcial | Autenticação de usuário, retenção e descarte efetivo, ameaça de rollback, privacidade/LGPD, qualificação dos instrumentos |
| P1-03 salvamento | Parcial | Testar transações reais, concorrência multiaba, arquivo de trabalho e recuperação em Android/Windows |
| P1-04 imagens/downloads | Parcial | Decodificação real, testes consecutivos, gravação física |
| P1-05 PWA | Bloqueado | Instalação, atualização e offline nativos |
| P1-06 ciência | Parcial | Conferência independente dos protocolos, tabelas e instrumentos; não alterar classificações sem fonte |
| P1-07 engenharia | Parcial | Instalar dependências verificadas, lint/audit e cobertura integral com browser |
| P2-08 acessibilidade | Parcial | Viewports, zoom, teclado, leitor de tela e cronômetros reais |
| P2-09 PDF | Parcial | Unicode integral com fonte licenciada e impressão física |
| P2-10 CSS/exportação | Parcial | Regressão visual, revisão de exportações campo a campo |

A inspeção automatizada não permite eliminar os grupos restantes. Não marcar nenhum como integralmente encerrado sem evidências. A versão ativa mantém o formato anterior e os limites de armazenamento; não importar dados reais. Os testes nativos requerem ambiente autorizado, não contornar a política de segurança. A revisão científica, de instrumentos e de privacidade requer responsáveis qualificados.
