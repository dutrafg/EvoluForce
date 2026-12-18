# EvoluForce 2.0 — Beta.1-r11

Base única: pacote r10 verificado por SHA256. Nenhuma publicação.
Objetivo: homologação, sem adicionar funcionalidades.

## Correções
- Validação de formas de entrada, recusa de objetos inválidos nos contratos;
  rejeição de atributos superiores desconhecidos em registros e reservas
  impossíveis para sessões e instrumentos, preservando a retenção.
- Confere revisão e limite de segmentos antes de decifrar o cofre.
- Copia lote de gravação e conteúdo do backup antes da primeira operação
  assíncrona: mutação do chamador não altera a imagem em trânsito.
- Exportação não emite backup que ultrapasse o próprio limite de importação
  de 50 milhões de caracteres. Esse limite permanece; backups maiores não
  são suportados por este formato de pacote único.
- Tipagem mais precisa de cadastro, equipamento, tentativas musculares,
  comparações, séries históricas, composição de relatórios, snapshots e
  seleção de diretório. TypeScript strict; os pontos dinâmicos restantes
  não foram mascarados por conversões inseguras.
- Sem alteração no renderizador, fonte ou estilo HOM35. Três documentos
  sintéticos resultaram binariamente idênticos entre r10 e r11.
- Cinco destinos de navegação e distribuição de inspeção preservados.

## Testes
Consultar diagnóstico JSON e logs de evidencias/r11. Os cenários de backup,
cofre e IndexedDB foram executados com dados sintéticos. O teste de OPFS utiliza
FileSystemHandle nativo para escrita/leitura real, injetando apenas o seletor.
O CDP não aplicou a quota imposta nesta versão headless; o rollback nativo por
DataError e a previsão de quota simulada continuam protegidos pelos testes.
Não houve instalação em Android/Windows físicos.

O npm ci offline falhou por cache incompleto; a tentativa subsequente de
instalação limpa com rede disponível passou. O npm audit retornou zero
vulnerabilidades conhecidas no momento da consulta, não é auditoria de segurança
independente.

## Estado de liberação
GO para inspeção técnica com dados fictícios se todas as suítes finais
passarem. NO-GO para produção com dados reais até a homologação física,
científica e profissional. Consultar AUDITORIA-CIENTIFICA-r11.md e
HOMOLOGACAO-FISICA-r11.md. Nenhum método experimental liberado.
