# EvoluForce CONT12 — Relatório técnico

Versão 0.20.49-cont.12, canal de inspeção. Base: CONT11, recuperada e verificada pelos hashes Git dos 386 arquivos. A main não deve receber versões de inspeção.

## Alterações e decisões

- 13: Biblioteca localiza seções por `data-aba`, não por posição. Na ausência do menu de abas, exibe as seções conhecidas disponíveis. O contrato do painel principal e os controles funcionais necessários ao equipamento permanecem obrigatórios.
- 14: não reduzir o repertório de caracteres. Compactar o recurso Unicode preservando os 1.522 caracteres mapeados, métricas, licença e bytes originais. A fonte bruta fica apenas no código-fonte, não no bundle. O gerador usa a biblioteca zlib do Node, sem dependência nova no navegador.
- 15: incorporar o recurso comprimido previamente com filtros ASCII85Decode e FlateDecode; evitar a expansão em hexadecimal. Substituição do script no template usa função para impedir interpolação de sequências com cifrão. Os offsets permanecem ASCII e são testados.
- 16: separação parcial por canal: build de inspeção continua completa; pedido de produção ou canal desconhecido é recusado. Não retirar verificações de diagnóstico. A separação efetiva da versão de produção e o desligamento do piloto exigem conclusão da migração e homologação.

## Evidências

- 289/289 testes Node em 43 arquivos não dependentes de Playwright, numa execução integral (zero falhas).
- 482/482 verificações internas (OTIM01 e OTIM02 acrescentadas). Diagnóstico não acessou registros reais.
- 5 novos testes específicos: ASCII85, integridade da fonte, PDF/offsets, bundle/canal/diagnóstico e fallback de Biblioteca.
- TypeScript integral e Service Worker aprovados; build repetida com hashes iguais.
- Chromium: sete módulos acessíveis em 320x700, 390x844, 844x390, 768x1024 e 1366x768; dois avaliados fictícios, navegação, conclusão e download do relatório aprovados. Conteúdo HTML isolado.
- PDF sintético com nomes acentuados, latino estendido, grego, cirílico e símbolos: 362.141 bytes na CONT11 e 140.744 na CONT12. Texto extraído e imagem PNG a 144 dpi idênticos. Fonte descomprimida SHA-256 12d362afea8a49e715d305e6f0fd51b1904178592a389fc84261c78d38345920. Caracteres antes não cobertos continuam com fallback explícito; não há promessa de suporte Unicode universal.
- HTML de inspeção: 1.106.278 → 1.007.257 bytes. Medição do tamanho do arquivo, não de RAM ou tempo de resposta.
- A build de produção foi recusada com BUILD_PRODUCAO_NAO_HOMOLOGADA.

## Limites e continuidade

Nove arquivos de testes Node com Playwright não foram executados nesta rodada. Não houve homologação de IndexedDB real, instalação PWA, repetição do estresse de 50 mil sessões ou auditoria atualizada de dependências. Nenhuma alteração no armazenamento ativo, criptografia ou fórmulas científicas. O ensaio incremental fica isolado no canal de inspeção. A main permanece inalterada. GO para inspeção com dados fictícios; NO-GO produção. Itens 13–15 implementados, 16 parcial. Próxima CONT13: 17–20.
