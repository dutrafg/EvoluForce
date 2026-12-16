# Referências técnicas consultadas

- [NIST SSDF SP 800-218](https://csrc.nist.gov/pubs/sp/800/218/final) orienta rastreabilidade, revisão e controles de desenvolvimento.
- [OWASP ASVS](https://asvs.owasp.org/) orienta a revisão de segurança. A versão 5.0 é referência de verificação, sem certificação de conformidade nesta fase.
- [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) indica 600.000 iterações para PBKDF2-HMAC-SHA256 no contexto descrito de armazenamento de senhas. A derivação local mantém esse custo como política inicial.
- [OWASP Cryptographic Storage](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html) orienta proteção de chaves e uso de criptografia autenticada.
- [WCAG 2.2](https://www.w3.org/TR/wcag/) orienta os testes automáticos e a revisão manual pendente.
- [MDN IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB) e [W3C IndexedDB](https://www.w3.org/TR/IndexedDB/) fundamentam transações e migrações.
- [MDN Web Crypto](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt) documenta AES-GCM e parâmetros.
- [W3C Web App Manifest](https://www.w3.org/TR/appmanifest/) documenta os campos do manifesto.
- [Node.js test runner](https://nodejs.org/api/test.html) documenta a execução de testes.
- [TypeScript strict](https://www.typescriptlang.org/tsconfig/strict.html) documenta a verificação estrita.
- [Playwright Service Workers](https://playwright.dev/docs/service-workers) documenta os ensaios com workers.
