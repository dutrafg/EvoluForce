# Contratos de dados atualizados

## Estado da fundação

O formato 1 identifica EvoluForce, banco 1, linhagem UUID v4, revisão inteira, registros sintéticos, reservas, IDs excluídos e preferência visual. A ausência de preferência em uma estrutura anterior recebe o padrão sistema. A validação reconstrói o estado e rejeita IDs duplicados, referências órfãs e reservas inconsistentes.

Cada ID ativo ou excluído mantém uma reserva com identificador de origem. A inclusão gera UUID com Web Crypto dentro da transação de leitura e escrita. São permitidas oito tentativas. A edição recebe o ID esperado e o registro e recusa mudança de identidade. Exclusões mantêm a reserva. O conjunto tem limite de 50.000 reservas e 10.000 entidades ativas.

## Entidades relacionais

O esquema 2 inclui avaliado, avaliação, equipamento, protocolo, medição e resultado. Avaliações referenciam avaliados por UUID. Medições referenciam avaliação, equipamento e protocolo. Resultados referenciam medição. Protocolos e equipamentos são imutáveis neste ensaio. A alteração de uma medição com resultado exige remoção explícita do resultado anterior.

Os tipos de equipamento no contrato são categorias sintéticas. A balança de suspensão exige validação técnica, capacidade, calibração, ancoragem e procedimento antes de qualquer uso de força. Nenhuma autorização clínica é concedida pelo contrato.

## Backup

O envelope formato 1 identifica o aplicativo, a política PBKDF2-SHA256 de 600.000 iterações, sal de 128 bits, IV de 96 bits e cifra AES-GCM com tag de 128 bits. Os metadados integram os dados autenticados. O conteúdo cifrado inclui a versão do banco, os registros, as reservas e configurações aplicáveis. O limite do texto cifrável é 32 MiB.

A restauração valida tamanho, versão, autenticação e referências antes da transação. Para IDs existentes, exige linhagem, origem e conteúdo iguais. Conflitos são recusados. A política atual não remapeia IDs automaticamente. Uma restauração em banco vazio preserva a linhagem importada.

## Migração

A migração relacional v1 para v2 acrescenta a versão de esquema e valida todos os vínculos em uma transação de atualização. O backup formato 1 é o único formato de arquivo suportado nesta entrega. Arquivos futuros ou desconhecidos são recusados.

## Edição em lote na F04-r06

O repositório captura e normaliza os registros antes de aguardar a transação. A validação dos IDs ativos usa um conjunto Set construído uma vez por lote. O limite de 10.000 entidades permanece em vigor.
