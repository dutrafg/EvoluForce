"""Regressão real da candidata; recibos com hashes e resultado de cada subprocesso."""
import concurrent.futures,os,sys,pathlib,subprocess,json,hashlib,time
from datetime import datetime,timezone
root=pathlib.Path(__file__).resolve().parents[1];out=root/'evidence-r93/regression';out.mkdir(parents=True,exist_ok=True)
jobs=['browser','r91_browser','edicao_r90_browser','equipamento_r79_browser','muscular_browser','autosave_browser','bilateral_browser','revisao_browser','pendencias_browser','diagnostico_browser','stress_browser','pwa_update','navegacao_r62_browser','beta2_browser','entrada_r21_browser','planejamento_r75_browser','relatorios_browser','misto_browser','demonstracao_r76_browser','consolidacao_r60_browser','memoria_browser','equipamento_r75_browser','pastas_browser','consolidacao_r30_browser','consolidacao_r45_browser','ux_r20_browser']
jobs=[j for j in jobs if not sys.argv[1:] or j in sys.argv[1:]]
def h(f):return hashlib.sha256(f.read_bytes()).hexdigest()
artifact={p.name:h(p) for p in (root/'dist').iterdir() if p.is_file()}
def executar(job):
 dest=out/job;dest.mkdir(exist_ok=True);log=dest/'stdout.log';receipt=dest/'execution.json'
 if log.exists():
  prev=dest/('previous-'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%f'));prev.mkdir();log.rename(prev/'stdout.log')
  if receipt.exists():receipt.rename(prev/'execution.json')
 env=os.environ.copy();env['CHROMIUM_PATH']='/tmp/chromium'
 if job in ('planejamento_r75_browser','relatorios_browser','misto_browser','demonstracao_r76_browser','pastas_browser'):env['EF_INSPECAO']=str(root/'evidence-r93/EvoluForce-R93-INSPECAO.html')
 if job=='demonstracao_r76_browser':env['EF_DEMO']=str(root/'evidence-r93/EvoluForce-R93-DEMO.html')
 if job=='pwa_update':env['EF_PWA_BASE']=str(root/'evidence-r93/base-r92-dist')
 t=time.monotonic();inicio=datetime.now(timezone.utc).isoformat();cmd=['python',str(root/'test'/(job+'.py'))]
 with log.open('w') as f:
  try:rc=subprocess.run(cmd,cwd=root,env=env,stdout=f,stderr=subprocess.STDOUT,timeout=600).returncode
  except subprocess.TimeoutExpired:rc=124
 record={'name':job,'startedAt':inicio,'endedAt':datetime.now(timezone.utc).isoformat(),'durationMs':round((time.monotonic()-t)*1000),'returnCode':rc,'artifactSha256':artifact,'logSha256':h(log)}
 receipt.write_text(json.dumps(record,indent=2));print(job,rc,flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:list(pool.map(executar,jobs))
rs=[json.loads(p.read_text()) for p in out.glob('*/execution.json')];(out/'receipts.json').write_text(json.dumps(rs,indent=2));print('executados',len(rs),'PASS',sum(r['returnCode']==0 for r in rs),'FAIL',sum(r['returnCode']!=0 for r in rs),flush=True)
