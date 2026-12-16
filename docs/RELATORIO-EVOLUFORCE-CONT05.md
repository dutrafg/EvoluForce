# EvoluForce — CONT05 (0.20.49-cont.5)

Base: pacote CONT04. Lote 05–06, desenvolvimento experimental. Não ativa migração definitiva nem modifica dados reais.

## 05 — índice autenticado particionado

- Índices de até 1.024 entidades permanecem no formato legado. Acima desse limite, a raiz autenticada contém referências SHA-256 dos segmentos por grupo e posição. Cada segmento contém até 1.024 referências e é cifrado com AES-GCM, com domínio autenticado por grupo/posição. A raiz mantém o vínculo com revisão, sal e cofre. O limite de 24 MiB por item e o limite agregado de 256 MiB de cifras permanecem; o teto físico de linhas acomoda exclusivamente a sobrecarga limitada dos segmentos, mantendo a capacidade lógica de 200.001 entidades.
- Segmentos são linhas comuns do adaptador, incluídos no CAS, histórico, descarte e publicação em pares. Segmentos inalterados podem ser reutilizados; rotação de chave não reutiliza cifras antigas. O leitor atual abre índices anteriores; leitores anteriores não entendem o novo formato e devem falhar de forma fechada. Não usar downgrade sobre uma base incremental particionada. A geração experimental usa a mesma loja IDB; não houve upgrade de esquema nem migração da base legada ativa.
- Consulta por partes autentica todos os segmentos, valida unicidade/limites e retém apenas a referência desejada. Ainda lê todos os segmentos do índice e os metadados de associação, mantém conjuntos de identificadores e não comprova integridade de entidades não consultadas. A validação relacional integral continua a cargo da abertura completa. A gravação completa ainda materializa o cadastro inteiro.
- Cinco testes novos: reaproveitamento, consulta pontual, ausência/adulteração/órfão/senha inválida, migração de índice legado para particionado sem alterar origem, interrupção simulada. A primeira execução focada teve uma fixture inválida (gerador aplicado sobre base já expandida); corrigida a fixture. As duas regressões completas seguintes passaram, inclusive a final após ajustes de memória e diagnóstico: 270/270 casos Node, sem Playwright. Diagnóstico 476/476; duas verificações puras adicionais da divisão e limites. TypeScript da árvore da interface PASS (ES2022, DOM, DOM.Iterable); builds idênticos por SHA-256.

## 06 — estresse e memória

| Ensaio | Resultado | Evidência |
|---|---|---|
| 10.000 sessões / 20.000 avaliações | PASS | Publicação inicial, edição, reabertura e SHA-256; 30.000 entidades reutilizadas, 2 recifradas; 30 segmentos reutilizados, 1 recifrado; 74.550 ms totais, 27.147 ms delta, RSS máximo 393 MiB. |
| 50.000 sessões / 100.000 avaliações | PARCIAL | Publicação inicial autenticada concluída no adaptador em memória; 148 segmentos, 150.150 linhas físicas, RSS máximo observado até publicação 1.271 MiB. Limite de execução de 190 s atingido durante a reabertura independente (código 124); SHA-256 final e edição não comprovados. |

O teste de 50 mil usou a implementação intermediária do particionamento, antes do ajuste final de retenção de referências na consulta pontual. A publicação executa validação criptográfica e relacional antes de confirmar o commit. O erro anterior de tamanho do índice não se repetiu nesta publicação, mas não se declara PASS completo de 50 mil. Os ensaios usam Node/Web Crypto e adaptador em memória, com GC explícito entre fases e hash em partes; o gerador evita copiar toda a base para editar um único perfil. O valor de 393 MiB não prova uma redução causal frente à CONT04 (968 MiB) por metodologia diferente. Não extrapolar a memória para Android.

## Bloqueios e continuidade

- IndexedDB nativo BLOCKED (Chromium ERR_BLOCKED_BY_ADMINISTRATOR); auditoria de dependências, validação científica e homologação em Android/Windows não executadas nesta revisão.
- Lote seguinte: (07) abertura e verificação integral por lotes, sem manter cópias de estados completos; (08) repetir 50 mil com reabertura independente e delta, sob orçamento explícito de tempo/memória. Em seguida, consolidar migração controlada e recuperação, homologar R55 e terminar as pendências da reorganização R56–R69. R70 ainda não concluída.
- GO para inspeção com dados fictícios. NO-GO para produção. A base original segue ativa e preservada.
