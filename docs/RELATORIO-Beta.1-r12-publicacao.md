# Beta.1-r12 — ajuste de publicação

A primeira execução remota do GitHub Actions identificou rótulos maiores que seus botões na navegação móvel em 320 px (Chromium 151). A correção permite quebra de linha em rótulos longos, mantém cinco destinos, área de toque e nomes acessíveis; não modifica JavaScript, cálculos, PDFs ou armazenamento.

- Verificação local: npm run check aprovado; 41 verificações de interface aprovadas no Chromium, incluindo 320 px.
- A compilação PWA foi regenerada; cache versionado 38d631e5d16fb0da.
- Configuração Vercel: compilação a partir do fonte, somente main com implantação automática, saída dist, validação do build e revalidação do service worker.
- Continua sendo versão de inspeção para dados fictícios, com bloqueios físicos e científicos registrados no diagnóstico r12. A autorização de publicação não equivale a homologação científica.
- A execução remota do novo commit é registrada no GitHub Actions.
