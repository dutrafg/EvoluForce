# EvoluForce · beta.2-r78-local
**Candidata original:** commit R77 2eca965be8190f1d86e57e54ca10f7f15d0ac97c. Trabalho em cópia local. Sem publicação ou alterações no repositório remoto.

## Correções
- CI: Poppler e verificação do pdftotext antes da primeira suíte de navegador. O erro remoto da R77 era FileNotFoundError no teste muscular. Não desativar testes para obter sinal verde.
- Medição de navegação: mesma tela, largura, aquecimento, pausa e coleta de lixo nos dois extremos; preservado limite +20 listeners, acrescentado limite de 5 MiB para crescimento de heap nessa mesma comparação. A suíte R45 de 100 ciclos permanece.
- Força inferior: conclusão administrativa continua habilitada. A presença do teste de suspensão deriva do registro, sem alterar o estado, identidade ou banco. Perfil passa a dizer última avaliação concluída; lista, histórico, início, busca, seleção de PDF e metas identificam a ressalva. Resultados e PDF do período avisam na série inferior, sem contaminar indicadores funcionais ou de preensão. PDFs individuais exibem a ressalva antes das medidas.
- Rascunhos, cancelamentos, revisões, cálculo, unidades, persistência, criptografia, referências e navegação permanecem com o escopo anterior. Não foi criada classificação, nem liberado método, nem removidas advertências.
- Evita leitura completa de cada sessão recente no dashboard usando projeção leve com modelo e indicador booleano; esses campos derivados não são persistidos.

## Homologação
Consulte HOMOLOGACAO-EXTERNA-R78.md. O ambiente de testes não permite certificar a balança, obter parecer científico, homologar instalações físicas ou assinar parecer independente. O estado para uso profissional real continua NO-GO.

## Evidências finais
- 177/177 testes Node aprovados; ESLint, TypeScript e build aprovados. npm audit: zero vulnerabilidades reportadas nas dependências.
- 30/30 execuções de suítes Chromium terminaram com código zero no build final (PWA e HTML). Cenários físicos ou nativos não suportados mantêm BLOQUEADO, mesmo que a suíte finalize com sucesso.
- R77 → R78: atualização explícita do build real na mesma origem de laboratório, com cadastro preservado.
- 25 ciclos: 50 → 50 listeners; 229 → 229 nós; heap 7.161.872 → 7.214.268 bytes após GC simétrica. Suíte de 100 ciclos também sem crescimento de listeners.
- Estresse de 100, 1.000, 10.000 e 50.000 registros; restauração/recuperação e conflito aprovados. Quota real por CDP continua não imposta pelo navegador; rollback por DataError passou.
- Auditoria completa: 154 PASS, 0 FAIL, 1 WARN, 7 BLOQUEADO; cancelamentos distintos e sandbox preservado.
- Perfil no mesmo dia: exibe a quantidade de avaliações da última data, sem usar UUID como ordem temporal; ressalva presente se qualquer sessão daquela data possui suspensão. Histórico lista as sessões individualmente.
- Regressões de diagnóstico preservam os arquivos históricos de R77. Build determinístico e hashes conferidos.
- CI remoto da candidata local: NÃO EXECUTADO. Pendências externas permanecem necessárias conforme o roteiro.

## Promoção da R78
Autorizada pelo usuário em 22/12/2026. A promoção altera apenas o identificador de revisão para beta.2-r78, os testes que conferem esse identificador, os arquivos gerados e a documentação de distribuição. Nenhuma alteração funcional. A publicação não é aprovação para uso profissional real.
