# Protocolo de homologação externa — EvoluForce 2.0 beta.1
Fazer **somente com dados fictícios**, em ambiente de teste autorizado. Não usar a balança em pessoas nem realizar teste com carga física baseado no anúncio. O aplicativo não foi liberado para coleta real.

## Dispositivo
- Android Galaxy S24 FE (ou dispositivo-alvo): registrar sistema/navegador, origem HTTPS autorizada e versão exibida. Instalar pela opção do navegador, abrir pelo ícone, bloquear e reabrir o cofre; não pressupor que a opção aparecerá em todos os navegadores.
- Windows 11: repetir em navegador compatível. Confirmar modo independente e atalhos.
- Em cada aparelho: cadastrar pessoa fictícia, salvar rascunho e concluir avaliação funcional sintética; desligar conectividade e reabrir pelo ícone, verificar histórico, gerar PDF, reabrir após fechamento completo; religar conexão, verificar atualização controlada.
- Testar teclado, zoom, contraste, TalkBack (Android)/Narrador ou NVDA (Windows); registrar foco, rótulos, leitura de erros e mensagens, ordem de navegação, ausência de rolagem horizontal e ações de voltar/bloquear.
- Registrar PASS/FAIL por cenário, versão, dispositivo e evidência sem dados pessoais.
- Não preencher o disco do aparelho de produção. Ensaio de quota física somente em dispositivo/ambiente isolado com orçamento de armazenamento controlado. Registrar falha de quota e prova de rollback. Se não houver ambiente seguro, manter BLOQUEADO.

## Validação de instrumentos e ciência
- Camry EH101: identificar aparelho, manual aplicável, unidade, edição, calibração e documentação de validação independente.
- Balança suspensa de 200 kg: marca/modelo, manual, finalidade autorizada, calibração rastreável e avaliação técnica de adequação/segurança do instrumento e do método. A capacidade anunciada não prova precisão, segurança nem validade para força muscular. Não executar coleta humana sem aprovação independente do equipamento e protocolo.
- SFT: conferir manual e população de referência, unidades e carga, oito casos de ambiguidade da adaptação, precisão e regras de igualdade; aprovar uma versão inequívoca antes de habilitar as classes não verificadas ou IAFG total.
- Cooper: revisar adequação da equação à população, protocolo e indicação de estimativa indireta.
- Obter parecer de profissional habilitado e revisão científica independente registrados, não aprovar por autodeclaração no software.

## Distribuição
- Executar workflow CI em repositório de teste autorizado; sem push na main nem publicação nesta etapa.
- GO somente após evidências externas, testes corrigidos, aprovação do usuário e profissional. Até lá: NO-GO para produção.
