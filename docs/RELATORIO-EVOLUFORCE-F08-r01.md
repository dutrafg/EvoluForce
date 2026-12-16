# EvoluForce F08-r01 — versão 0.8.0

Base F07-r02 (0.7.1). Desenvolvimento de equipamentos e protocolos, acesso local sem senha e integração do Perfil Unificado. Nenhum repositório remoto alterado. Apenas dados fictícios; NO-GO integral para uso real.

## F08

Em Laboratório, o catálogo registra tipo, modelo, série, unidade, capacidade, resolução, documentação, datas de verificação/validade, retenção de pico e ancoragem conforme o tipo. Cada revisão possui ID próprio; avaliações conservam a edição vinculada. A seleção opcional de equipamentos nas avaliações físicas valida tipo, unidade, documentação, capacidade e edição. Registros antigos em texto livre permanecem legíveis e sem vínculo verificável. O catálogo de protocolos inclui registros manuais, JP3/Siri e entradas de planejamento de força, preensão e tempo. Documentação declarada não é homologação física. Suspensão continua bloqueada para força; não foi desenvolvida F09.

## Perfil Unificado: referência e decisão arquitetural

Consulta somente leitura do EvoluFísico2, commit fde999a038444bc03b91957715a881736eece4b6. Fontes: [módulo de alunos](https://github.com/dutrafg/Evolufisico2/blob/fde999a038444bc03b91957715a881736eece4b6/src/runtime-r16/scripts/063-ef-students-module-205-js.js), [roteador](https://github.com/dutrafg/Evolufisico2/blob/fde999a038444bc03b91957715a881736eece4b6/src/runtime-r16/scripts/070-ef-profile-unified-router-v1.js), [integridade](https://github.com/dutrafg/Evolufisico2/blob/fde999a038444bc03b91957715a881736eece4b6/src/runtime-r16/scripts/016-ef-data-integrity.js). Análise do código, não ensaio da aplicação remota em dispositivo físico.

Fluxo adaptado: cadastro independente, ficha aberta após salvamento, dados pessoais e anamnese, indicadores por método e última avaliação vigente, nova avaliação e histórico diretamente a partir da ficha. O retorno reconsulta a ficha pelo UUID confirmado. O histórico abre em consulta; arquivados não recebem editor. Não duplicamos formulários nem armazenamento, nem reutilizamos o código legado de identificação. Resumo exclui avaliações anuladas, superadas e incompatíveis com a idade. Evolução, Estatística e PDF permanecem planejados. Não foram importados cobrança, agenda ou módulos removidos. Não incluímos campos de contato adicionais nesta revisão.

## Acesso direto

Retirada a exigência de senha de entrada em Avaliados. Em origem segura, credencial aleatória é mantida no IndexedDB e a sessão abre automaticamente; sem acesso persistente, o HTML isolado usa modo temporário, com UUID criptográfico e dados descartáveis. A cifra não oferece autenticação contra quem acessa o mesmo perfil do navegador. A senha antiga aparece apenas se for necessário autenticar uma migração; o usuário é informado de que a rotação descarta o snapshot anterior. O arquivo portátil continua protegido por senha própria em Configurações; o resgate autentica e exporta a cópia anterior sem sobrescrever o atual. A recuperação de arquivo antigo em base vazia não pode conhecer reservas posteriores ao snapshot. Não há importação automática de dados do EvoluFísico2.

## Evidências desta revisão

- Diagnóstico: 334 PASS, 0 FAIL. 302 casos anteriores preservados, 28 de equipamentos e 4 de perfil.
- Núcleo Node: 56 PASS, 0 FAIL/cancelados; Web Crypto real e adaptador IDB simulado.
- Chromium offline em 320, 360, 768 e 1440 px: 72 cadastro, 95 avaliação física, 80 equipamentos, 60 fluxo de perfil, 72 acessibilidade (379 verificações). Incluem dois alunos homônimos, seleção pelo ID, retorno, arquivamento e histórico isolado.
- TypeScript Strict e build repetido: PASS. Hashes em evidencias/hashes-f08.sha256.
- ESLint e testes nativos: não executados efetivamente por ausência de eslint e Playwright Node. O arquivo de teste nativo foi iniciado, mas falhou antes do navegador. Instalação real da PWA, concorrência/backup em IndexedDB real, leitor de tela físico e desempenho físico não homologados.

## Próximos passos

Fechar homologação nativa; confirmar modelos e unidades específicos da balança BIA e demais equipamentos. Ampliar protocolos de força e segurança na F09 somente após validações. Campos proprietários não foram inventados. Manter arquitetura modular e testes de identidade em cada fase. Não publicar nem utilizar pessoas reais até a liberação apropriada.
