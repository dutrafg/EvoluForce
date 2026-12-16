# Arquitetura

O aplicativo é uma SPA/PWA local. `src/interface` conecta os controles aos serviços, `src/avaliados` coordena cadastro e sessões, `src/armazenamento` valida identidade e transações, `src/seguranca` cuida dos envelopes e `src/longitudinal` fornece séries para análise. `src/relatorios` concentra os documentos profissionais. O build gera HTML autocontido e distribuição PWA.

Consultar ARQUITETURA-F16-F20.md e os ADRs anteriores para decisões e limites.
