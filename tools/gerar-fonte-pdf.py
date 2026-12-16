"""Prepara uma fonte local reduzida para símbolos presentes em relatórios UTF-8."""
from pathlib import Path
import base64, json
from fontTools import subset
from fontTools.ttLib import TTFont

origem=Path('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
destino=Path(__file__).resolve().parents[1]/'src/relatorios/fonte-unicode.cjs'
unicodes=set(range(32, 0x250))|set(range(0x370,0x400))|set(range(0x400,0x530))|set(range(0x2070,0x20d0))|set(range(0x2190,0x2200))|set(range(0x2200,0x2300))|set(range(0x2500,0x2580))|{0x2713,0x2717}
fonte=TTFont(origem)
opcoes=subset.Options();opcoes.recalc_bounds=True;opcoes.recalc_timestamp=False
sub=subset.Subsetter(options=opcoes);sub.populate(unicodes=unicodes);sub.subset(fonte)
fonte.flavor=None
from io import BytesIO
saida=BytesIO();fonte.save(saida)
mapa=fonte.getBestCmap();ordem=fonte.getGlyphOrder();indices={nome:i for i,nome in enumerate(ordem)}
pares={str(cp):indices[nome] for cp,nome in mapa.items() if cp in unicodes and indices.get(nome,0)>0}
larguras={str(i):round(fonte['hmtx'][nome][0]*1000/fonte['head'].unitsPerEm) for i,nome in enumerate(ordem)}
blob=base64.b64encode(saida.getvalue()).decode('ascii')
licenca=Path(__file__).with_name('LICENCA-FONTE-PDF.txt').read_text()
destino.write_text('// Fonte DejaVu Sans reduzida.\n\'use strict\';\nmodule.exports={licenca:'+json.dumps(licenca)+',dados:'+json.dumps(blob)+',glifos:'+json.dumps(pares,separators=(',',':'))+',larguras:'+json.dumps(larguras,separators=(',',':'))+'};\n')
print(len(saida.getvalue()),len(pares),destino)
