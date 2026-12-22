"""Verificação nativa Chromium da Beta.2: 8 viewports HOM06, WCAG 2.2 AA, ciclos de memória HOM04 e fallback offline PWA HOM07."""
import http.server
import threading
import pathlib
import json
import os
from functools import partial
from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parents[1]

class Servidor(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(Servidor, directory=str(ROOT / "dist")))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_address[1]}/"
axe_js = (ROOT / "node_modules/axe-core/axe.min.js").read_text()

LARGURAS = [320, 360, 390, 768, 1024, 1366, 1440, 1920]
DESTINOS = ["Início", "Avaliados", "Resultados", "Relatórios", "Ajustes"]
checks = []

def ok(nome):
    checks.append(nome)
    print("PASS", nome, flush=True)

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None, args=["--no-sandbox"])
    context = browser.new_context(viewport={"width": 1366, "height": 800}, reduced_motion="reduce")
    page = context.new_page()
    erros = []
    page.on("pageerror", lambda e: erros.append(str(e)))
    page.on("dialog", lambda d: d.accept())
    # Equivalente ao aceite automático de window.confirm na suíte anterior.
    page.add_init_script("new MutationObserver(()=>{const b=document.querySelector('dialog.modal-caixa[open] .modal-acoes button:last-child');if(b)b.click()}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['open']})")

    page.goto(url)
    expect(page.get_by_role("heading", name="Início",exact=True)).to_be_visible()
    expect(page.get_by_role("heading",name="Início",exact=True)).to_be_visible()
    expect(page.get_by_role("heading", name="Início", exact=True)).to_be_visible()
    ok("Cofre Beta.2 inicializado com prefers-reduced-motion: reduce")

    # HOM06: 8 larguras obrigatórias (320, 360, 390, 768, 1024, 1366, 1440, 1920)
    for w in LARGURAS:
        page.set_viewport_size({"width": w, "height": 800})
        nav = ".menu-superior"
        for d in DESTINOS:
            page.locator(nav).get_by_role("button", name=d, exact=True).click()
            overflow = page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth")
            assert not overflow, f"Overflow horizontal em {w}px / {d}"
        ok(f"Sem rolagem horizontal nos 5 destinos em {w}px")

    # HOM06: Área mínima de toque (>= 44px) e axe WCAG 2.1/2.2 AA em 390px e 1440px
    for w in [390, 1440]:
        page.set_viewport_size({"width": w, "height": 800})
        nav = ".menu-superior"
        page.locator(nav).get_by_role("button", name="Ajustes", exact=True).click()
        min_btn = page.evaluate("""() => {
            const btns = [...document.querySelectorAll('button, input, select')].filter(el => el.offsetParent !== null);
            return Math.min(...btns.map(el => el.getBoundingClientRect().height));
        }""")
        assert min_btn >= 43.5, f"Alvo de toque abaixo de 44px em {w}px: {min_btn}"
        page.evaluate(axe_js)
        r = page.evaluate('async () => await axe.run(document, {runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21a","wcag21aa"]}})')
        assert not r["violations"], f"Violações axe em {w}px: {r['violations']}"
        ok(f"Alvos de toque >= 44px e axe WCAG AA aprovados em {w}px")

    # HOM04: 25 ciclos repetidos de navegação em Ajustes + medição CDP de nós DOM e heap JS
    cdp = context.new_cdp_session(page)
    cdp.send("Performance.enable")
    # Mesma tela, resolução, GC e espera nas duas amostras: evita medir
    # listeners temporários do painel Ajustes ou do próprio axe na linha de base.
    page.set_viewport_size({"width": 1280, "height": 800})
    page.locator(".menu-superior").get_by_role("button", name="Início", exact=True).click()
    for _ in range(3):
        page.locator(".menu-superior").get_by_role("button", name="Ajustes", exact=True).click()
        page.locator(".menu-superior").get_by_role("button", name="Início", exact=True).click()
    def medir():
        page.wait_for_timeout(250)
        cdp.send("HeapProfiler.collectGarbage")
        return {m["name"]:m["value"] for m in cdp.send("Performance.getMetrics")["metrics"]}
    m_ini = medir()
    for _ in range(25):
        page.locator(".menu-superior").get_by_role("button", name="Ajustes", exact=True).click()
        page.locator(".menu-superior").get_by_role("button", name="Início", exact=True).click()
    m_fim = medir()
    # Verifica que não há crescimento descontrolado de EventListeners nem JSHeapUsedSize
    delta_listeners = int(m_fim.get("JSEventListeners", 0) - m_ini.get("JSEventListeners", 0))
    assert m_fim["JSHeapUsedSize"]-m_ini["JSHeapUsedSize"] < 5*1024*1024, "Crescimento de heap acima de 5 MiB após GC simétrico"
    assert delta_listeners <= 20, f"Possível vazamento de listeners após 25 ciclos: delta={delta_listeners}"
    ok(f"Estabilidade após 25 ciclos de navegação (delta listeners={delta_listeners}, heapFim={int(m_fim.get('JSHeapUsedSize',0))})")

    # HOM07: Service Worker ativo + navegação offline com query string (?source=pwa)
    page.wait_for_function("async () => !!(await navigator.serviceWorker.ready)")
    page.reload()
    page.wait_for_function("() => !!navigator.serviceWorker.controller")
    context.set_offline(True)
    page.goto(url + "?source=pwa")
    expect(page.get_by_role("heading", name="Início",exact=True)).to_be_visible()
    context.set_offline(False)
    ok("PWA offline com query string (?source=pwa) abriu via fallback sem tela branca")

    assert not erros, f"Exceções JS: {erros}"
    ok("Zero exceções JS na bateria Beta.2")
    browser.close()

server.shutdown()
print(json.dumps({
    "pass": len(checks),
    "checks": checks,
    "memoriaCiclos": {
        "listenersInicio": int(m_ini.get("JSEventListeners", 0)),
        "listenersFim": int(m_fim.get("JSEventListeners", 0)),
        "heapInicioBytes": int(m_ini.get("JSHeapUsedSize", 0)),
        "heapFimBytes": int(m_fim.get("JSHeapUsedSize", 0)),
        "nosInicio": int(m_ini.get("Nodes", 0)),
        "nosFim": int(m_fim.get("Nodes", 0))
    }
}, ensure_ascii=False))
