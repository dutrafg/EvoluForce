# Avaliação Unificada · EvoluForce F08-r03

## Fluxo

Em **Avaliados → Ver perfil → Nova avaliação física**, o perfil fornece o UUID do avaliado. A coleta usa uma tela com Dados, Objetivos, Perimetria, Adipometria, Bioimpedância e Revisão. As três etapas de coleta podem ser selecionadas no formulário de Dados. Ao desmarcar uma etapa, o rascunho retém suas entradas para poder retomá-la. A conclusão considera apenas as etapas selecionadas.

A interface fica em `src/interface/sessao-ui.cjs`. A validação de sessões e a montagem das entradas físicas ficam em `src/sessoes/contrato.cjs`. O motor existente em `src/fisica/contrato.cjs` mantém um resultado para cada método, com a mesma data, peso e estatura quando informados. O perfil mostra as dez sessões mais recentes e o total. O histórico legado permite consultar e revisar os registros físicos individuais.

## Formato e gravação

O formato 4 do snapshot cifrado acrescenta `sessoes` ao formato 3. Uma sessão guarda UUID, UUID imutável do avaliado, revisão, datas civis de criação, alteração e avaliação, estado, campos e referências aos registros físicos. Sessões concluídas podem conter um registro de antropometria ou bioimpedância ou um de cada método. Avaliações anteriores permanecem independentes, inclusive quando compartilham a mesma data.

O cadastro usa a reserva compartilhada de UUIDs, valida vínculos e prepara uma cópia antes de gravar. No IndexedDB, o cofre confirma o snapshot cifrado por compare-and-swap. A escrita de uma sessão e de suas avaliações físicas é atômica. Se a normalização ou a persistência falhar, nenhuma avaliação daquela tentativa é publicada. Em modo temporário, o aplicativo mantém o estado apenas em memória.

## Rascunhos, histórico e backup

A interface agenda salvamento automático cerca de 900 ms após a última edição quando o armazenamento automático está disponível. Também oferece salvamento manual. Ao abrir uma nova avaliação pelo perfil, o aplicativo oferece recuperar o rascunho mais recente daquele UUID. Rascunhos ainda não têm prazo de expiração. Cancelar um rascunho remove os campos coletados e conserva sua identidade no snapshot.

A leitura dos formatos anteriores cria a lista de sessões somente quando necessário. O backup portátil inclui as sessões pelo próprio contrato do cofre. Uma cópia com estado divergente para o mesmo UUID de sessão é recusada. O rollback de software exige restaurar uma cópia compatível em origem de ensaio, pois a versão anterior não lê o formato 4. Correção e anulação de medições continuam auditáveis no histórico físico. A revisão e a anulação da sessão inteira ficam pendentes.

## Limites verificados

A chave automática fica no ambiente local do navegador. Isso protege o conteúdo do snapshot em repouso, mas uma sessão com acesso à mesma origem pode operar o aplicativo. A versão de inspeção usa dados sintéticos. O limite de 8 MiB por snapshot permite os cenários sintéticos de 100, 1.000 e 10.000 rascunhos medidos. O cenário de 50.000 rascunhos exige rever a estrutura de armazenamento e backup.

A revisão mantém navegação direta ao histórico e o fluxo físico anterior por compatibilidade. Força, preensão, simetria, mobilidade, equilíbrio e resistência ainda não estão disponíveis na sessão.
