// app「チャージルート」（Issue #17）: クレカ・現金から、チャージを重ねてポイントの還元を受ける道筋（チャージルート）を並べ、地図に描く。
// データは src/charge_routes.js（window.CRYPTO_LAB_CHARGE。手で足す。出典未確認）。この画面は通信も保存もしない。
// できること:
//   - 並べ方: 還元率の高い順（既定）・期限の近い順・上限の大きい順・地域ごと（都道府県を北から、全国は後ろ。#200）。期限の過ぎたルートは隠す（「期限切れも出す」で出す）。
//   - 起点: カード・現金・チャージ先を選ぶと、それを通るルートだけを、その地点から先で並べ・描く（「すべて」は全部）。
//   - ルートマップ: 選んだルートの道筋を、左から右へ箱と線の SVG で描く。同じチャージ先は 1 つの箱にまとめる。
//     列は「前の箱の列 + 1」のいちばん大きい値（最長の道）。ルートを押すとそのルートの線が太くなり、段の還元率が箱の下に出る。
//     どのルートも最後に「お店」の箱（1 回の支払いの下限ごと: 「お店・200 円以上」「お店・制限なし」「お店・下限未記載」）へつなぐ。
//     お店はどれもいちばん右の列に置く。終わり方が 2 つ以上あるルート（ANA Pay でそのまま払う・Suica にチャージして払う）は、データの ends に書く。お店は起点にできない。
// 還元率: 元の資料に合計が書いてあればその値。無ければ段の還元率の足し算を「目安」として出す（重なりや上限は考えない）。
// 決まりは DOM に触らない関数（effectiveRate・status・nextDeadline・sortRoutes・routesFrom・layoutMap）に分け、tests/test_charge.js で確かめる。
(function (window) {
  "use strict";
  const CL = (window.CL = window.CL || {});
  const KINDS = { card: "クレカ", bank: "銀行口座", cash: "現金", wallet: "チャージ先", prepaid: "プリペイド", store: "店で買う", apply: "申込", shop: "お店（最後に払う所）" };
  // 線の印（段の via に書く。その段に入る線に印を出す）。#17 の返事: au PAY → ワンバンクは Apple Pay 経由でないとポイントが付かない
  const VIAS = { applepay: { mark: "🍎", name: "Apple Pay 経由", note: "Apple Pay を通してチャージしないとポイントが付かない" } };
  const SORTS = [["rate", "還元率の高い順"], ["deadline", "期限の近い順"], ["cap", "上限の大きい順"], ["area", "地域ごと"]];
  const BOX_W = 150, BOX_H = 44, GAP_X = 46, GAP_Y = 22, PAD = 12, LABEL_H = 16;
  const st = { el: null, area: "all", start: "all", sort: "rate", showEnded: false, selected: null, now: null };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function data() { return window.CRYPTO_LAB_CHARGE || { nodes: {}, routes: [] }; }
  // 地図の最後の「お店」（Issue #17 の返事）: データの地点ではなく、1 回の下限ごとに作る箱。
  //   id は shop_<円>（下限あり）・shop_0（下限なしと書いてある）・shop_none（下限が書かれていない）
  function shopIdOf(min) { return "shop_" + (typeof min === "number" ? min : "none"); }
  function shopId(r) { return shopIdOf(r.minPerTx); }
  function isShop(id) { return /^shop_/.test(id); }
  function shopName(id, short) {
    const v = id.slice(5);
    if (v === "none") return short ? "お店・下限未記載" : "お店（1 回の下限は元の資料に記載なし）";
    if (v === "0") return short ? "お店・制限なし" : "お店（1 回の下限なし）";
    const n = Number(v).toLocaleString("ja-JP");
    return short ? "お店・" + n + " 円以上" : "お店（1 回 " + n + " 円以上）";
  }
  // ルートに終わり方（tails）を付けたもの。終わり方は、最後の段から「お店」までの道（間にほかの地点を挟んでもよい）。
  //   データの ends: [{ via: [<id>…], minPerTx, how }] があればその数だけ、無ければ「そのままお店で払う（下限は minPerTx）」の 1 つ。
  //   tails: [{ nodes: [via…, shop_…], how }]。地図と段の並びに使う（並べ方・起点には使わない）
  function withShop(r) {
    if (r.tails) return r;
    const ends = r.ends && r.ends.length ? r.ends : [{ via: [], minPerTx: r.minPerTx }];
    return Object.assign({}, r, { tails: ends.map((e) => ({ nodes: (e.via || []).concat([shopIdOf(e.minPerTx)]), how: e.how || "" })) });
  }
  function kindOf(id) { return isShop(id) ? "shop" : (data().nodes[id] || {}).kind || "wallet"; }
  function nodeName(id, short) {
    if (isShop(id)) return shopName(id, short);
    const n = data().nodes[id]; return n ? (short && n.short) || n.name : id;
  }
  function yen(n) { return n == null ? "—" : n.toLocaleString("ja-JP") + " 円"; }

  // "YYYY-MM-DD"（その日の終わり）か "YYYY-MM-DDTHH:MM" を、この端末の時刻の Date にする
  function parseAt(s, startOfDay) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(String(s || ""));
    if (!m) return null;
    if (m[4] != null) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], 0);
    return startOfDay ? new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0) : new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59);
  }
  function md(d, now) {
    const s = (d.getMonth() + 1) + "/" + d.getDate();
    return now && d.getFullYear() !== now.getFullYear() ? d.getFullYear() + "/" + s : s;
  }
  // 暦の日の差（今日 = 0、明日 = 1）
  function daysBetween(now, d) {
    const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()), b = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return Math.round((b - a) / 86400000);
  }

  // 還元率: { value, estimated }。元の資料の合計があればそれ、無ければ段の rateValue の足し算（目安）、どちらも無ければ null
  function effectiveRate(r) {
    if (typeof r.rate === "number") return { value: r.rate, estimated: false };
    const vals = (r.steps || []).map((s) => s.rateValue).filter((v) => typeof v === "number");
    if (!vals.length) return null;
    return { value: Math.round(vals.reduce((a, b) => a + b, 0) * 100) / 100, estimated: true };
  }

  // 毎月の受付（fromDay〜翌月 toDay）の、now を含むか now の後の最初の窓 { from, to }
  function monthlyWindow(m, now) {
    const y = now.getFullYear(), mo = now.getMonth(), d = now.getDate();
    const wrap = m.fromDay > m.toDay;
    if (wrap && d <= m.toDay) return { from: new Date(y, mo - 1, m.fromDay), to: new Date(y, mo, m.toDay, 23, 59, 59) };
    const from = new Date(y, mo, m.fromDay);
    const to = wrap ? new Date(y, mo + 1, m.toDay, 23, 59, 59) : new Date(y, mo, m.toDay, 23, 59, 59);
    if (now > to) return { from: new Date(y, mo + 1, m.fromDay), to: wrap ? new Date(y, mo + 2, m.toDay, 23, 59, 59) : new Date(y, mo + 1, m.toDay, 23, 59, 59) };
    return { from, to };
  }

  // いま使えるか: { state: "active" | "upcoming" | "ended" | "always", label, from?, to? }
  function status(r, now) {
    if (r.monthly) {
      const w = monthlyWindow(r.monthly, now);
      if (now >= w.from) return { state: "active", label: "受付中（毎月 " + r.monthly.fromDay + " 日〜翌月 " + r.monthly.toDay + " 日。今回は " + md(w.to, now) + " まで）", from: w.from, to: w.to };
      return { state: "upcoming", label: "次は " + md(w.from, now) + " から（毎月 " + r.monthly.fromDay + " 日〜翌月 " + r.monthly.toDay + " 日）", from: w.from, to: w.to };
    }
    const p = r.period || {};
    const from = p.from ? parseAt(p.from, true) : null;
    const to = p.to ? parseAt(p.to) : null;
    // 早期終了（#64）: period.to を前倒しした終わりの日にし、earlyEnd.was に元の終わりの日を残す。ラベルに「早期終了」と元の日を添える
    const was = r.earlyEnd && r.earlyEnd.was ? parseAt(r.earlyEnd.was) : null;
    const early = was ? "・早期終了。元は " + md(was, now) + " まで" : "";
    const ee = was ? { earlyEnd: true } : {};
    if (to && now > to) return Object.assign({ state: "ended", label: (was ? "早期終了（" : "終わった（") + md(to, now) + " まで" + (was ? "。元は " + md(was, now) + " まで" : "") + "）", to }, ee);
    // 受付の終わり（#184）: 期間の中でも、申込・販売（完売）・エントリーが終わって、これから始める人には成り立たないもの。
    //   closed.at は終わった時刻か、終わっているのを公式のページで確かめた日（その日の初めから終わったものとして扱う）。持っている人・申し込んだ人は期間の終わりまで使える
    const shut = r.closed && r.closed.at ? parseAt(r.closed.at, true) : null;
    if (shut && now >= shut) return { state: "ended", closed: true, label: "受付終了（" + (r.closed.text || md(shut, now) + " まで") + "。済ませた人は" + (to ? " " + md(to, now) + " まで" : "") + "使える）" };
    if (from && now < from) return Object.assign({ state: "upcoming", label: md(from, now) + " から" + (was && to ? "（" + md(to, now) + " まで" + early + "）" : ""), from, to }, ee);
    if (to) { const n = daysBetween(now, to); return Object.assign({ state: "active", label: n <= 0 ? "今日まで" + (was ? "（早期終了）" : "") : "あと " + n + " 日（" + md(to, now) + " まで" + early + "）", from, to }, ee); }
    return { state: "always", label: "期限の記載なし" };
  }

  // now より後の、いちばん近い期限 { label, at }。無ければ null
  function nextDeadline(r, now) {
    const list = [];
    const s = status(r, now);
    if (s.to) list.push({ label: r.monthly ? "今回の受付" : "期間の終わり", at: s.to });
    for (const d of r.deadlines || []) { const at = parseAt(d.at); if (at) list.push({ label: d.label, at }); }
    const future = list.filter((x) => x.at >= now).sort((a, b) => a.at - b.at);
    return future[0] || null;
  }

  // 並べる。key: "rate" | "deadline" | "cap" | "area"。値の無いものは後ろ。同じなら題の順
  //   area（#200）: 都道府県を北から順にまとめ、全国のものは後ろ。同じ地域の中は還元率の高い順
  function sortRoutes(routes, key, now) {
    if (key === "area") {
      const at = (r) => (r.area && r.area.pref ? prefRank(r.area.pref) : PREFS.length + 1);
      return sortRoutes(routes, "rate", now).map((r, i) => ({ r, i, k: at(r) })).sort((a, b) => a.k - b.k || a.i - b.i).map((x) => x.r);
    }
    const val = (r) => {
      if (key === "deadline") { const d = nextDeadline(r, now); return d ? d.at.getTime() : null; }
      if (key === "cap") return r.cap && typeof r.cap.amount === "number" ? -r.cap.amount : null;
      const e = effectiveRate(r); return e ? -e.value : null;
    };
    return routes.slice().sort((a, b) => {
      const va = val(a), vb = val(b);
      if (va == null && vb == null) return a.title < b.title ? -1 : a.title > b.title ? 1 : 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (va !== vb) return va - vb;
      // 還元率が同じなら、合計の書かれたものを目安より先に
      if (key === "rate") { const ea = effectiveRate(a).estimated, eb = effectiveRate(b).estimated; if (ea !== eb) return ea ? 1 : -1; }
      return a.title < b.title ? -1 : a.title > b.title ? 1 : 0;
    });
  }

  // 起点に選べるもの（どこかの段に出てくる地点）。並びは種類（KINDS の順）→ 名前
  function startChoices(d) {
    d = d || data();
    const seen = {};
    for (const r of d.routes) for (const s of r.steps) for (const id of s.nodes) seen[id] = true;
    const order = Object.keys(KINDS);
    return Object.keys(seen).sort((a, b) => {
      const ka = order.indexOf((d.nodes[a] || {}).kind), kb = order.indexOf((d.nodes[b] || {}).kind);
      if (ka !== kb) return ka - kb;
      return nodeName(a) < nodeName(b) ? -1 : 1;
    });
  }

  // 起点 start を通るルートを、start の段から先だけにして返す（start の段は start だけにする）。"all" なら全部そのまま
  function routesFrom(routes, start) {
    if (!start || start === "all") return routes.slice();
    const out = [];
    for (const r of routes) {
      const k = r.steps.findIndex((s) => s.nodes.indexOf(start) >= 0);
      if (k < 0) continue;
      const steps = r.steps.slice(k).map((s, i) => (i === 0 ? Object.assign({}, s, { nodes: [start] }) : s));
      out.push(Object.assign({}, r, { steps, cut: k }));
    }
    return out;
  }

  // 地図の並び: { nodes: [{ id, col, row }], edges: [{ from, to, routes: [id], how: [VIAS の id]（線の印）, via: [{ col, row }]（またぐ列の通り道） }], cols, rows }
  function layoutMap(routes) {
    const ids = [], edges = {}, firstSeen = {};
    const add = (id) => { if (!(id in firstSeen)) { firstSeen[id] = ids.length; ids.push(id); } };
    const link = (froms, tos, rid, how) => {
      for (const a of froms) for (const b of tos) {
        if (a === b) continue;
        const key = a + ">" + b;
        const e = (edges[key] = edges[key] || { from: a, to: b, routes: [], how: [] });
        if (e.routes.indexOf(rid) < 0) e.routes.push(rid);
        if (how && VIAS[how] && e.how.indexOf(how) < 0) e.how.push(how);   // 線の印（Apple Pay 経由など）
      }
    };
    for (const r of routes) {
      r.steps.forEach((s, i) => {
        s.nodes.forEach(add);
        if (i > 0) link(r.steps[i - 1].nodes, s.nodes, r.id, s.via);
      });
      // 終わり方（withShop の tails）: 最後の段 → 間の地点 → お店
      const last = r.steps.length ? r.steps[r.steps.length - 1].nodes : [];
      for (const t of r.tails || []) {
        let prev = last;
        for (const id of t.nodes) { add(id); link(prev, [id], r.id); prev = [id]; }
      }
    }
    const list = Object.keys(edges).map((k) => edges[k]);
    const col = {};
    ids.forEach((id) => { col[id] = 0; });
    // 最長の道で列を決める。輪があっても止まるように、回す数を箱の数までにする
    for (let pass = 0; pass < ids.length; pass++) {
      let changed = false;
      for (const e of list) if (col[e.to] < col[e.from] + 1 && col[e.from] + 1 < ids.length) { col[e.to] = col[e.from] + 1; changed = true; }
      if (!changed) break;
    }
    // お店はどれもいちばん右の列にそろえる（途中の列に置くと、お店のあとに続きがあるように見える。#17 の返事）
    const shopCol = ids.reduce((m, id) => (isShop(id) ? m : Math.max(m, col[id] + 1)), 0);
    ids.forEach((id) => { if (isShop(id)) col[id] = shopCol; });
    // 列を 2 つ以上またぐ線は、間の列ごとに「通り道」（箱の無い席）を取る。箱はその席を避けるので、線が箱の上を通らない
    //   （Suica → お店 の線が途中の列を横切り、別のお店につながって見えた。#17 の 3 回目の返事）
    const items = ids.map((id) => ({ id, col: col[id], real: true }));
    const preds = {};   // 席を決めるときの「前」（またぐ線では、1 つ前の通り道）
    const addPred = (to, from) => { (preds[to] = preds[to] || []).push(from); };
    for (const e of list) {
      let prev = e.from;
      e.via = [];
      for (let c = col[e.from] + 1; c < col[e.to]; c++) {
        const d = "~" + e.from + ">" + e.to + "@" + c;
        items.push({ id: d, col: c, real: false });
        addPred(d, prev);
        e.via.push(d);
        prev = d;
      }
      addPred(e.to, prev);
    }
    // 席（行）を左の列から決める。前の席の平均に近い席を取る。取る順は、前が 1 つのもの（通り道を含む）→ 前が近い列のもの → 平均の小さいもの
    const colOf = {}, slot = {};
    items.forEach((it) => { colOf[it.id] = it.col; });
    const maxCol = items.reduce((m, it) => Math.max(m, it.col), 0);
    for (let c = 0; c <= maxCol; c++) {
      const here = items.filter((it) => it.col === c).map((it, i) => {
        const ps = (preds[it.id] || []).filter((p) => slot[p] != null);
        return {
          id: it.id, i, n: ps.length || 99,
          near: ps.length ? Math.max.apply(null, ps.map((p) => colOf[p])) : -1,
          want: ps.length ? ps.reduce((a, p) => a + slot[p], 0) / ps.length : i
        };
      });
      here.sort((a, b) => a.n - b.n || b.near - a.near || a.want - b.want || a.i - b.i);
      const used = {};
      for (const h of here) {
        const s0 = Math.max(0, Math.round(h.want));
        let s = s0;
        for (let d = 0; ; d++) {   // 望む席 → 下 → 上 の順に空きを探す
          if (!used[s0 + d]) { s = s0 + d; break; }
          if (s0 - d >= 0 && !used[s0 - d]) { s = s0 - d; break; }
        }
        used[s] = true;
        slot[h.id] = s;
      }
    }
    const nodes = ids.map((id) => ({ id, col: col[id], row: slot[id] }));
    for (const e of list) e.via = e.via.map((d) => ({ col: colOf[d], row: slot[d] }));
    const cols = maxCol + (ids.length ? 1 : 0);
    const rows = items.reduce((m, it) => Math.max(m, slot[it.id] + 1), 0);
    return { nodes, edges: list, cols, rows };
  }

  // 箱の中の字を 2 行までに折る（長ければ … で切る）
  function wrap(s, n) {
    const ch = Array.from(s);
    if (ch.length <= n) return [s];
    const a = ch.slice(0, n).join(""), rest = ch.slice(n);
    return [a, rest.length > n ? rest.slice(0, n - 1).join("") + "…" : rest.join("")];
  }

  function mapSvg(routes) {
    routes = routes.map(withShop);
    const L = layoutMap(routes);
    if (!L.nodes.length) return '<p class="meta">描くルートがありません。</p>';
    const rowH = BOX_H + LABEL_H + GAP_Y;
    const W = PAD * 2 + L.cols * BOX_W + (L.cols - 1) * GAP_X;
    const H = PAD * 2 + L.rows * rowH - GAP_Y;
    const pos = {};
    for (const n of L.nodes) pos[n.id] = { x: PAD + n.col * (BOX_W + GAP_X), y: PAD + n.row * rowH };
    const sel = routes.find((r) => r.id === st.selected) || null;
    const selRate = {};
    if (sel) for (const s of sel.steps) for (const id of s.nodes) if (s.rate) selRate[id] = s.rate;
    const onNode = {};
    if (sel) for (const s of sel.steps.concat(sel.tails || [])) for (const id of s.nodes) onNode[id] = true;
    const badges = [];
    const paths = L.edges.map((e) => {
      const a = pos[e.from], b = pos[e.to];
      const x1 = a.x + BOX_W, y1 = a.y + BOX_H / 2, x2 = b.x, y2 = b.y + BOX_H / 2;
      const on = sel && e.routes.indexOf(sel.id) >= 0;
      const back = x2 <= x1;   // 同じ列か左へ戻る線（輪のとき）
      // 横向きに出て横向きに入る曲線でつなぐ。間の列は、通り道の席の高さでまっすぐ横切る
      const curve = (xa, ya, xb, yb) => { const m = (xa + xb) / 2; return " C" + m + " " + ya + " " + m + " " + yb + " " + xb + " " + yb; };
      let d;
      if (back) d = "M" + x1 + " " + y1 + " C" + (x1 + 30) + " " + (y1 - 40) + " " + (x2 - 30) + " " + (y2 - 40) + " " + x2 + " " + y2;
      else {
        d = "M" + x1 + " " + y1;
        let px = x1, py = y1;
        for (const v of e.via || []) {
          const vx = PAD + v.col * (BOX_W + GAP_X), vy = PAD + v.row * rowH + BOX_H / 2;
          d += curve(px, py, vx, vy) + " L" + (vx + BOX_W) + " " + vy;
          px = vx + BOX_W; py = vy;
        }
        d += curve(px, py, x2, y2);
        // 線の印は、箱に入る前の最後のすき間のまん中に出す（その線だけの決まりだと分かるように）
        if (e.how && e.how.length) badges.push({ x: (px + x2) / 2, y: (py + y2) / 2, how: e.how, on, e });
      }
      const via = e.how && e.how.length ? "（" + e.how.map((h) => VIAS[h].name).join("・") + "）" : "";
      return '<path class="cr-edge' + (on ? " on" : sel ? " dim" : "") + '" d="' + d + '" marker-end="url(#crArrow)"><title>' +
        esc(nodeName(e.from) + " → " + nodeName(e.to) + via) + "</title></path>";
    }).join("");
    const marks = badges.map((b) => b.how.map((h, k) => {
      const x = b.x + (k - (b.how.length - 1) / 2) * 22;
      return '<g class="cr-badge' + (b.on ? " on" : sel ? " dim" : "") + '" data-cr-via="' + esc(h) + '"><title>' + esc(nodeName(b.e.from) + " → " + nodeName(b.e.to) + ": " + VIAS[h].name + "。" + VIAS[h].note) + "</title>" +
        '<circle cx="' + x + '" cy="' + b.y + '" r="11"/><text x="' + x + '" y="' + (b.y + 5) + '" text-anchor="middle">' + VIAS[h].mark + "</text></g>";
    }).join("")).join("");
    const boxes = L.nodes.map((n) => {
      const p = pos[n.id];
      const kind = kindOf(n.id);
      const lines = wrap(nodeName(n.id, true), 10);
      const ty = p.y + BOX_H / 2 + (lines.length === 1 ? 4 : -4);
      const cls = "cr-node cr-k-" + esc(kind) + (sel ? (onNode[n.id] ? " on" : " dim") : "") + (st.start === n.id ? " start" : "");
      const head = isShop(n.id)   // お店は起点にできない（押しても何もしない）
        ? '<g class="' + cls + '" data-cr-shop="' + esc(n.id) + '"><title>' + esc(nodeName(n.id)) + "</title>"
        : '<g class="' + cls + '" data-cr-node="' + esc(n.id) + '" tabindex="0" role="button"><title>' + esc(nodeName(n.id)) + "（" + esc(KINDS[kind] || kind) + "）。押すとここを起点にする</title>";
      return head +
        '<rect x="' + p.x + '" y="' + p.y + '" width="' + BOX_W + '" height="' + BOX_H + '" rx="8"/>' +
        lines.map((t, i) => '<text x="' + (p.x + BOX_W / 2) + '" y="' + (ty + i * 15) + '" text-anchor="middle">' + esc(t) + "</text>").join("") +
        (selRate[n.id] ? '<text class="cr-rate" x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H + 13) + '" text-anchor="middle">' + esc(selRate[n.id]) + "</text>" : "") +
        "</g>";
    }).join("");
    return '<svg class="cr-map" data-cr-part="map" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="ルートマップ">' +
      '<defs><marker id="crArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>' +
      paths + boxes + marks + "</svg>";
  }

  function rateHtml(r) {
    const e = effectiveRate(r);
    if (!e) return '<span class="cr-big none">未記入</span>';
    if (e.estimated) return '<span class="cr-big est" title="元の資料に合計の還元率が無いので、段の還元率を足した目安">' + esc(e.value) + '%</span><span class="cr-tag">目安</span>';
    return '<span class="cr-big">' + esc(r.rateText || e.value + "%") + "</span>";
  }

  function chainHtml(r) {
    r = withShop(r);
    return '<ol class="cr-chain">' + (r.cut ? '<li class="cr-cut" title="起点より前の段は省いた">… ' + esc(r.cut) + " 段</li>" : "") + r.steps.map((s) =>
      '<li>' + (s.via && VIAS[s.via] ? '<span class="cr-via" data-cr-via="' + esc(s.via) + '" title="' + esc(VIAS[s.via].note) + '">' + VIAS[s.via].mark + " " + esc(VIAS[s.via].name) + "</span>" : "") +
      '<span class="cr-step">' + s.nodes.map((id) => esc(nodeName(id))).join(" ／ ") + "</span>" +
      (s.rate ? '<span class="cr-srate">' + esc(s.rate) + "</span>" : "") +
      (s.how ? '<span class="cr-how">' + esc(s.how) + "</span>" : "") + "</li>").join("") +
      // 終わり方（お店まで）。2 つ以上あれば「または」で並べる
      '<li class="cr-end">' + r.tails.map((t, i) => (i ? '<span class="cr-or">または</span>' : "") +
        '<span class="cr-step">' + t.nodes.map((id) => esc(nodeName(id))).join(" → ") + "</span>" +
        (t.how ? '<span class="cr-how">' + esc(t.how) + "</span>" : "")).join("") + "</li></ol>";
  }

  function factsOf(r, now) {
    const facts = [];
    if (r.area && r.area.pref) facts.push(["地域", areaText(r)]);
    if (r.cap) facts.push(["上限", (r.cap.text || yen(r.cap.amount)) + (r.cap.per === "月" ? "（毎月）" : "")]);
    if (r.minPerTx != null || r.maxPerTx != null) facts.push(["1 回の支払い", (r.minPerTx != null ? yen(r.minPerTx) + " 以上" : "") + (r.maxPerTx != null ? " " + yen(r.maxPerTx) + " まで" : "")]);
    for (const d of r.deadlines || []) { const at = parseAt(d.at); if (at) facts.push([d.label + "の期限", md(at, now) + (/T/.test(d.at) ? " " + d.at.slice(11) : "") + (at < now ? "（過ぎた）" : "")]); }
    if (r.entry) facts.push(["エントリー", "要る（先に申し込む）"]);
    return facts;
  }

  // チャットに貼る用の短い文（#19 の返事「ルートをチャットで送る用に、テキストでコンパクトにまとめてコピー」）
  //   1 行目: 題と還元率。2 行目: 道筋（段の還元率を（）で。🍎 などの印つき）。3 行目: 上限・期限など。4 行目: 公式のページか「出典未確認」
  function routeText(r, now) {
    r = withShop(r);
    now = now || nowDate();
    const e = effectiveRate(r);
    const rate = !e ? "還元率 未記入" : e.estimated ? e.value + "%（目安）" : (r.rateText || e.value + "%");
    const steps = r.steps.map((s) => (s.via && VIAS[s.via] ? VIAS[s.via].mark : "") + s.nodes.map((id) => nodeName(id, true)).join("／") + (s.rate ? "（" + s.rate + "）" : ""));
    const tails = r.tails.map((t) => t.nodes.map((id) => nodeName(id, true)).join(" → "));
    const lines = ["【チャージ】" + r.title + "｜" + rate,
      (r.cut ? "…→ " : "") + steps.join(" → ") + " → " + tails.join(" または ")];
    const st2 = status(r, now);
    const facts = factsOf(r, now).map((f) => f[0] + " " + f[1]);
    if (st2.state !== "always") facts.unshift(st2.label);
    if (facts.length) lines.push(facts.join("／"));
    const src = campaignSources(r);
    lines.push(src.length ? "公式: " + src[0].url : "※出典未確認。使う前に公式で確認");
    return lines.join("\n");
  }

  // 文をクリップボードへ写す → Promise<true | false>。使えないブラウザでは、隠した欄を選んで写す
  function copyText(text) {
    const fallback = () => {
      const doc = window.document;
      if (!doc || !doc.createElement || !doc.body) return false;
      try {
        const ta = doc.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        doc.body.appendChild(ta); ta.select();
        const ok = !!(doc.execCommand && doc.execCommand("copy"));
        doc.body.removeChild(ta);
        return ok;
      } catch (e) { return false; }
    };
    const nav = window.navigator;
    if (nav && nav.clipboard && nav.clipboard.writeText) return nav.clipboard.writeText(text).then(() => true, () => fallback());
    return Promise.resolve(fallback());
  }
  // カードの「コピー」のボタン。押したあとは結果を出す（st.copied = { id, ok }）
  function copyButton(attr, id, copied) {
    const done = copied && copied.id === id;
    return '<button type="button" class="cr-copy" ' + attr + '="' + esc(id) + '" title="チャットに貼る用の短い文をコピーする">' +
      (done ? (copied.ok ? "✓ コピーした" : "コピーできなかった") : "📋 コピー") + "</button>";
  }

  function cardHtml(r, i, now) {
    const s = status(r, now);
    const facts = factsOf(r, now);
    const src = officialHtml(r);
    return '<li class="cr-card' + (st.selected === r.id ? " sel" : "") + (s.state === "ended" ? " ended" : "") + '" data-cr-route="' + esc(r.id) + '">' +
      '<div class="cr-head"><span class="cr-rank">' + (i + 1) + "</span>" + rateHtml(r) +
      '<h4 class="cr-title">' + esc(r.title) + "</h4>" +
      '<span class="cr-st cr-st-' + s.state + '">' + esc(s.label) + "</span>" + copyButton("data-cr-copy", r.id, st.copied) + "</div>" +
      (facts.length ? '<dl class="cr-facts">' + facts.map((f) => "<dt>" + esc(f[0]) + "</dt><dd>" + esc(f[1]) + "</dd>").join("") + "</dl>" : "") +
      chainHtml(r) +
      (r.cautions && r.cautions.length ? '<details class="cr-caution"><summary>注意点（' + r.cautions.length + "）</summary><ul>" + r.cautions.map((c) => "<li>" + esc(c) + "</li>").join("") + "</ul></details>" : "") +
      src + "</li>";
  }

  // 公式のソース: キャンペーンの公式のページ（ルートの sources。https のものだけ）。会社のトップのページは載せない（#18 の返事）
  function campaignSources(r) {
    return (r.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
  }

  function officialHtml(r) {
    const list = campaignSources(r);
    const a = (url, text) => '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + "</a>";
    return '<div class="cr-src"><span class="cr-src-h">公式のソース（キャンペーンのページ）</span>' + (list.length
      ? list.map((x) => a(x.url, x.title || x.url) + (x.retrieved ? "（" + esc(x.retrieved) + " に確認）" : "")).join("・")
      : '<span class="cr-src-miss">キャンペーンのページ未登録（' + esc(data().origin || "") + "を写したもの。出典未確認）</span>") +
      "</div>";
  }

  function nowDate() { return st.now ? new Date(st.now) : new Date(); }

  // 地域（#35 の返事「関係ない地域が多い、地域選択で絞れるようにして」）: ルートの area（{ pref, city }）。無ければ全国で使える。
  //   選べるのは "all"（すべて）・"national"（全国のものだけ）・都道府県の名前（全国のもの ＋ その都道府県のもの）
  const PREFS = ["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県", "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
    "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県", "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県", "奈良県", "和歌山県",
    "鳥取県", "島根県", "岡山県", "広島県", "山口県", "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県", "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"];
  function prefRank(p) { const k = PREFS.indexOf(p); return k < 0 ? PREFS.length : k; }   // 北から何番目か。一覧に無い名前は後ろ
  function areaText(r) { return r.area && r.area.pref ? r.area.pref + (r.area.city ? " " + r.area.city : "") : "全国"; }
  // 選ぶ欄に出す都道府県（データに出てくるものだけ。北から順）と、それぞれのルートの数: [[名前, 数]]
  function areaChoices(d) {
    d = d || data();
    const n = {};
    for (const r of d.routes) if (r.area && r.area.pref) n[r.area.pref] = (n[r.area.pref] || 0) + 1;
    return Object.keys(n).sort((a, b) => prefRank(a) - prefRank(b) || (a < b ? -1 : 1)).map((p) => [p, n[p]]);
  }
  function routesInArea(routes, area) {
    if (!area || area === "all") return routes.slice();
    return routes.filter((r) => !(r.area && r.area.pref) || (area !== "national" && r.area.pref === area));
  }

  // 今の選び方で並べるルート（地域・起点・期限切れ・並べ方を当てたもの）と、隠した期限切れの数
  function visible(now) {
    const all = routesFrom(routesInArea(data().routes, st.area), st.start);
    const shown = st.showEnded ? all : all.filter((r) => status(r, now).state !== "ended");
    return { list: sortRoutes(shown, st.sort, now), hidden: all.length - shown.length };
  }

  function html() {
    const d = data(), now = nowDate();
    const v = visible(now);
    if (st.selected && !v.list.some((r) => r.id === st.selected)) st.selected = null;
    const choices = startChoices(d);
    const groups = Object.keys(KINDS).map((k) => {
      const ids = choices.filter((id) => (d.nodes[id] || {}).kind === k);
      return ids.length ? '<optgroup label="' + esc(KINDS[k]) + '">' + ids.map((id) => '<option value="' + esc(id) + '"' + (st.start === id ? " selected" : "") + ">" + esc(nodeName(id)) + "</option>").join("") + "</optgroup>" : "";
    }).join("");
    return '<div class="cr">' +
      '<p class="cr-intro">クレカ・現金から、チャージを重ねてポイントの還元を受ける道筋（チャージルート）を並べます。起点を選ぶと、そこを通るルートだけをそこから先で描きます。</p>' +
      '<p class="caution"><strong>値は元の資料を写したものです。</strong>' + esc(d.origin || "") + "を写したもので、表の値そのものは公式のページの値に置き換えていません（" + esc(d.asof || "") + " 時点）。" +
      "各ルートの「公式のソース」に、開いて確かめたキャンペーンの公式のページを載せ、元の資料と違う所は「注意点」に書いています（載せていないルートは「未登録・出典未確認」と出ます）。" +
      "キャンペーンは変わり・終わります。使う前に各社の公式の情報で確かめてください。還元率の「目安」は段の還元率を足しただけで、上限や重なりは考えていません。</p>" +
      '<div class="cr-controls">' +
        '<label>地域 <select data-cr="area"><option value="all"' + (st.area === "all" ? " selected" : "") + ">すべて</option>" +
          '<option value="national"' + (st.area === "national" ? " selected" : "") + ">全国のものだけ</option>" +
          '<optgroup label="都道府県（全国のものも出す）">' + areaChoices(d).map((p) => '<option value="' + esc(p[0]) + '"' + (st.area === p[0] ? " selected" : "") + ">" + esc(p[0]) + "（" + p[1] + "）</option>").join("") + "</optgroup></select></label>" +
        '<label>起点 <select data-cr="start"><option value="all"' + (st.start === "all" ? " selected" : "") + ">すべて</option>" + groups + "</select></label>" +
        '<span class="cr-sorts" role="group" aria-label="並べ方">' + SORTS.map((s) => '<button type="button" data-cr-sort="' + s[0] + '" aria-pressed="' + (st.sort === s[0]) + '"' + (st.sort === s[0] ? ' class="on"' : "") + ">" + esc(s[1]) + "</button>").join("") + "</span>" +
        '<label class="cr-ended"><input type="checkbox" data-cr="ended"' + (st.showEnded ? " checked" : "") + "> 期限切れも出す</label>" +
      "</div>" +
      '<h3 class="cr-h">ルートマップ' + (st.start !== "all" ? "（起点: " + esc(nodeName(st.start)) + "）" : "") +
        (st.area !== "all" ? "（地域: " + esc(st.area === "national" ? "全国のものだけ" : st.area + " ＋ 全国") + "）" : "") + "</h3>" +
      '<div class="cr-map-wrap">' + mapSvg(v.list) + "</div>" +
      '<p class="meta">箱を押すとそこを起点にします。下の一覧のルートを押すと、その道筋が太くなり、段の還元率が箱の下に出ます。箱の色: ' +
        Object.keys(KINDS).map((k) => '<span class="cr-key cr-k-' + k + '">' + esc(KINDS[k]) + "</span>").join(" ") +
        "。線の印: " + Object.keys(VIAS).map((h) => VIAS[h].mark + " " + esc(VIAS[h].name) + "（" + esc(VIAS[h].note) + "）").join("、") + "</p>" +
      '<h3 class="cr-h">ルート（' + v.list.length + " 件" + (v.hidden ? "・期限切れ " + v.hidden + " 件を隠しています" : "") + "）</h3>" +
      (v.list.length ? '<ol class="cr-list">' + v.list.map((r, i) => cardHtml(r, i, now)).join("") + "</ol>" : '<p class="meta">この起点・地域のルートはありません。</p>') +
      (CL.routesEdit ? CL.routesEdit.html("charge") : "") +   // データを直す欄（#19 の返事。src/routes_edit.js）
      "</div>";
  }

  function draw() { if (st.el) st.el.innerHTML = html(); }

  function setStart(id) { st.start = id === "all" || data().nodes[id] ? id : "all"; st.selected = null; draw(); }
  function setArea(a) { st.area = a === "all" || a === "national" || areaChoices().some((p) => p[0] === a) ? a : "all"; st.selected = null; draw(); }
  function setSort(key) { if (SORTS.some((s) => s[0] === key)) st.sort = key; draw(); }
  function select(id) { st.selected = st.selected === id ? null : id; draw(); }
  // そのルートの短い文をコピーする → Promise<文 | null>
  function copyRoute(id) {
    const r = visible(nowDate()).list.find((x) => x.id === id);
    if (!r) return Promise.resolve(null);
    const text = routeText(r);
    return copyText(text).then((ok) => { st.copied = { id, ok }; draw(); return text; });
  }

  // 研究費・税金・公募ルートのカードを押したときの扱い（#162）→ "pick"（選ぶ）・"drop"（選ぶのをやめる）・null（何もしない）
  // ・2 回目・3 回目のクリック（ダブルクリック・トリプルクリックで文を選ぶ）では、選びを変えない
  // ・選んだカードの中は、文を選んでコピーできるよう、押しても外さない。外すのは見出しの行（.cr-head）を押したときだけ
  function cardAction(e, t, isSelected) {
    if (e && e.detail > 1) return null;
    if (!isSelected) return "pick";
    return t && t.closest && t.closest(".cr-head") ? "drop" : null;
  }
  // fn（描き直し）の前後で、selector の要素が画面の同じ高さにいるようにスクロールを合わせる（#162）。
  // 選んだ制度の欄がカードの上に入っても、押したカードが下へずれない（続けて押しても、別のカードに当たらない）
  function keepPlace(root, selector, fn) {
    const top = () => {
      try { const el = root && root.querySelector ? root.querySelector(selector) : null; return el && el.getBoundingClientRect ? el.getBoundingClientRect().top : null; }
      catch (e) { return null; }
    };
    const before = top();
    fn();
    const after = top();
    if (before == null || after == null || after === before) return;
    try {
      const w = typeof window !== "undefined" ? window : null;
      for (let p = root; p && p.nodeType === 1; p = p.parentElement) {
        const oy = w && w.getComputedStyle ? w.getComputedStyle(p).overflowY : "";
        if ((oy === "auto" || oy === "scroll") && p.scrollHeight > p.clientHeight) { p.scrollTop += after - before; return; }
      }
      if (w && w.scrollBy) w.scrollBy(0, after - before);
    } catch (e) { /* 合わせられなくても選んだままにする */ }
  }

  function onClick(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const sort = t.closest("[data-cr-sort]");
    if (sort) { setSort(sort.getAttribute("data-cr-sort")); return; }
    const cp = t.closest("[data-cr-copy]");
    if (cp) { copyRoute(cp.getAttribute("data-cr-copy")); return; }
    const node = t.closest("[data-cr-node]");
    if (node) { setStart(node.getAttribute("data-cr-node")); return; }
    if (t.closest("summary, a, select, input, label")) return;   // 注意点の開け閉め・リンク・選ぶ欄はそのまま
    const card = t.closest("[data-cr-route]");
    if (card) select(card.getAttribute("data-cr-route"));
  }
  function onChange(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.getAttribute("data-cr") === "start") setStart(t.value);
    else if (t.getAttribute("data-cr") === "area") setArea(t.value);
    else if (t.getAttribute("data-cr") === "ended") { st.showEnded = !!t.checked; draw(); }
  }
  function onKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const node = e.target && e.target.closest ? e.target.closest("[data-cr-node]") : null;
    if (node) { if (e.preventDefault) e.preventDefault(); setStart(node.getAttribute("data-cr-node")); }
  }

  function mount(el, opts) {
    opts = opts || {};
    if (st.el && st.el !== el) unmount();
    if (opts.now) st.now = opts.now;
    if (st.el !== el) {
      st.el = el;
      if (el && el.addEventListener) { el.addEventListener("click", onClick); el.addEventListener("change", onChange); el.addEventListener("keydown", onKey); }
      if (CL.routesEdit) CL.routesEdit.attach(el, "charge", draw);
    }
    draw();
  }
  function unmount() {
    if (st.el && CL.routesEdit) CL.routesEdit.detach(st.el);
    if (st.el && st.el.removeEventListener) { st.el.removeEventListener("click", onClick); st.el.removeEventListener("change", onChange); st.el.removeEventListener("keydown", onKey); }
    st.el = null;
  }

  CL.charge = {
    mount, unmount, html, state: () => st, setStart, setArea, setSort, areaChoices, routesInArea, areaText, select, copyRoute, routeText, copyText, cardAction, keepPlace,
    effectiveRate, status, nextDeadline, sortRoutes, startChoices, routesFrom, layoutMap, monthlyWindow, parseAt, withShop, shopId, shopIdOf, nodeName, campaignSources, KINDS, VIAS
  };
})(window);
