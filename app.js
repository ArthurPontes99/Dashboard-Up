/* Dash Up TSI — partes comuns das páginas: topo, barra de navegação, avisos e conexão Bluetooth. */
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
  };
  const icon = (n, extra = "") =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${ICONS[n]}</svg>`;

  const TABS = [
    ["inicio", "Início", "home", ""], ["telas", "Telas", "screens", "telas/"], ["gravar", "Gravar", "rec", "log/"],
    ["graficos", "Gráficos", "chart", "datalog/"], ["atualizar", "Atualizar", "update", "atualizar/"],
  ];

  const body = document.body;
  const base = body.dataset.base || "";
  const current = body.dataset.page || "";

  // topo: marca + estado da conexão
  const top = document.createElement("header");
  top.className = "topbar";
  top.innerHTML = `<div class="topbar-in"><a class="brand" href="${base || "./"}"><span class="brand-mark">${icon("gauge")}</span>Dash Up TSI</a>
    <span class="conn" id="appConnChip" ${body.dataset.ble ? "" : "hidden"}><i></i><span>Desconectado</span></span></div>`;
  body.prepend(top);

  // barra de navegação de baixo
  const nav = document.createElement("nav");
  nav.className = "tabbar";
  nav.innerHTML = `<div class="tabbar-in">${TABS.map(([k, label, ic, href]) =>
    `<a class="tab ${k === current ? "on" : ""}" href="${base}${href || "./"}">${icon(ic)}<span>${label}</span></a>`).join("")}</div>`;
  body.append(nav);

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
    log: "6e7a0005-5d1c-4b8e-9f3a-2c4d0a1b7e01",
  };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const Dash = {
    device: null, svc: null, ctrl: null, info: {}, lastMsg: "", waiters: [], onDisconnect: null,
    supported: () => !!navigator.bluetooth,
    async pick() {
      this.device = await navigator.bluetooth.requestDevice({ filters: [{ services: [UUID.svc] }] });
      this.device.addEventListener("gattserverdisconnected", () => {
        this.ctrl = null;
        setConn("off");
        if (this.onDisconnect) this.onDisconnect();
      });
    },
    async open() {  // conecta (ou reconecta) ao dash já escolhido
      setConn("busy");
      const server = await this.device.gatt.connect();
      this.svc = await server.getPrimaryService(UUID.svc);
      this.ctrl = await this.svc.getCharacteristic(UUID.ctrl);
      await new Promise(r => setTimeout(r, 500));  // deixa o celular combinar o tamanho dos pacotes
      const txt = dec.decode(await (await this.svc.getCharacteristic(UUID.info)).readValue());
      this.info = Object.fromEntries(txt.split(";").map(p => p.split("=")));
      this.ctrl.addEventListener("characteristicvaluechanged", ev => {
        this.lastMsg = dec.decode(ev.target.value);
        for (const w of [...this.waiters]) if (w(this.lastMsg)) break;
      });
      await this.ctrl.startNotifications();
      setConn("on", "Dash " + (this.info.versao || ""));
      return this.info;
    },
    async connect() { await this.pick(); return this.open(); },
    char(name) { return this.svc.getCharacteristic(UUID[name]); },
    send(text) { return this.ctrl.writeValue(enc.encode(text)); },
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
    disconnect() { try { this.device && this.device.gatt.connected && this.device.gatt.disconnect(); } catch (_) {} },
    versionAtLeast(v) {
      const a = String(this.info.versao || "0").split(".").map(Number), b = String(v).split(".").map(Number);
      for (let i = 0; i < 2; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
      return true;
    },
  };

  // Mesma ordem do PARAMS no firmware (main.cpp): nome, unidade
  const PARAMS = [
    ["RPM", "rpm"], ["TURBO", "bar"], ["SONDA GERAL", "λ"], ["TEMP. MOTOR", "°C"], ["IAT", "°C"],
    ["VELOCIDADE", "km/h"], ["MARCHA", ""], ["AVANÇO IGN.", "graus"], ["TPS", "%"], ["TEMPO LIG.", "s"],
    ["MAP ABS", "bar"], ["PRESSÃO COMB.", "bar"], ["SONDA ALVO", "λ"], ["CORREÇÃO COMB.", "%"],
    ["CORREÇÃO LONG.", "%"], ["MALHA FECHADA", "código"], ["% ETANOL", "%"], ["COMBUSTÍVEL", "código"],
    ["BATERIA", "V"], ["FALHAS", ""],
  ];

  // Erros comuns do Bluetooth em português
  function bleError(e) {
    if (!e) return "erro desconhecido";
    if (e.name === "NotFoundError") return null;  // a pessoa fechou a lista sem escolher
    if (!navigator.bluetooth) return "este navegador não tem Bluetooth. No iPhone, abra pelo app Bluefy";
    return e.message || String(e);
  }

  window.App = { icon, notice, setConn, Dash, PARAMS, bleError, base };
})();
