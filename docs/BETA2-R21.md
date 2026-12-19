# Beta.2-r21 — entrada direta autorizada

## Implementação
- Instalação nova: cria chave AES-GCM 256 não exportável com Web Crypto e persiste chave e manifesto no IndexedDB na mesma transação. Abre o painel diretamente, online ou offline.
- Instalação anterior: solicita a senha antiga somente uma vez, autentica todos os registros e manifesta a nova revisão global. Mantém a mesma chave de cifragem e todos os envelopes existentes, inclusive snapshots. Senha errada, inconsistência ou conflito não apaga nem substitui dados.
- Inicialização concorrente: CAS preserva a instalação vencedora; a outra aba abre o cofre já persistido.
- Chave local ausente/inválida: aborta, não cria uma instalação vazia. Não é compatível com o retorno para uma versão que não reconhece a chave local (cofres novos).
- Removido o bloqueio visual de entrada; Reiniciar sessão limpa seleção e credenciais de exportação temporárias, sem prometer bloqueio de acesso.
- Backup externo continua exigindo senha exclusiva e formato autenticado. Não há senha universal, senha salva em texto nem fallback para memória volátil.

## Consequência de segurança
A cifragem permanece, mas a chave local está disponível ao aplicativo no mesmo perfil do navegador. A ausência de autenticação permite que qualquer pessoa com acesso a esse perfil abra e leia os registros. Proteção física/OS, perfil exclusivo e backups externos são essenciais; não equivale a cofre protegido por senha. A versão continua candidata, sem homologação científica e de privacidade independente.

## Testes
125 testes Node, lint, typecheck e build executados. A central adiciona dois casos nativos (entrada direta e migração autenticada), total de 112 verificações em auditoria. As suítes de interface passam a esperar o painel diretamente, com novo ensaio específico de migração e reabertura offline.

Resultado Chromium: 21 suítes com saída zero, incluindo PWA, migração, 50.000 registros, PDF e HTML local. Diagnóstico: rápido 40/0/1/7, completo 96/0/1/7, auditoria 104/0/1/7 (PASS/FAIL/WARN/BLOQUEADO). Resultados detalhados em evidencias/beta2-r21.
