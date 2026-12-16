# EvoluForce F20-r11 — 0.20.10

## Escopo aprovado nesta revisão
- Nova Avaliação: Dados → Força Membros inferiores → Força Membros superiores → Senior Fitness Test → Teste de Cooper → Resistência muscular → Mapa corporal → Postura observacional → Observações do profissional → Revisão. Sete etapas de coleta selecionáveis; dados, relato e revisão permanecem no fluxo.
- Objetivos, perimetria, adipometria, bioimpedância, simetria e questionários saíram da nova coleta. A tela de histórico físico permite consultar/revisar registros antigos, sem cadastrar novos por essa rota. Os dados antigos e seus contratos permanecem. As calculadoras avulsas antigas foram recolhidas no Laboratório.
- As duas etapas de força mantêm os motores preexistentes de isometria e preensão palmar. Não se infere força de todos os músculos dos membros superiores a partir da preensão. Movimento/grupo de membro inferior permanece campo de registro profissional.
- Senior Fitness Test: seis testes principais e uma alternativa aeróbica. Identificadores independentes; cadeira 30 s (repetições), flexão de cotovelo 30 s (repetições, braço e carga), caminhada 6 min (m), marcha 2 min (contagem do joelho direito na altura-alvo), sentar e alcançar (cm com sinal, perna), alcance atrás das costas (cm com sinal, mão por cima), levantar/caminhar 2,44 m/sentar (s). A coleta registra tentativas e condições. Não calcula classificação normativa. A bateria pode ser parcial; nenhum teste é criado sem escolha do profissional.
- Cooper: distância em metros e duração efetiva de 720 s; VO2 máximo estimado = (distância - 504,9)/44,73, em mL/kg/min. Sem estimativa para teste interrompido, duração diferente ou distância que não produz estimativa positiva. Não equivale a medição direta. Não substitui a bateria para idosos nem é recomendado automaticamente a todos os avaliados.
- Relato profissional: campo multilinha de até 4.000 caracteres, incluído no rascunho, revisão, histórico e conteúdo do PDF quando a seção de dados está selecionada. Sessão somente com relato é permitida; sessão vazia não conclui.
- Revisão visual: seletor de etapas no celular, navegação por etapas no desktop, botões de coleta sem quebra de palavra, progresso, botão principal de avanço, condições/equipamento recolhíveis nos testes funcionais, resumo sem campos vazios retirados, menos IDs/revisões expostos, histórico legado somente quando presente, Dashboard focado em avaliações e acompanhamento. Diagnóstico permanece em Configurações. Identidades internas imutáveis e seleção por UUID foram mantidas.

## Testes executados nesta revisão
- 120 testes Node não nativos: PASS, 0 FAIL. 11 novos testes (incluindo 8 novos casos do diagnóstico). A suíte anterior contém 109 testes; todos reexecutados.
- 410/410 verificações internas: todos os 402 identificadores anteriores preservados e 8 novos POS08–POS15.
- 60 verificações Chromium em 320, 360, 768, 1440 px, HTML temporário: PASS, 0 FAIL. Fluxo de coleta, SFT, Cooper válido/incompleto, relato, rascunho, conclusão, histórico, grupos de estatística, erros JS e overflow. Capturas finais de SFT, Cooper e relato em 390 px.
- TypeScript Strict e build repetido com SHA-256 idêntico: PASS.
- Teste de conteúdo de PDF gerado em Node inclui o relato e os indicadores SFT/Cooper; não foi feita inspeção física de impressão ou nova homologação visual integral de todos os PDFs.
- ESLint, auditoria npm, cobertura integral e suíte nativa não foram reexecutados nesta revisão. Os scripts UI históricos relativos à coleta removida continuam como referências de regressão do contrato legado, não como requisitos atuais. Novos testes UI substituem o fluxo retirado.

## Referências científicas
- Senior Fitness Test: PhenX Toolkit, Integrated Fitness — Older Adult, protocolo 150202: https://www.phenxtoolkit.org/protocols/view/150202?origin=domain ; Rikli e Jones, Senior Fitness Test. A carga padrão de referência do teste de flexão do cotovelo é 5 lb/8 lb; a carga efetiva é registrada.
- Cooper: Penry, Wilcox e Yun, J Strength Cond Res 2011, PMID 20647946: https://pubmed.ncbi.nlm.nih.gov/20647946/ ; estudo que descreve a equação de estimativa: https://pmc.ncbi.nlm.nih.gov/articles/PMC13405666/ . A interpretação individual depende de população, aptidão, procedimento e qualificação do profissional.

## Veredito
Inspeção sintética aprovada no escopo executado; NO-GO para produção. Não houve publicação. O limite de 24 MiB e as pendências de armazenamento segmentado, dispositivos físicos, privacidade e validação científica independente continuam. Não utilizar dados reais. Rascunhos e versões antigas continuam preservados; nova coleta não cria avaliações físicas antigas. Os dados funcionais novos dependem de leitor compatível com r11; não fazer downgrade sem backup anterior compatível.
