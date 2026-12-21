const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'dist');
const out = path.join(__dirname, '..', 'ux-audit');
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((req, res) => {
  const clean = decodeURIComponent(req.url.split('?')[0]);
  const file = path.join(root, clean === '/' ? 'index.html' : clean);
  if (!file.startsWith(root) || !fs.existsSync(file)) {
    res.writeHead(404); res.end(); return;
  }
  const ext = path.extname(file);
  const type = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml'}[ext] || 'application/octet-stream';
  res.writeHead(200, {'Content-Type': type});
  fs.createReadStream(file).pipe(res);
});

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const base = `http://127.0.0.1:${server.address().port}/`;
  await page.goto(base);
  await page.screenshot({ path: path.join(out, '01-login-desktop.png'), fullPage: true });
  await page.getByLabel('Senha (mínimo 12 caracteres)').fill('auditoria-ux-123456');
  await page.getByRole('button', { name: 'Criar cofre' }).click();
  await page.screenshot({ path: path.join(out, '02-inicio-desktop.png'), fullPage: true });
  await page.getByRole('button', { name: 'Avaliados', exact: true }).first().click();
  await page.screenshot({ path: path.join(out, '03-avaliados-desktop.png'), fullPage: true });
  await page.getByRole('button', { name: 'Ajustes', exact: true }).first().click();
  await page.screenshot({ path: path.join(out, '04-ajustes-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: path.join(out, '05-ajustes-mobile.png'), fullPage: true });
  await page.getByRole('button', { name: 'Início', exact: true }).last().click();
  await page.screenshot({ path: path.join(out, '06-inicio-mobile.png'), fullPage: true });
  console.log(JSON.stringify({out, title: await page.title()}));
  await browser.close(); server.close();
});
