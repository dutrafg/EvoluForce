# Arquitetura F16–F20

A base F15-r02 foi preservada. A interface de avaliação reúne coleta física, muscular, funcional e registros descritivos. As sessões usam UUIDs e são gravadas no mesmo estado cifrado do cadastro. Revisões recebem novas identidades para mapas, postura, questionários, testes e tentativas.

O módulo longitudinal consulta sessões concluídas vigentes e associa avaliações por UUID. As origens de medição compõem a chave de comparação. Descrições livres de equipamento não comprovam equivalência. Dados ausentes não recebem zero. Os módulos Evolução e Estatística compartilham esse serviço.

O gerador de PDF local produz documentos A4 com fontes padrão, tabelas textuais e gráficos de pontos. A identificação profissional fica no estado cifrado. O parecer é mantido apenas durante a consulta e é limpo ao trocar o avaliado.

O armazenamento utiliza IndexedDB, AES-GCM e gravação condicional por revisão. O histórico local guarda até três envelopes anteriores. O backup portátil usa senha própria. Cópias no mesmo navegador não protegem contra perda do dispositivo.

O diagnóstico executa casos sintéticos em lotes. A auditoria inclui estatística sintética de 100 a 50.000 valores e um ensaio separado de Web Crypto/IndexedDB quando disponível. Os ensaios de volume não representam 50.000 avaliações completas.
