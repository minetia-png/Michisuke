// みちすけ（Issue #150）の画面。決まりは core.js（window.CL_MICHI）。
// 設定（API キー・使う人の前提を含む）・会話は、この端末のブラウザの IndexedDB（crypto_lab_michi）にだけ置く。
// 6 つのルートのデータは、同じ住所のファイル（data/ か ../src/）を <script> で読むだけ（書き換えない）。
// AI へはこのブラウザから Anthropic の API へ直接送る。送るのは「送る」を押したときだけ。開いたとき・開いていない間は何も送らない。
// IndexedDB・最新か確かめる・iPhone のアイコン・新しい版の知らせは、しらせ番を元にした（2026-12-09）。
"use strict";
(function () {
  const C = window.CL_MICHI;
  const M = window.CL_CLAUDE;   // モデルの系統と版（claude_models.js）
  const $ = (id) => document.getElementById(id);
  const esc = C.esc;

  // ---- IndexedDB（kv・chat）。開けないときは開いている間だけ覚える ----
  const DB_NAME = "crypto_lab_michi";
  const STORES = ["kv", "chat"];
  const mem = Object.fromEntries(STORES.map((s) => [s, new Map()]));
  let dbp = null, memOnly = false;
  function db() {
    if (!dbp) {
      dbp = new Promise((resolve, reject) => {
        if (!window.indexedDB) { reject(new Error("IndexedDB がありません")); return; }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const d = req.result;
          if (!d.objectStoreNames.contains("kv")) d.createObjectStore("kv");
          for (const s of STORES.slice(1)) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s, { keyPath: "id" });
        };
        req.onsuccess = () => { req.result.onversionchange = () => req.result.close(); resolve(req.result); };
        req.onerror = () => reject(req.error);
        req.onblocked = () => reject(new Error("IndexedDB が開けません（ほかのタブが使っています）"));
        // iPhone の Safari で open の返事が来ないことがある。4 秒で見切る
        setTimeout(() => reject(new Error("IndexedDB の返事がありません")), 4000);
      }).catch((e) => { memOnly = true; throw e; });
    }
    return dbp;
  }
  async function tx(store, mode, fn) {
    let d;
    try { d = await db(); } catch (e) { return undefined; }
    return new Promise((resolve, reject) => {
      const t = d.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => resolve(r && "result" in r ? r.result : undefined);
      // 1 つの書き込みが失敗したときは t.error がまだ null のことがある。null で断ると、知らせが「null」になる
      t.onerror = (ev) => reject(t.error || (ev && ev.target && ev.target.error) || new Error("この端末に書き込めませんでした（IndexedDB）"));
      t.onabort = () => reject(t.error || new Error("この端末への書き込みが取り消されました（IndexedDB）"));
    });
  }
  const keyOf = (store, v, k) => (store === "kv" ? k : v.id);
  async function put(store, v, k) {
    mem[store].set(keyOf(store, v, k), v);
    await tx(store, "readwrite", (s) => (store === "kv" ? s.put(v, k) : s.put(v)));
  }
  async function get(store, k) {
    const v = await tx(store, "readonly", (s) => s.get(k));
    return memOnly ? mem[store].get(k) : v;
  }
  async function del(store, k) {
    mem[store].delete(k);
    await tx(store, "readwrite", (s) => s.delete(k));
  }
  async function all(store) {
    const v = await tx(store, "readonly", (s) => s.getAll());
    return memOnly ? [...mem[store].values()] : v || [];
  }

  // ---- 状態 ----
  // topic: いま相談している種類。profile: 使う人の前提（相談のたびに AI に送る）
  let settings = { apiKey: "", model: C.DEFAULT_MODEL, modelV: M.MODEL_V, profile: "", topic: C.TOPICS[0].id };
  let spend = { usd: 0, calls: 0 };
  let chat = [];            // 会話（古い順。6 つの種類の全部）: { id, at, topic, role: user・assistant, text, picks: [{id, why}], reads, bad }
  let busy = false;
  const data = {};          // 種類の id → 読めたデータ（window.CRYPTO_LAB_…）
  const ui = { tab: "chat" };
  const today = () => C.localDate(Date.now());

  // ---- 6 つのルートのデータを読む（同じ住所の <script>。data/ に無ければ ../src/ を試す）----
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => { s.remove(); reject(new Error(src)); };
      document.head.appendChild(s);
    });
  }
  let dataBase = "";        // データを読めた置き場（data/ か ../src/）。図と絞り込みの画面のファイルも、ここから読む（#188）
  async function loadData() {
    let base = "";
    for (const t of C.TOPICS) {
      try {
        if (base) await loadScript(base + t.file);
        else {
          try { await loadScript(C.DATA_DIRS[0] + t.file); base = C.DATA_DIRS[0]; }
          catch (e) { await loadScript(C.DATA_DIRS[1] + t.file); base = C.DATA_DIRS[1]; }
        }
      } catch (e) { /* この種類は使えない（画面にそう出す） */ }
      const v = window[t.global];
      if (v && typeof v === "object") data[t.id] = v;
    }
    dataBase = base;
  }
  // 図と絞り込み（#188）の画面のファイル。開いたときには読まず、その種類を出すときに 1 度だけ読む
  const viewLoads = {};
  function loadView(topicId) {
    return C.viewFiles(topicId).reduce((p, f) => p.then(() => {
      if (!viewLoads[f]) viewLoads[f] = loadScript((dataBase || C.DATA_DIRS[0]) + f).catch((e) => { delete viewLoads[f]; throw e; });
      return viewLoads[f];
    }), Promise.resolve());
  }

  // ---- AI に送る。道具（read_items）を頼まれたら、この端末のデータから返して続ける。返すのは { text, cut, reads: 読んだ id } ----
  /** 送る時に使うモデルの版（系統を選んでいれば、いちばん新しい版）。 */
  const pickModel = () => M.resolve(settings.model, settings.apiKey);
  async function callAi(o) {
    const model = o.model || await pickModel();   // 続きを頼む間も同じ版のまま（前の返事の考えは、同じモデルにしか返せない）
    const messages = o.messages.slice();
    const reads = [];
    for (let round = 0; ; round++) {
      // 道具の往復が上限に着いたら、道具を使わずに答えてもらう
      const last = round >= C.TOOL_ROUNDS;
      const r = C.buildRequest(Object.assign({}, settings, { model }), Object.assign({}, o, { messages, toolChoice: last ? { type: "none" } : null }));
      let res;
      try {
        res = await fetch(r.url, { method: "POST", headers: r.headers, body: JSON.stringify(r.body), credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store" });
      } catch (e) {
        throw new Error("AI に届きませんでした。ネットにつながっていないか、このページを配ったサイトの決まり（CSP）が Anthropic への通信を許していません: " + e.message);
      }
      const v = await res.json().catch(() => ({}));
      if (res.ok && v.usage) {
        spend = { usd: spend.usd + C.costOf(r.body.model, v.usage), calls: spend.calls + 1 };
        await put("kv", spend, "spend").catch(() => {});   // 使った額を残せなくても、届いた返事は捨てない
      }
      if (!res.ok) throw new Error("AI の返事がエラーでした（" + res.status + "）: " + ((v.error && v.error.message) || "（説明なし）"));
      const rep = C.readReply(v);
      if (rep.uses.length && !last) {
        const results = rep.uses.map((u) => o.run(u));
        for (const u of rep.uses) for (const id of (Array.isArray(u.input.ids) ? u.input.ids : []).slice(0, C.READ_MAX_IDS)) if (typeof id === "string" && !reads.includes(id)) reads.push(id);
        if (o.onRead) o.onRead(reads);
        messages.push({ role: "assistant", content: v.content }, C.toolResults(rep.uses, results));
        continue;
      }
      if (!rep.text.trim()) throw new Error(rep.cut ? "AI の返事が、文を書き始める前に長さの上限で切れました。もう一度送ってください" : "AI の返事に文がありませんでした。もう一度送ってください");
      return { text: rep.text, cut: rep.cut, reads };
    }
  }

  // ---- タブ ----
  function show(tab) {
    ui.tab = tab;
    for (const b of document.querySelectorAll(".tabs button")) b.classList.toggle("on", b.dataset.tab === tab);
    $("chatView").hidden = tab !== "chat";
    $("browseView").hidden = tab !== "browse";
    $("settingsView").hidden = tab !== "settings";
    render();
    if (tab === "chat") scrollChat(); else $("main").scrollTop = 0;
  }
  function render() {
    if (ui.tab === "chat") renderChat();
    if (ui.tab === "browse") renderBrowse();
    if (ui.tab === "settings") renderSettings();
  }
  for (const b of document.querySelectorAll(".tabs button")) b.addEventListener("click", () => show(b.dataset.tab));

  // ---- 相談（チャット）----
  function scrollChat() { const m = $("main"); m.scrollTop = m.scrollHeight; }
  const topicChat = (id) => chat.filter((m) => m.topic === id);
  /** 薦めた物のカード。リンクは、この端末のデータにある公式のページ（AI が書いた URL は使わない）。 */
  function pickHtml(topicId, p, i) {
    const c = data[topicId] ? C.cardOf(topicId, data[topicId], p.id, today()) : null;
    if (!c) return '<li class="pick gone"><p class="note">' + esc(p.id) + "（いまのデータにはありません）</p></li>";
    return '<li class="pick s-' + esc(c.state.key) + '"><div class="pickTop"><span class="rank">' + (i + 1) + '</span><span class="head">' + esc(c.head) + "</span>" +
      (c.state.text ? '<span class="state">' + esc(c.state.text) + "</span>" : "") + "</div><h3>" + esc(c.title) + "</h3>" +
      (p.why ? '<p class="why">💡 ' + esc(p.why) + "</p>" : "") + (c.sub ? '<p class="sub">' + esc(c.sub) + "</p>" : "") +
      (c.url ? '<p class="link"><a href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer">↗ 公式のページ</a>' + (c.searchOnly ? "（検索の要約だけで確かめた値）" : "") + "</p>"
        : '<p class="note">公式のページは、データに入っていません（出典未確認）</p>') + "</li>";
  }
  function renderChat() {
    const tp = C.topicOf(settings.topic), d = data[tp.id], list = topicChat(tp.id);
    $("topicChips").innerHTML = C.TOPICS.map((t) => '<button type="button" class="chip' + (t.id === tp.id ? " on" : "") + '" data-topic="' + t.id + '" aria-pressed="' + (t.id === tp.id) + '"' +
      (busy ? " disabled" : "") + ">" + esc(t.icon + " " + t.name) + "</button>").join("");
    if (d) {
      const o = C.overview(tp.id, d, today());
      $("dataNote").textContent = tp.icon + " " + tp.full + "のデータ: " + o.count + " 件" + (tp.dated ? "（いま使える " + o.open + "・終わった " + o.ended + "）" : "") +
        "・調べた日 " + (o.asof || "不明") + "。" + tp.warn + "。";
    } else $("dataNote").textContent = "⚠️ " + tp.full + "のデータを読めませんでした（ネットにつないで開き直してください）。";
    $("keyHint").hidden = !!settings.apiKey;
    $("chatGo").disabled = busy || !d;
    $("chatClear").hidden = !list.length;
    $("chatIn").placeholder = "例: " + tp.examples[0];
    $("chatLog").innerHTML = list.length ? list.map((m) => {
      if (m.role === "user") return '<div class="msg me"><p>' + esc(m.text) + "</p></div>";
      return '<div class="msg ai"><p>' + esc(m.text) + "</p>" +
        (m.picks && m.picks.length ? '<ol class="picks">' + m.picks.map((p, i) => pickHtml(m.topic, p, i)).join("") + "</ol>" : "") +
        (m.bad ? '<p class="note">⚠️ 返事の中の「薦めた物」の形が読めなかったので、カードを出していません。</p>' : "") +
        (m.reads && m.reads.length ? '<p class="note">📖 細かい中身を読んだ物: ' + m.reads.length + " 件</p>" : "") + "</div>";
    }).join("") : '<div class="msg ai"><p>こんにちは。みちすけです。' + esc(tp.full) + "のデータの中から、あなたに合う" + esc(tp.unit) + "を一緒に探します。" +
      "聞きたいことを書いてください（" + esc(tp.ask) + " が分かると、合う物を選びやすくなります）。</p>" +
      '<p class="exRow">' + tp.examples.map((x, i) => '<button type="button" class="ex" data-ex="' + i + '">' + esc(x) + "</button>").join("") + "</p></div>";
  }
  async function keepChat(m) {
    chat.push(m);
    try {
      await put("chat", m);
      while (chat.length > C.MAX_CHAT) await del("chat", chat.shift().id);
    } catch (e) { /* 会話だけ残せなかった */ }
  }
  async function sendChat() {
    if (busy) return;
    $("chatErr").textContent = "";
    const tp = C.topicOf(settings.topic), d = data[tp.id];
    const text = $("chatIn").value.trim();
    if (!text) { $("chatErr").textContent = "相談する文を書いてください"; return; }
    if (!settings.apiKey) { $("chatErr").textContent = "🔑 先に ⚙️ 設定で API キーを入れてください"; return; }
    if (!d) { $("chatErr").textContent = "データを読めていないので、送れません"; return; }
    const day = today();
    const cat = C.catalog(tp.id, d, day), hist = C.historyMessages(chat, tp.id);
    busy = true;
    const mine = { id: C.newId(), at: Date.now(), topic: tp.id, role: "user", text: text.slice(0, C.MAX_INPUT) };
    await keepChat(mine);
    $("chatIn").value = "";
    renderChat();
    scrollChat();
    const t0 = Date.now();
    let reading = 0;
    const tick = setInterval(() => { $("chatMsg").textContent = (reading ? "📖 データの細かい中身を読んでいます（" + reading + " 件）… " : "💬 考えています… ") + Math.round((Date.now() - t0) / 1000) + " 秒"; }, 500);
    try {
      const model = await pickModel();
      const rep = await callAi({ model, system: C.systemFor(tp.id, cat), maxTokens: C.MAX_TOKENS, tools: C.toolsFor(cat),
        messages: hist.concat([{ role: "user", content: C.userText(text, settings.profile, day) }]),
        run: (u) => C.runTool(tp.id, d, u.name, u.input, day), onRead: (ids) => { reading = ids.length; } });
      const got = C.parseAnswer(rep.text, cat.ids);
      await keepChat({ id: C.newId(), at: Date.now(), topic: tp.id, role: "assistant", text: got.text + (rep.cut ? "\n（返事が長くて、途中で切れました）" : ""),
        picks: got.picks, reads: rep.reads, bad: got.bad, model });
      $("chatMsg").textContent = "";
    } catch (e) {
      $("chatMsg").textContent = "";
      $("chatErr").textContent = "送れませんでした: " + ((e && e.message) || e);
      // 返事の無かった話は会話から外し、もう一度送れるように欄へ戻す
      chat = chat.filter((m) => m !== mine);
      await del("chat", mine.id).catch(() => {});
      if (!$("chatIn").value) $("chatIn").value = text;
    } finally {
      clearInterval(tick);
      busy = false;
      if (ui.tab === "chat") { renderChat(); scrollChat(); }
    }
  }
  $("chatGo").addEventListener("click", sendChat);
  // PC では Ctrl（⌘）＋ Enter で送る。Enter だけは改行（日本語の変換の確定とぶつからないように）
  $("chatIn").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.isComposing) { e.preventDefault(); sendChat(); } });
  $("topicChips").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-topic]");
    if (!b || busy) return;
    settings.topic = C.validTopic(b.dataset.topic);
    $("chatErr").textContent = "";
    await saveSettings().catch(() => {});
    renderChat();
    scrollChat();
  });
  // 例の文は、欄に入れるだけ（押しても送らない）
  $("chatLog").addEventListener("click", (e) => {
    const b = e.target.closest("[data-ex]");
    if (!b) return;
    $("chatIn").value = C.topicOf(settings.topic).examples[+b.dataset.ex] || "";
    $("chatIn").focus();
  });
  $("chatClear").addEventListener("click", async () => {
    const tp = C.topicOf(settings.topic), list = topicChat(tp.id);
    if (busy || !list.length || !confirm(tp.full + "の相談（" + list.length + " 個）を、この端末から消しますか？")) return;
    chat = chat.filter((m) => m.topic !== tp.id);
    for (const m of list) await del("chat", m.id).catch(() => {});
    renderChat();
  });

  $("goBrowse").addEventListener("click", () => show("browse"));

  // ---- キーなしで探す（#184）。AI を呼ばない。この端末のデータを C.browse で絞って並べるだけ ----
  // 種類は相談と同じ settings.topic を使う。探す言葉と「終わった物も出す」は覚えない（開いている間だけ）
  function browseCard(c, i) {
    return '<li class="pick s-' + esc(c.state.key) + '"><div class="pickTop"><span class="rank">' + (i + 1) + '</span><span class="head">' + esc(c.head) + "</span>" +
      (c.state.text ? '<span class="state">' + esc(c.state.text) + "</span>" : "") + "</div><h3>" + esc(c.title) + "</h3>" +
      (c.sub ? '<p class="sub">' + esc(c.sub) + "</p>" : "") +
      (c.bits && c.bits.length ? '<p class="bits">' + c.bits.map((b) => "<span>" + esc(b) + "</span>").join("") + "</p>" : "") +
      (c.url ? '<p class="link"><a href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer">↗ 公式のページ</a>' + (c.searchOnly ? "（検索の要約だけで確かめた値）" : "") + "</p>"
        : '<p class="note">公式のページは、データに入っていません（出典未確認）</p>') + "</li>";
  }
  function renderBrowse() {
    const tp = C.topicOf(settings.topic);
    $("browseChips").innerHTML = C.TOPICS.map((t) => '<button type="button" class="chip' + (t.id === tp.id ? " on" : "") + '" data-topic="' + t.id + '" aria-pressed="' + (t.id === tp.id) + '">' +
      esc(t.icon + " " + t.name) + "</button>").join("");
    const mode = C.validBrowseMode(ui.browseMode);
    for (const b of $("browseModes").querySelectorAll("[data-mode]")) { const on = b.dataset.mode === mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); }
    $("webPane").hidden = mode !== "map";
    $("wordsPane").hidden = mode !== "words";
    if (mode === "map") renderWeb(tp); else renderWords(tp);
  }

  // ---- 図と絞り込み（#188）。本体の画面（window.CL.<mod>）を #webRoutes に描く。押す・選ぶの扱いも本体の画面がする ----
  let webMod = null;        // いま #webRoutes に描いている本体の画面の名前
  let webWant = "";         // 最後に出そうとした種類（読み込みの途中で種類を替えたときに、古いほうを描かない）
  async function renderWeb(tp) {
    const el = $("webRoutes"), v = C.VIEWS[tp.id];
    webWant = tp.id;
    if (!data[tp.id]) { unmountWeb(); el.innerHTML = ""; $("webNote").textContent = "⚠️ " + tp.full + "のデータを読めませんでした（ネットにつないで開き直してください）。"; return; }
    const CL = window.CL || {};
    if (!CL[v.mod]) {
      $("webNote").textContent = "🔄 " + tp.full + "の画面を読んでいます…";
      try { await loadView(tp.id); }
      catch (e) {
        if (webWant !== tp.id) return;
        unmountWeb(); el.innerHTML = "";
        $("webNote").textContent = "⚠️ " + tp.full + "の画面のファイルを読めませんでした（ネットにつないで開き直すか、🔤 言葉で探す を使ってください）。";
        return;
      }
      if (webWant !== tp.id || ui.tab !== "browse" || C.validBrowseMode(ui.browseMode) !== "map") return;
    }
    const mod = (window.CL || {})[v.mod];
    if (!mod || typeof mod.mount !== "function") { $("webNote").textContent = "⚠️ " + tp.full + "の画面を出せませんでした。"; return; }
    if (webMod && webMod !== v.mod) unmountWeb();
    $("webNote").textContent = tp.icon + " " + tp.full + "（ウェブの crypto_lab と同じ画面）";
    try { mod.mount(el, {}); webMod = v.mod; }
    catch (e) { el.innerHTML = ""; webMod = null; $("webNote").textContent = "⚠️ " + tp.full + "の画面を描けませんでした: " + ((e && e.message) || e); }
  }
  function unmountWeb() {
    const mod = webMod && (window.CL || {})[webMod];
    if (mod && typeof mod.unmount === "function") { try { mod.unmount(); } catch (e) { /* 外せなくても描き替える */ } }
    webMod = null;
  }
  $("browseModes").addEventListener("click", (e) => {
    const b = e.target.closest("[data-mode]");
    if (!b) return;
    ui.browseMode = C.validBrowseMode(b.dataset.mode);
    renderBrowse();
  });

  function renderWords(tp) {
    const d = data[tp.id];
    if (!d) { $("browseNote").textContent = "⚠️ " + tp.full + "のデータを読めませんでした（ネットにつないで開き直してください）。"; $("browseList").innerHTML = ""; return; }
    // 地域と並べ方（#200）: 都道府県の付いた物がある種類だけ、欄を出す。選んだ地域が次の種類に無ければ「すべて」に戻る。選び方は覚えない
    const areas = C.browseAreas(tp.id, d);
    $("browseBy").hidden = !areas.length;
    const r = C.browse(tp.id, d, today(), { q: $("browseQ").value, ended: $("browseEnded").checked, area: $("browseArea").value, sort: $("browseSort").value });
    $("browseArea").innerHTML = '<option value="all">地域: すべて</option><option value="national">地域: 全国の物だけ</option>' +
      areas.map((p) => '<option value="' + esc(p[0]) + '">' + esc(p[0]) + "（" + p[1] + "）＋ 全国</option>").join("");
    $("browseArea").value = r.area;
    const o = C.overview(tp.id, d, today());
    const by = (r.words.length ? "「" + r.words.join(" ") + "」" : "") + (r.area === "all" ? "" : "［" + (r.area === "national" ? "全国の物だけ" : r.area + " ＋ 全国") + "］");
    $("browseNote").textContent = tp.icon + " " + tp.full + ": " + (by ? by + "に合う " + r.matched + " 件／" : "") + "全部 " + r.total + " 件" +
      (tp.dated ? "（いま使える " + o.open + "）" : "") + "。出しているのは " + r.cards.length + " 件" + (r.hiddenEnded ? "（終わった " + r.hiddenEnded + " 件を隠しています）" : "") +
      "・調べた日 " + (o.asof || "不明") + "。";
    $("browseList").innerHTML = r.cards.length ? r.cards.map(browseCard).join("") : '<li class="pick gone"><p class="note">合う物がありません。言葉を減らすか、地域を「すべて」にするか、「終わった物も出す」を試してください。</p></li>';
  }
  $("browseChips").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-topic]");
    if (!b) return;
    settings.topic = C.validTopic(b.dataset.topic);
    await saveSettings().catch(() => {});
    renderBrowse();
  });
  $("browseQ").addEventListener("input", renderBrowse);
  $("browseEnded").addEventListener("change", renderBrowse);
  $("browseArea").addEventListener("change", renderBrowse);
  $("browseSort").addEventListener("change", renderBrowse);

  // ---- 設定 ----
  function renderSettings() {
    $("apiKey").value = settings.apiKey ? "••••••••" + settings.apiKey.slice(-4) : "";
    const known = C.MODELS.some((m) => m[0] === settings.model);
    $("model").innerHTML = C.MODELS.map((m) => '<option value="' + m[0] + '">' + esc(m[1]) + "</option>").join("") + '<option value="__other">その他（名前を書く）</option>';
    $("model").value = known ? settings.model : "__other";
    $("modelOther").hidden = known;
    if (!known) $("modelOther").value = settings.model;
    $("profile").value = settings.profile;
    $("spendNow").textContent = C.usd(spend.usd) + "（" + spend.calls + " 回。返事に付く使ったトークン数から、この端末で数えた概算。本当の請求は Anthropic の Console で）";
    const day = today();
    $("dataList").innerHTML = C.TOPICS.map((t) => {
      const d = data[t.id];
      if (!d) return "<li><b>" + esc(t.icon + " " + t.full) + "</b>: ⚠️ 読めませんでした</li>";
      const o = C.overview(t.id, d, day);
      return "<li><b>" + esc(t.icon + " " + t.full) + "</b>: " + o.count + " 件" + (t.dated ? "（いま使える " + o.open + "）" : "") + "・調べた日 " + esc(o.asof || "不明") + "<br>" + esc(t.warn) + "</li>";
    }).join("");
    $("dataNow").textContent = "会話 " + chat.length + " 個（" + C.MAX_CHAT + " 個まで。超えると古いものから落とします）";
    $("verNow").textContent = C.shortVersion(C.APP_VERSION);
  }
  async function saveSettings() { await put("kv", settings, "settings"); }
  $("saveKey").addEventListener("click", async () => {
    const v = $("apiKey").value.trim();
    if (v.startsWith("••••")) return;
    if (!C.validKey(v)) { alert("API キーの形が違います"); return; }
    settings.apiKey = v;
    await saveSettings();
    renderSettings();
  });
  $("clearKey").addEventListener("click", async () => {
    if (!confirm("API キーをこの端末から消しますか？")) return;
    settings.apiKey = "";
    await saveSettings();
    renderSettings();
  });
  $("apiKey").addEventListener("focus", () => { if ($("apiKey").value.startsWith("••••")) $("apiKey").value = ""; });
  $("model").addEventListener("change", async () => {
    const v = $("model").value;
    $("modelOther").hidden = v !== "__other";
    if (v !== "__other") { settings.model = v; await saveSettings(); }
    else $("modelOther").focus();
  });
  $("modelOther").addEventListener("change", async () => {
    const v = $("modelOther").value.trim();
    if (!C.validModel(v)) { alert("モデルの名前は、英数字と - . _ だけです"); return; }
    settings.model = v;
    await saveSettings();
  });
  $("profile").addEventListener("change", async () => {
    settings.profile = C.validProfile($("profile").value);
    $("profile").value = settings.profile;
    await saveSettings();
    $("profileMsg").textContent = settings.profile ? "✅ 覚えました（次の相談から送ります）" : "空にしました（前提は送りません）";
  });
  $("resetAll").addEventListener("click", async () => {
    if (!confirm("API キー・使う人の前提・会話を、この端末から全部消します。よいですか？")) return;
    for (const s of STORES) mem[s].clear();
    try { (await db()).close(); } catch (e) { /* 開けていなければそのまま */ }
    await new Promise((resolve) => { const r = indexedDB.deleteDatabase(DB_NAME); r.onsuccess = r.onerror = r.onblocked = () => resolve(); });
    location.reload();
  });

  // ---- 最新か確かめる（しらせ番と同じ形）----
  const PAGE_FILES = ["./", "index.html", "claude_models.js", "core.js", "app.js", "style.css", "routes.css", "manifest.webmanifest", "icon.svg", "icon-maskable.svg"];
  $("checkVer").addEventListener("click", async () => {
    const msg = $("verMsg");
    if (location.protocol === "file:") { msg.textContent = "📁 ファイルから開いているので確かめられません"; return; }
    $("checkVer").disabled = true;
    msg.textContent = "🔄 確かめています…";
    try {
      const res = await fetch("sw.js?fresh=" + Date.now(), { cache: "no-store", credentials: "omit" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const latest = C.parseSwVersion(await res.text());
      if (!latest) throw new Error("バージョンを読めませんでした");
      if (latest === C.APP_VERSION) { msg.textContent = "✅ 最新です（" + C.shortVersion(latest) + "）"; return; }
      // 出した直後は、配るサイトが前のファイルを返すことがある。古いほうへ「更新」しない（#196）
      if (C.isOlder(latest, C.APP_VERSION)) {
        msg.textContent = "⏳ 今動いているのは " + C.shortVersion(C.APP_VERSION) + " です。サイトからは前の " + C.shortVersion(latest) + " が返ってきたので、更新しませんでした。10 分ほどおいて、もう一度確かめてください";
        return;
      }
      msg.textContent = "🆕 " + C.shortVersion(latest) + " があります。更新しています…";
      await Promise.all(PAGE_FILES.map((u) => fetch(u, { cache: "reload", credentials: "omit" }).catch(() => null)));
      const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration().catch(() => null) : null;
      if (reg) await new Promise((resolve) => { navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }); setTimeout(resolve, 5000); reg.update().catch(resolve); });
      location.reload();
    } catch (e) {
      msg.textContent = "⚠️ 確かめられませんでした（" + ((e && e.message) || e) + "）";
    } finally {
      $("checkVer").disabled = false;
    }
  });

  // ---- iPhone のホーム画面のアイコン（icon.svg を 180px の PNG に描いて差し替える） ----
  function touchIcon() {
    const img = new Image();
    img.onload = () => {
      try {
        const cv = document.createElement("canvas");
        cv.width = cv.height = 180;
        const g = cv.getContext("2d");
        g.fillStyle = "#237a36";
        g.fillRect(0, 0, 180, 180);
        g.drawImage(img, -12, -12, 204, 204);   // 角の丸い地の外の余白を切って、四角いっぱいにする（角は iPhone が丸める）
        $("touchIcon").href = cv.toDataURL("image/png");
      } catch (e) { /* 描けなければ SVG のまま */ }
    };
    img.src = "icon.svg";
  }

  // ---- 新しい版を自分で見つける（しらせ番と同じ形）----
  // 開いたとき・表に戻ったときに自分の sw.js を見に行き（同じ住所だけ）、新しい Service Worker に入れ替わったら「更新」のボタンを出す。
  function showUpdateBar() {
    if (document.getElementById("updateBar")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.id = "updateBar";
    b.className = "updateBar";
    b.textContent = "🆕 新しい版があります。押すと更新します";
    b.addEventListener("click", () => location.reload());
    document.body.appendChild(b);
  }
  function watchUpdate() {
    if (!("serviceWorker" in navigator) || location.protocol === "file:") return;
    const sw = navigator.serviceWorker;
    let had = !!sw.controller;   // はじめて入れたときの入れ替わりでは知らせない
    sw.addEventListener("controllerchange", () => { if (had) showUpdateBar(); had = true; });
    sw.register("sw.js").then((reg) => {
      const look = () => { if (document.visibilityState === "visible") reg.update().catch(() => {}); };
      document.addEventListener("visibilitychange", look);
      window.addEventListener("pageshow", look);
    }).catch(() => {});
  }

  // 表に戻ったときに日付が変わっていたら、「いま使える」「終わった」を今日で数え直す（しらせ番の wake と同じ考え。設定は書きかけの字があるので描き直さない。#201）
  let day = today();
  function wake() {
    if (document.visibilityState !== "visible" || today() === day) return;
    day = today();
    if (ui.tab !== "settings") render();
  }

  // ---- はじめ（何も送らない。データを読んで、前の相談を出すだけ）----
  async function start() {
    watchUpdate();
    touchIcon();
    const s = await get("kv", "settings").catch(() => null);
    if (s && typeof s === "object") settings = { apiKey: typeof s.apiKey === "string" ? s.apiKey : "", model: M.loadModel(s), modelV: M.MODEL_V,
      profile: C.validProfile(s.profile), topic: C.validTopic(s.topic) };
    const sp = await get("kv", "spend").catch(() => null);
    if (sp && typeof sp === "object") spend = { usd: +sp.usd || 0, calls: +sp.calls || 0 };
    chat = ((await all("chat").catch(() => [])) || []).filter((m) => m && typeof m.id === "string" && typeof m.text === "string" && C.TOPIC_IDS.includes(m.topic) && (m.role === "user" || m.role === "assistant"))
      .sort((a, b) => (a.at || 0) - (b.at || 0));
    await loadData();
    show("chat");
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
  }
  start().catch((err) => { document.body.textContent = "起動できませんでした: " + err; });
})();
