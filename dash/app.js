/* Dash Up TSI — partes comuns das páginas: topo, barra de navegação, avisos e conexão Bluetooth.

   O site abre numa "casca" (index.html) que conecta ao dash uma vez e mostra cada aba dentro dela
   (uma moldura por aba, que fica aberta ao trocar de aba). A conexão Bluetooth mora na casca: as
   abas usam a mesma, então trocar de aba não desconecta e a gravação continua rodando. */
(function () {
  const ICONS = {
    gauge: '<path d="M4 15a8 8 0 1 1 16 0"/><path d="M12 15l4-5"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    screens: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M3 13h18M9 21h6M12 17v4"/>',
    rec: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.8" fill="currentColor"/>',
    chart: '<path d="M4 19V5M4 19h16"/><path d="M7 15l4-5 3 3 5-7"/>',
    update: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16.5 9"/>',
    err: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v6M12 16.5v.5"/>',
    bt: '<path d="M7 7l10 10-5 4V3l5 4L7 17"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h13l-2.5 4.5L18 13H5"/>',
    car: '<path d="M4 16v-4l2-5h12l2 5v4"/><path d="M3 16h18v2H3z"/><circle cx="7.5" cy="16" r="1.6"/><circle cx="16.5" cy="16" r="1.6"/><path d="M6 12h12"/>',
  };
  const icon = (n, extra = "") =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${ICONS[n]}</svg>`;

  // aba, nome, ícone, pasta no site, fora da barra de baixo (abre pelo Início)
  const TABS = [
    ["inicio", "Início", "home", "inicio/"], ["telas", "Telas", "screens", "telas/"], ["arrancada", "Arrancada", "flag", "arrancada/"],
    ["gravar", "Gravar", "rec", "log/"], ["graficos", "Gráficos", "chart", "analise/"], ["atualizar", "Atualizar", "update", "atualizar/"],
    ["veiculo", "Veículo", "car", "veiculo/", true],
  ];

  const body = document.body;
  const base = body.dataset.base || "";
  const current = body.dataset.page || "";
  const isShell = body.dataset.shell === "1";
  let host = null;  // a casca, quando esta página está dentro dela
  try { if (!isShell && window.parent !== window && parent.App && parent.App.shell) host = parent.App; } catch (_) {}
  const solo = new URLSearchParams(location.search).has("solo");  // abrir a página sozinha (testes)

  // página aberta sozinha (favorito ou link antigo): vai para a casca, que guarda a conexão
  if (!isShell && !host && !solo && current && /^https?:$/.test(location.protocol))
    location.replace(base + "#" + current + location.search);

  if (host) document.documentElement.classList.add("embed");
  else {
    // topo: marca + estado da conexão
    const top = document.createElement("header");
    top.className = "topbar";
    top.innerHTML = `<div class="topbar-in"><a class="brand" href="${isShell ? "#inicio" : base || "./"}"><span class="brand-mark" aria-hidden="true">NLW<i></i><i></i></span>Dash Up TSI</a>
      <button type="button" class="conn" id="appConnChip" ${body.dataset.ble ? "" : "hidden"}><i></i><span>Desconectado</span></button></div>`;
    body.prepend(top);

    // barra de navegação de baixo
    const nav = document.createElement("nav");
    nav.className = "tabbar";
    nav.innerHTML = `<div class="tabbar-in">${TABS.filter(t => !t[4]).map(([k, label, ic, path]) =>
      `<a class="tab ${k === current ? "on" : ""}" data-tab="${k}" href="${isShell ? "#" + k : base + path}">${icon(ic)}<span>${label}</span></a>`).join("")}</div>`;
    body.append(nav);
  }

  // avisos: notice(el, "ok" | "err" | "warn" | "info" | "", texto, detalhe técnico opcional)
  function notice(el, kind, text, detail) {
    if (!el) return;
    if (!text) { el.hidden = true; return; }
    el.hidden = false;
    el.className = "notice " + (kind || "");
    const ic = kind === "ok" ? "ok" : kind === "err" || kind === "warn" ? "err" : "info";
    el.innerHTML = `${icon(ic)}<div>${text}${detail ? `<br><code>${detail}</code>` : ""}</div>`;
  }

  function setConn(state, text) {
    const el = document.getElementById("appConnChip");
    if (!el) return;
    el.className = "conn " + (state === "on" ? "on" : state === "busy" ? "busy" : "");
    el.querySelector("span").textContent = text || (state === "on" ? "Conectado" : state === "busy" ? "Conectando…" : "Desconectado");
  }

  // ---------- conexão Bluetooth com o dash (Web Bluetooth: Bluefy no iPhone, Chrome no Android)
  const UUID = {
    svc: "6e7a0001-5d1c-4b8e-9f3a-2c4d0a1b7e01", ctrl: "6e7a0002-5d1c-4b8e-9f3a-2c4d0a1b7e01",
    data: "6e7a0003-5d1c-4b8e-9f3a-2c4d0a1b7e01", info: "6e7a0004-5d1c-4b8e-9f3a-2c4d0a1b7e01",
    log: "6e7a0005-5d1c-4b8e-9f3a-2c4d0a1b7e01", drag: "6e7a0006-5d1c-4b8e-9f3a-2c4d0a1b7e01",
    file: "6e7a0007-5d1c-4b8e-9f3a-2c4d0a1b7e01",  // arquivos do cartão (4.5)
  };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  // A conexão de verdade (uma só, na casca). Cada aba fala com ela por um "Dash" próprio (veja pageDash).
  const Core = {
    device: null, svc: null, ctrl: null, info: {}, lastMsg: "", waiters: [], connected: false,
    autoRetry: isShell,  // na casca: se cair, reconecta sozinho
    manual: false, retrying: false, opening: null, pages: new Set(),
    onDisconnect: null, onConnect: null,
    supported: () => !!navigator.bluetooth,
    async pick() {
      const dev = await navigator.bluetooth.requestDevice({ filters: [{ services: [UUID.svc] }] });
      if (dev !== this.device) {
        if (this.device) { this.manual = true; try { this.device.gatt.disconnect(); } catch (_) {} }
        dev.addEventListener("gattserverdisconnected", () => this._lost(dev));
        this.device = dev;
      }
    },
    open() {  // conecta (ou reconecta) ao dash já escolhido; duas chamadas juntas viram uma
      if (!this.opening) this.opening = this._open().finally(() => { this.opening = null; });
      return this.opening;
    },
    async _open() {
      this.manual = false;
      setConn("busy");
      try {
        const server = await this.device.gatt.connect();
        this.svc = await server.getPrimaryService(UUID.svc);
        this.ctrl = await this.svc.getCharacteristic(UUID.ctrl);
        await sleep(500);  // deixa o celular combinar o tamanho dos pacotes
        const txt = dec.decode(await (await this.svc.getCharacteristic(UUID.info)).readValue());
        this.info = Object.fromEntries(txt.split(";").map(p => p.split("=")));
        this.ctrl.addEventListener("characteristicvaluechanged", this._onCtrl);
        await this.ctrl.startNotifications();
      } catch (e) {
        setConn("off");
        throw e;
      }
      this.connected = true;
      setConn("on", "Dash " + (this.info.versao || ""));
      this._emit("onConnect", this.info);
      return this.info;
    },
    _onCtrl(ev) {
      Core.lastMsg = dec.decode(ev.target.value);
      for (const w of [...Core.waiters]) if (w(Core.lastMsg)) break;
    },
    async connect() {  // já conectado: usa a mesma conexão; senão abre a lista do Bluetooth
      if (this.connected) return this.info;
      await this.pick();
      return this.open();
    },
    _lost(dev) {
      if (dev !== this.device) return;
      const was = this.connected;
      this.connected = false;
      this.ctrl = null;
      setConn("off");
      if (was) this._emit("onDisconnect", { manual: this.manual });
      if (this.autoRetry && !this.manual) this._retry();
    },
    async _retry() {  // tenta voltar a cada 2 s até conseguir (o carro pode ter sido desligado)
      if (this.retrying) return;
      this.retrying = true;
      while (this.device && !this.connected && !this.manual) {
        setConn("busy", "Reconectando…");
        try { await this.open(); break; } catch (_) {}
        if (this.manual) break;
        setConn("busy", "Reconectando…");
        await sleep(2000);
      }
      this.retrying = false;
      if (!this.connected) setConn("off");
    },
    char(name) { return this.svc.getCharacteristic(UUID[name]); },
    send(text) { return this.ctrl.writeValue(enc.encode(String(text))); },
    bytes(u8) { return new Uint8Array(u8); },  // cópia feita aqui (o Bluetooth do Bluefy mora na casca)
    waitMsg(cond, ms, what) {  // espera uma resposta do dash (ou um "ERR ...")
      return new Promise((resolve, reject) => {
        const t = setTimeout(() => { done(); reject(new Error(what || "o dash não respondeu a tempo")); }, ms);
        const w = m => {
          if (m.startsWith("ERR")) { done(); reject(new Error(m.slice(4) || "erro no dash")); return true; }
          if (cond(m)) { done(); resolve(m); return true; }
          return false;
        };
        const done = () => { clearTimeout(t); this.waiters = this.waiters.filter(x => x !== w); };
        this.waiters.push(w);
      });
    },
    disconnect() {  // a pessoa pediu: não reconecta sozinho
      this.manual = true;
      try { this.device && this.device.gatt.connected && this.device.gatt.disconnect(); } catch (_) {}
    },
    versionAtLeast(v) {
      const a = String(this.info.versao || "0").split(".").map(Number), b = String(v).split(".").map(Number);
      for (let i = 0; i < 2; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
      return true;
    },
    _emit(name, arg) {
      for (const p of [this, ...this.pages]) {
        const f = p[name];
        if (typeof f === "function") { try { f(arg); } catch (e) { console.error(e); } }
      }
    },
  };

  // "Dash" de uma aba dentro da casca: usa a conexão da casca.
  //   Dash.whenConnected(fn): chama fn agora (se já conectado) e a cada vez que conectar/reconectar.
  //   Dash.onDisconnect = fn({ manual }): conexão caiu (a casca já está tentando voltar) ou a pessoa desconectou.
  function pageDash(core) {
    const D = {
      onDisconnect: null, onConnect: null,
      get info() { return core.info; }, get ctrl() { return core.ctrl; }, get lastMsg() { return core.lastMsg; },
      get connected() { return core.connected; },
      supported: () => core.supported(),
      connect: () => core.connect(),
      open: () => core.connected ? Promise.resolve(core.info) : core.open(),
      char: n => core.char(n),
      send: t => core.send(String(t)),
      bytes: u8 => core.bytes(u8),
      waitMsg: (c, ms, w) => core.waitMsg(c, ms, w),
      disconnect() {},  // a conexão é da casca: a aba não derruba
      versionAtLeast: v => core.versionAtLeast(v),
      whenConnected(fn) {
        const prev = D.onConnect;
        D.onConnect = info => { if (prev) prev(info); fn(info); };
        if (core.connected) fn(core.info);
      },
    };
    core.pages.add(D);
    window.addEventListener("pagehide", () => core.pages.delete(D));
    return D;
  }
  const Dash = host ? pageDash(host.Dash) : Core;
  if (!host) Core.whenConnected = function (fn) {
    const prev = this.onConnect;
    this.onConnect = info => { if (prev) prev(info); fn(info); };
    if (this.connected) fn(this.info);
  };

  // Mesma ordem do PARAMS no firmware (main.cpp): nome, unidade
  const PARAMS = [
    ["RPM", "rpm"], ["TURBO", "bar"], ["SONDA GERAL", "λ"], ["TEMP. MOTOR", "°C"], ["IAT", "°C"],
    ["VELOCIDADE", "km/h"], ["MARCHA", ""], ["AVANÇO IGN.", "graus"], ["TPS", "%"], ["TEMPO LIG.", "s"],
    ["MAP ABS", "bar"], ["PRESSÃO COMB.", "bar"], ["SONDA ALVO", "λ"], ["CORREÇÃO COMB.", "%"],
    ["CORREÇÃO LONG.", "%"], ["MALHA FECHADA", "código"], ["% ETANOL", "%"], ["COMBUSTÍVEL", "código"],
    ["BATERIA", "V"], ["FALHAS", ""], ["VEL. GPS", "km/h"],
  ];

  // Erros comuns do Bluetooth em português
  function bleError(e) {
    if (!e) return "erro desconhecido";
    if (e.name === "NotFoundError") return null;  // a pessoa fechou a lista sem escolher
    if (!Dash.supported()) return "este navegador não tem Bluetooth. No iPhone, abra pelo app Bluefy";
    return e.message || String(e);
  }

  // trocar de aba: dentro da casca troca a moldura (a conexão continua); sozinha, navega
  function go(tab, query) {
    if (host) return host.go(tab, query);
    const t = TABS.find(x => x[0] === tab) || TABS[0];
    if (isShell) location.hash = t[0] + (query ? "?" + query : "");
    else location.href = base + t[3] + (query ? "?" + query : "");
  }

  // dentro da casca, links para outras abas (ex.: os cartões do Início) trocam de aba em vez de navegar
  if (host) document.addEventListener("click", ev => {
    const a = ev.target.closest && ev.target.closest("a[href]");
    if (!a || a.target || ev.defaultPrevented) return;
    const url = new URL(a.href, location.href), root = new URL(host.root);
    if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) return;
    const rel = url.pathname.slice(root.pathname.length);
    const t = TABS.find(x => x[3] === rel) || (rel === "" ? TABS[0] : null);
    if (!t) return;
    ev.preventDefault();
    host.go(t[0], url.search.slice(1));
  });

  window.App = { icon, notice, setConn, Dash, PARAMS, bleError, base, TABS, go, shell: isShell, embedded: !!host };
})();
