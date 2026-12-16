'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const {html}=require('../tools/build.cjs');
// O build precisa conservar os controles de anamnese e recuperação distintos.
test('HTML estático sem IDs duplicados nas três distribuições',()=>{
  for(const [pwa,harness] of [[false,false],[true,false],[false,true]]){
    const markup=html(pwa,harness).split('<body>')[1].split('<!-- EF_SCRIPT -->')[0].split('<script>')[0];
    const ids=[...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(ids.length,new Set(ids).size);
    assert.match(markup,/<textarea id="av-historico"/);
    assert.match(markup,/<select id="av-versao-anterior"/);
  }
});
test('CSP autentica o script antecipado de tema, o bundle e o CSS',()=>{
  for(const [pwa,harness] of [[false,false],[true,false],[false,true]]){
    const markup=html(pwa,harness),csp=markup.match(/content="(default-src[^\"]+)"/)[1];
    const scripts=[...markup.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.equal(scripts.length,2);
    for(const [,src] of scripts)assert.ok(csp.includes('sha256-'+crypto.createHash('sha256').update(src).digest('base64')));
    const css=markup.match(/<style>([\s\S]*?)<\/style>/)[1];assert.ok(csp.includes('sha256-'+crypto.createHash('sha256').update(css).digest('base64')));
    assert.ok(!csp.includes("'unsafe-inline'"));
  }
});
