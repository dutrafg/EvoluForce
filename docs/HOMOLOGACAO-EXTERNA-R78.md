# EvoluForce · R78 local · critérios de homologação externa
A revisão está congelada em funcionalidade. Dados exclusivamente fictícios em todos os testes de software. Não há laudo profissional, físico ou autorização de distribuição nova nesta entrega.

| ID | Pendência | Evidência interna disponível | O que fecha a pendência externa |
|---|---|---|---|
| D061 | Ciência e protocolos | Contratos, medidas brutas, avisos, normas SFT históricas experimentais, Cooper como estimativa. | Parecer independente identificando versão, população, método, equipamento e limites de interpretação; confirmar fontes e incompatibilidades. |
| D062 | Balança de suspensão | Coleta aceita leitura de visor e separa contextos, com ressalva em telas e PDFs. | Modelo real/manual, uso previsto, verificação metrológica e parecer profissional sobre o arranjo. A foto anterior não identificou modelo. Não improvisar ensaio com pessoas ou inferir precisão por capacidade nominal. |
| D063 | Pasta externa e permissões | Escrita/recusa/fallback com dados sintéticos em Chromium; OPFS real. | Em Android e Windows, selecionar pasta de teste, autorizar, exportar PDF e backup e abrir ambos fora do aplicativo; revogar permissão e conferir fallback sem perder dados. |
| D064 | Quota física e memória total | Estresse e rollback de operações nativas/simuladas; CDP mede listeners e heap estimado. | Ambiente descartável controlado com limite físico real, falha de escrita documentada, conteúdo anterior íntegro após recuperação. Não encher o armazenamento pessoal. |
| D065 | Instalação PWA e modo avião | Atualização, persistência, Service Worker e offline em Chromium. | Instalação pelo navegador no Galaxy e Windows; fechar, entrar em modo avião, abrir e recuperar rascunho, voltar online e testar atualização controlada. |
| D066 | Privacidade e distribuição | Criptografia local, cópias cifradas, isolamento de demo, exportação individual e alertas de acesso direto. | Responsável qualificado revisa finalidade, base de acesso, retenção, compartilhamento de PDF, exercício de direitos e autorização de distribuição de referências. Não confundir criptografia local com privacidade perante quem usa o mesmo perfil. |
| D067 | Auditoria independente e acessibilidade | Lint, TypeScript, testes nativos, axe e layout em múltiplas larguras. | Revisão por terceiro independente, testes de teclado e leitor de tela (TalkBack e Windows), operações de segurança e acessibilidade com evidência e aceite. |

## Registro de evidências (preencher por dispositivo ou parecer)
- ID do item / revisão do app / data:
- Ambiente ou dispositivo e versão do navegador:
- Responsável (identificação profissional quando aplicável):
- Cenário, resultado observado e arquivo de evidência sem dados pessoais:
- PASS / FAIL / BLOQUEADO / NAO_EXECUTADO:
- Limitações, correção necessária e aceite:

Os sete casos permanecem BLOQUEADO até aprovação documentada. Um WARN sobre heap estimado não é defeito comprovado; a API não mede memória total do aparelho. Não alterar os estados diagnósticos para PASS sem evidência.

## Critério de saída do congelamento
1. Suítes locais sem falhas técnicas; build reproduzível e dependências auditadas.
2. CI remoto executado integralmente sem falhas nem suítes omitidas na revisão candidata.
3. Evidência e aceite independente para os sete itens acima, sem exceções ocultas.
4. Aprovação explícita de publicação. Somente após homologação documentada decidir pelo uso profissional real.
