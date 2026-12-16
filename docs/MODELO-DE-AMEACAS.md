# Modelo de ameaças

| Ameaça | Controle | Limitação |
|---|---|---|
| Mistura de homônimos | UUID e vínculos validados | Revisão humana de identificação |
| Escritas concorrentes | CAS e transação IndexedDB | Outra aba precisa recarregar |
| Backup adulterado | AES-GCM e validação | Senha fraca compromete o arquivo |
| Perda do dispositivo | Exportação portátil | Cópia local compartilha o dispositivo |
| Conteúdo injetado | textContent, CSP e validação | Auditoria de segurança independente pendente |
| Acesso ao perfil do navegador | Proteção do sistema operacional | Credencial local disponível no perfil |
