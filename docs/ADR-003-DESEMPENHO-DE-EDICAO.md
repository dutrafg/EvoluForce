# ADR 003 — Validação de edição em lote

## Decisão

Construir um conjunto de IDs ativos uma vez por transação. A conferência de cada edição passa a usar Set. Capturar e normalizar entradas antes de aguardar a transação, para preservar o lote solicitado.

## Evidência

O ensaio nativo executa 1.000 edições em uma base de 10.000 entidades. Os tempos da execução estão em evidencias/navegador.json e no relatório de desempenho. A complexidade da busca de IDs passa de O(n × m) para O(n + m).

## Limites

A persistência continua validando e gravando um estado integral limitado a 10.000 entidades. Uma estrutura de lojas por entidade e índices persistentes exigiria migração e revisão das garantias de atomicidade. Reavaliar essa arquitetura antes de ampliar o limite ou se medições em dispositivos alvo mostrarem latência inadequada.
