# Backup e recuperação

O estado é cifrado por AES-GCM e salvo em IndexedDB por comparação de revisão. O histórico local mantém até três envelopes anteriores. A troca de chave elimina o histórico cifrado com a chave antiga. Arquivos portáteis são recifrados com senha escolhida para exportação.

Importação autentica o arquivo e valida os vínculos antes de gravar. Conflitos de identidade e revisões incompatíveis são recusados. O histórico local está no mesmo perfil do navegador e não protege contra perda do dispositivo. A recuperação depende da senha do arquivo portátil.
