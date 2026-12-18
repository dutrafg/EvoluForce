"""Compacta recurso r03 sem alterar fonte TTF, mapeamentos ou métricas.
Uso: python scripts/otimizar-fonte.py fonte-r03.json destino.cjs
O JSON de entrada é a exportação da estrutura CommonJS original.
"""
import base64
import json
import pathlib
import sys
import zlib

origem, destino = map(pathlib.Path, sys.argv[1:])
dados = json.loads(origem.read_text())
fonte = zlib.decompress(base64.a85decode(dados['dadosCompactados'].removesuffix('~>')))
compactado = base64.a85encode(zlib.compress(fonte, 9)).decode() + '~>'
assert zlib.decompress(base64.a85decode(compactado[:-2])) == fonte
faixas = []
for chave, glifo in sorted(dados['glifos'].items(), key=lambda item: int(item[0])):
    cp = int(chave)
    if faixas and cp == faixas[-1][1]+1 and glifo == faixas[-1][2]+cp-faixas[-1][0]:
        faixas[-1][1] = cp
    else:
        faixas.append([cp,cp,glifo])
assert {str(cp):g+cp-a for a,b,g in faixas for cp in range(a,b+1)} == dados['glifos']
larguras = [dados['larguras'][str(i)] for i in range(len(dados['larguras']))]
j = lambda valor: json.dumps(valor,ensure_ascii=False,separators=(',',':'))
texto = """// @ts-check
'use strict';
// Representação compacta e sem perdas do recurso original Beta.1-r03.
// Expande intervalos contíguos; preserva todos os IDs e métricas.
// A fonte TTF resultante é idêntica byte a byte à original.
const glifos=/** @type {Record<string,number>} */({});
for(const [a,b,g] of """+j(faixas)+""")for(let cp=a;cp<=b;cp++)glifos[String(cp)]=g+cp-a;
const larguras=Object.assign({}, """+j(larguras)+""");
module.exports=Object.freeze({licenca:"""+j(dados['licenca'])+""",glifos:Object.freeze(glifos),larguras:Object.freeze(larguras),tamanhoOriginal:"""+str(len(fonte))+""",dadosCompactados:"""+j(compactado)+"""});
"""
destino.write_text(texto)
print('TTF preservado:',len(fonte),'bytes; intervalos:',len(faixas),'glifos:',len(dados['glifos']))
