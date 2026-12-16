# ADR 002 — Backup e recuperação

## Decisão

Cifrar snapshots com AES-GCM e chave não exportável derivada de senha. Manter três snapshots completos. Agrupar alterações por 1,5 segundo e limitar a espera a 10 segundos durante atividade contínua. A rotina permite confirmar a cópia explicitamente ao encerrar.

## Consequências

O agrupamento reduz a frequência de cópias integrais. Encerramento abrupto pode ocorrer antes do snapshot agendado. A transação de dados confirmada permanece no IndexedDB. A recuperação autenticada cria outro banco e preserva o original. O navegador pode remover armazenamento local por pressão de espaço ou ação do usuário. A exportação manual deve ser guardada fora do dispositivo.

A senha esquecida impede a abertura. Chaves e senhas não são persistidas. O gerador de IV impede repetição na sessão e reserva o IV conhecido na reabertura. Sessões independentes dependem da aleatoriedade criptográfica para evitar repetição de IV históricos.
