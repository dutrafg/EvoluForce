# Checklist de validação externa (ainda não executada)

A homologação automatizada não substitui esta etapa. Usar dados fictícios.

## Android e Windows
- [ ] Instalar a distribuição PWA em origem segura (HTTPS ou localhost).
- [ ] Fechar completamente navegador e aplicativo; reabrir offline.
- [ ] Confirmar que cadastro, rascunho e conclusão persistem após reinício.
- [ ] Atualizar somente após salvar; verificar versões e integridade.
- [ ] Conceder acesso a pasta de teste, salvar PDF e backup, abrir pelo gerenciador.
- [ ] Revogar permissão; confirmar mensagem de erro, ausência de falsa confirmação e fallback.
- [ ] Importar backup em instalação separada; conferir identidade, vínculos e resultados.
- [ ] Testar armazenamento perto do limite em dispositivo de teste isolado,
      com cópia segura dos dados e sem encher o armazenamento de uso pessoal.

## Científico
- [ ] Identificar modelo e número de série dos instrumentos efetivamente usados.
- [ ] Conferir documentação, calibração rastreável e protocolo autorizado.
- [ ] Validar critérios SFT por idade, sexo de referência, população, unidades
      e resolução; registrar revisão de profissional habilitado.
- [ ] Resolver documentalmente as oito ambiguidades UDESC ou selecionar
      referência alternativa formalmente aprovada e versionada.

Não marcar itens como aprovados sem evidência. OPFS no Chromium confirma
escrita real dentro da origem, não a janela de seleção de diretórios do SO.
