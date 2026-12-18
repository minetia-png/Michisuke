// app「送金ルート」（Issue #29）: 銀行・証券・第三者のサービスを通して、手数料をかけずにお金を別の銀行へ移す道筋を並べ、地図に描く。
// データは src/transfer_routes.js（window.CRYPTO_LAB_TRANSFER。手で足す。出典未確認）。この画面は通信も保存もしない。
// できること:
//   - 出発・行き先: 選ぶと、出発 → 行き先 の順に通るルートだけを、その間の段だけにして並べ・描く（「すべて」は全部）。
//   - 受付の締め: 段の cutoff（平日の朝 10 時まで など）を、今の時刻と比べて「今なら当日」「今は時間外（次は …）」と出す。祝日は考えない。
//   - ルートマップ: チャージルートの layoutMap（src/charge.js）で箱と線を並べる。ルートを押すと、その線が太くなり、段の手数料が箱の下に出る。
//   - コピー: ルートを 3〜4 行の文にしてクリップボードへ写す（写すのは charge.js の copyText）。
//   - 地図に出すもの（Issue #34）: 銀行・証券会社・第三者のサービス・ルートの札を押すと、地図と一覧に出す・隠すを切り替える。
//     隠した地点は段の選択肢から外し、通る地点が無くなった段のあるルートは出さない。保存しない（開き直すと全部出す）。
//   - 地図では、出発の段の地点と行き先の段の地点を別の箱にする（同じ銀行が出発にも行き先にもなるので。左が出発、右が行き先）。
// 決まりは DOM に触らない関数（routesBetween・applyHidden・cutoffState・routeState・totalFee・routeText）に分け、tests/test_transfer.js で確かめる。
(function (window) {
  "use strict";
  const CL = (window.CL = window.CL || {});
  const KINDS = { bank: "銀行", securities: "証券会社", service: "第三者のサービス" };
  const WD = ["日", "月", "火", "水", "木", "金", "土"];
  const BOX_W = 150, BOX_H = 40, GAP_X = 56, GAP_Y = 14, PAD = 12, LABEL_H = 16;
  const st = { el: null, from: "all", to: "all", selected: null, now: null, copied: null, hidden: { nodes: {}, routes: {} } };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function data() { return window.CRYPTO_LAB_TRANSFER || { nodes: {}, routes: [] }; }
  function nodeName(id, short) { const n = data().nodes[id]; return n ? (short && n.short) || n.name : id; }
  function kindOf(id) { return (data().nodes[id] || {}).kind || "bank"; }
  function nowDate() { return st.now ? new Date(st.now) : new Date(); }

  // 出発・行き先に選べるもの（どこかの段に出てくる地点）。並びは種類（KINDS の順）→ 名前
  function choices(d) {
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

  // 出発 from → 行き先 to の順に通るルートを、その間の段だけにして返す（端の段はその地点だけにする）。"all" はその側を切らない
  function routesBetween(routes, from, to) {
    const out = [];
    for (const r of routes) {
      const i = !from || from === "all" ? 0 : r.steps.findIndex((s) => s.nodes.indexOf(from) >= 0);
      if (i < 0 || i >= r.steps.length - 1) continue;   // 最後の段（行き先）からは出られない
      let j = r.steps.length - 1;
      if (to && to !== "all") {
        j = -1;
        for (let k = i + 1; k < r.steps.length; k++) if (r.steps[k].nodes.indexOf(to) >= 0) { j = k; break; }
        if (j < 0) continue;
      }
      // 両側とも「すべて」なら切らない。出発・行き先を選んだら、端の段をその地点だけにする（段に地点が何個もあるとき。Issue #34）
      if ((!from || from === "all") && (!to || to === "all")) { out.push(r); continue; }
      const steps = r.steps.slice(i, j + 1).map((s, k, a) => {
        let n = s;
        if (k === 0) n = Object.assign({}, n, { nodes: from && from !== "all" ? [from] : n.nodes, fee: undefined, feeText: undefined, cutoff: undefined });
        if (k === a.length - 1 && to && to !== "all") n = Object.assign({}, n, { nodes: [to] });
        return n;
      });
      out.push(Object.assign({}, r, { steps, cutHead: i, cutTail: r.steps.length - 1 - j }));
    }
    return out;
  }

  // 地図に出すもの（Issue #34）: hidden = { nodes: { <id>: true }, routes: { <id>: true } }。
  // 隠したルートは外す。段から隠した地点を外し、地点が 1 つも残らない段があるルートも外す
  function applyHidden(routes, hidden) {
    const hn = (hidden && hidden.nodes) || {}, hr = (hidden && hidden.routes) || {};
    const out = [];
    for (const r of routes) {
      if (hr[r.id]) continue;
      let changed = false, empty = false;
      const steps = r.steps.map((s) => {
        const ns = s.nodes.filter((id) => !hn[id]);
        if (!ns.length) empty = true;
        if (ns.length === s.nodes.length) return s;
        changed = true;
        return Object.assign({}, s, { nodes: ns });
      });
      if (empty) continue;
      out.push(changed ? Object.assign({}, r, { steps }) : r);
    }
    return out;
  }

  // 地図の箱の id。出発の段は「<id>@from」、行き先の段は「<id>@to」、間はそのまま（同じ銀行が両端に出ても箱を分ける）
  function roleSteps(r) {
    const last = r.steps.length - 1;
    return r.steps.map((s, i) => s.nodes.map((id) => (i === 0 ? id + "@from" : i === last ? id + "@to" : id)));
  }
  function baseId(key) { return String(key).replace(/@(from|to)$/, ""); }
  function roleOf(key) { const m = /@(from|to)$/.exec(String(key)); return m ? m[1] : "mid"; }

  // 受付の締め { ok, label, next? }。ok: 今なら当日に通せる。平日は月〜金（祝日は考えない）
  function cutoffState(c, now) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(c.until || ""));
    if (!m) return { ok: null, label: c.text || "" };
    const at = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), +m[1], +m[2], 0);
    const open = (d) => !c.weekdays || (d.getDay() >= 1 && d.getDay() <= 5);
    const hm = m[1] + ":" + m[2];
    if (open(now) && now < at(now)) return { ok: true, label: "今なら当日（今日 " + hm + " まで）" };
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    for (let k = 0; k < 7 && !open(d); k++) d.setDate(d.getDate() + 1);
    return { ok: false, label: "今は時間外（次は " + (d.getMonth() + 1) + "/" + d.getDate() + "（" + WD[d.getDay()] + "）の " + hm + " まで）", next: at(d) };
  }

  // ルートの今の状態 { state: "open" | "closed" | "always", label }。締めのある段が 1 つでも時間外なら closed
  function routeState(r, now) {
    const cs = r.steps.filter((s) => s.cutoff).map((s) => ({ s, c: cutoffState(s.cutoff, now) }));
    if (!cs.length) return { state: "always", label: "受付の時刻の条件は記載なし" };
    const ng = cs.find((x) => x.c.ok === false);
    if (ng) return { state: "closed", label: ng.c.label };
    return { state: "open", label: cs.map((x) => x.c.label).join("・") };
  }

  // 手数料の合計 { yen, unknown }。unknown: 書かれていない段がある
  function totalFee(r) {
    let yen = 0, unknown = false;
    r.steps.slice(1).forEach((s) => { if (typeof s.fee === "number") yen += s.fee; else unknown = true; });
    return { yen, unknown };
  }
  function feeLabel(f) { return f.unknown ? (f.yen ? f.yen.toLocaleString("ja-JP") + " 円＋未記載" : "未記載あり") : f.yen === 0 ? "無料" : f.yen.toLocaleString("ja-JP") + " 円"; }
  function stepFee(s) { return typeof s.fee === "number" ? (s.fee === 0 ? "無料" : s.fee.toLocaleString("ja-JP") + " 円") : "手数料 未記載"; }

  // チャットに貼る用の短い文。1 行目: 題と手数料。2 行目: 道筋。3 行目: 受付の締め。4 行目: 公式のページか「出典未確認」
  function routeText(r, now) {
    now = now || nowDate();
    const lines = ["【送金】" + r.title + "｜手数料 " + feeLabel(totalFee(r))];
    lines.push((r.cutHead ? "…→ " : "") + r.steps.map((s, i) => s.nodes.map((id) => nodeName(id, true)).join("／") +
      (i && s.cutoff ? "（" + s.cutoff.text + "）" : i && s.feeText ? "（" + s.feeText + "）" : "")).join(" → ") + (r.cutTail ? " →…" : ""));
    const rs = routeState(r, now);
    if (rs.state !== "always") lines.push(rs.label);
    const src = (r.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
    lines.push(src.length ? "公式: " + src[0].url : "※出典未確認。使う前に公式で確認");
    return lines.join("\n");
  }

  function mapSvg(routes) {
    if (!CL.charge || !CL.charge.layoutMap) return '<p class="meta">地図の部品（src/charge.js）を読めていません。</p>';
    const L = CL.charge.layoutMap(routes.map((r) => ({ id: r.id, steps: roleSteps(r).map((nodes) => ({ nodes })) })));
    if (!L.nodes.length) return '<p class="meta">描くルートがありません。</p>';
    const rowH = BOX_H + LABEL_H + GAP_Y;
    const W = PAD * 2 + L.cols * BOX_W + (L.cols - 1) * GAP_X;
    const H = PAD * 2 + L.rows * rowH - GAP_Y;
    const pos = {};
    for (const n of L.nodes) pos[n.id] = { x: PAD + n.col * (BOX_W + GAP_X), y: PAD + n.row * rowH };
    const sel = routes.find((r) => r.id === st.selected) || null;
    const onNode = {}, label = {};
    if (sel) { const rs = roleSteps(sel); sel.steps.forEach((s, i) => { for (const id of rs[i]) { onNode[id] = true; if (i) label[id] = s.cutoff ? stepFee(s) + "・" + s.cutoff.text : stepFee(s); } }); }
    const curve = (xa, ya, xb, yb) => { const m = (xa + xb) / 2; return " C" + m + " " + ya + " " + m + " " + yb + " " + xb + " " + yb; };
    const paths = L.edges.map((e) => {
      const a = pos[e.from], b = pos[e.to];
      const x1 = a.x + BOX_W, y1 = a.y + BOX_H / 2, x2 = b.x, y2 = b.y + BOX_H / 2;
      const on = sel && e.routes.indexOf(sel.id) >= 0;
      let dd;
      if (x2 <= x1) dd = "M" + x1 + " " + y1 + " C" + (x1 + 30) + " " + (y1 - 40) + " " + (x2 - 30) + " " + (y2 - 40) + " " + x2 + " " + y2;
      else {
        dd = "M" + x1 + " " + y1;
        let px = x1, py = y1;
        for (const v of e.via || []) {
          const vx = PAD + v.col * (BOX_W + GAP_X), vy = PAD + v.row * rowH + BOX_H / 2;
          dd += curve(px, py, vx, vy) + " L" + (vx + BOX_W) + " " + vy;
          px = vx + BOX_W; py = vy;
        }
        dd += curve(px, py, x2, y2);
      }
      return '<path class="cr-edge' + (on ? " on" : sel ? " dim" : "") + '" d="' + dd + '" marker-end="url(#trArrow)"><title>' +
        esc(nodeName(baseId(e.from)) + " → " + nodeName(baseId(e.to))) + "</title></path>";
    }).join("");
    const boxes = L.nodes.map((n) => {
      const p = pos[n.id], id = baseId(n.id), role = roleOf(n.id), kind = kindOf(id);
      const isStart = role === "to" ? st.to === id : st.from === id;
      const cls = "cr-node cr-k-" + kind + (sel ? (onNode[n.id] ? " on" : " dim") : "") + (isStart ? " start" : "");
      const tip = role === "to" ? "押すとここを行き先にする" : "押すとここを出発にする";
      return '<g class="' + cls + '" data-tr-node="' + esc(id) + '" data-tr-role="' + role + '" tabindex="0" role="button"><title>' + esc(nodeName(id)) + "（" + esc(KINDS[kind] || kind) + "）。" + tip + "</title>" +
        '<rect x="' + p.x + '" y="' + p.y + '" width="' + BOX_W + '" height="' + BOX_H + '" rx="8"/>' +
        '<text x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H / 2 + 4) + '" text-anchor="middle">' + esc(nodeName(id, true)) + "</text>" +
        (label[n.id] ? '<text class="cr-rate" x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H + 13) + '" text-anchor="middle">' + esc(label[n.id]) + "</text>" : "") +
        "</g>";
    }).join("");
    return '<svg class="cr-map" data-tr-part="map" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="送金ルートの地図">' +
      '<defs><marker id="trArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>' +
      paths + boxes + "</svg>";
  }

  function cardHtml(r, i, now) {
    const rs = routeState(r, now), f = totalFee(r);
    const src = (r.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
    const copyDone = st.copied && st.copied.id === r.id;
    return '<li class="cr-card' + (st.selected === r.id ? " sel" : "") + '" data-tr-route="' + esc(r.id) + '">' +
      '<div class="cr-head"><span class="cr-rank">' + (i + 1) + '</span><span class="cr-big' + (f.unknown ? " none" : "") + '">' + esc(feeLabel(f)) + "</span>" +
      '<h4 class="cr-title">' + esc(r.title) + "</h4>" +
      '<span class="cr-st tr-st-' + rs.state + '">' + esc(rs.label) + "</span>" +
      '<button type="button" class="cr-copy" data-tr-copy="' + esc(r.id) + '" title="チャットに貼る用の短い文をコピーする">' +
        (copyDone ? (st.copied.ok ? "✓ コピーした" : "コピーできなかった") : "📋 コピー") + "</button></div>" +
      '<ol class="cr-chain">' + (r.cutHead ? '<li class="cr-cut" title="出発より前の段は省いた">… ' + r.cutHead + " 段</li>" : "") +
      r.steps.map((s, k) => "<li>" + '<span class="cr-step">' + s.nodes.map((id) => esc(nodeName(id)) + '<span class="tr-kind">（' + esc(KINDS[kindOf(id)] || "") + "）</span>").join(" ／ ") + "</span>" +
        (k ? '<span class="cr-srate">' + esc(stepFee(s) + (s.feeText ? "・" + s.feeText : "")) + "</span>" : "") +
        (k && s.cutoff ? '<span class="tr-cut tr-cut-' + cutoffState(s.cutoff, now).ok + '" title="' + esc(cutoffState(s.cutoff, now).label) + '">⏰ ' + esc(s.cutoff.text) + "</span>" : "") +
        (s.how ? '<span class="cr-how">' + esc(s.how) + "</span>" : "") + "</li>").join("") +
      (r.cutTail ? '<li class="cr-cut" title="行き先より後の段は省いた">… ' + r.cutTail + " 段</li>" : "") + "</ol>" +
      (r.cautions && r.cautions.length ? '<details class="cr-caution"><summary>注意点（' + r.cautions.length + "）</summary><ul>" + r.cautions.map((c) => "<li>" + esc(c) + "</li>").join("") + "</ul></details>" : "") +
      '<div class="cr-src"><span class="cr-src-h">公式のソース</span>' + (src.length
        ? src.map((x) => '<a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(x.title || x.url) + "</a>" + (x.retrieved ? "（" + esc(x.retrieved) + (x.checked === "search" ? " に検索の要約で確認。ページは開いていない）" : " に確認）") : "")).join("・")
        : '<span class="cr-src-miss">未登録（' + esc(data().origin || "") + "を写したもの。出典未確認）</span>") + "</div></li>";
  }

  function visible() {
    return applyHidden(routesBetween(data().routes, st.from, st.to), st.hidden).sort((a, b) => a.steps.length - b.steps.length || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0));
  }

  function selectHtml(name, value, d) {
    const list = choices(d);
    return '<select data-tr="' + name + '"><option value="all"' + (value === "all" ? " selected" : "") + ">すべて</option>" +
      Object.keys(KINDS).map((k) => {
        const ids = list.filter((id) => (d.nodes[id] || {}).kind === k);
        return ids.length ? '<optgroup label="' + esc(KINDS[k]) + '">' + ids.map((id) => '<option value="' + esc(id) + '"' + (value === id ? " selected" : "") + ">" + esc(nodeName(id)) + "</option>").join("") + "</optgroup>" : "";
      }).join("") + "</select>";
  }

  // 地図に出すもの（Issue #34）: 種類ごとの札と、ルートの札。札を押すと出す・隠すが入れ替わる。aria-pressed="true" が出している札
  function chip(key, label, on, cls, tip) {
    return '<button type="button" class="tr-chip' + (cls ? " " + cls : "") + (on ? "" : " off") + '" data-tr-hide="' + esc(key) + '" aria-pressed="' + on + '" title="' + esc(tip) + '">' + esc(label) + "</button>";
  }
  function bulkBtns(group) {
    return '<span class="tr-bulk"><button type="button" data-tr-bulk="show:' + group + '">全部出す</button><button type="button" data-tr-bulk="hide:' + group + '">全部隠す</button></span>';
  }
  function filterHtml(d) {
    const list = choices(d), hn = st.hidden.nodes, hr = st.hidden.routes;
    const rows = Object.keys(KINDS).map((k) => {
      const ids = list.filter((id) => kindOf(id) === k);
      if (!ids.length) return "";
      return '<div class="tr-frow"><span class="tr-fh">' + esc(KINDS[k]) + "</span>" + bulkBtns(k) +
        '<span class="tr-chips">' + ids.map((id) => chip("node:" + id, nodeName(id, true), !hn[id], "cr-key cr-k-" + k, nodeName(id) + (hn[id] ? "（隠している。押すと出す）" : "（出している。押すと隠す）"))).join("") + "</span></div>";
    }).join("");
    const routes = '<div class="tr-frow"><span class="tr-fh">ルート</span>' + bulkBtns("routes") +
      '<span class="tr-chips">' + d.routes.map((r) => chip("route:" + r.id, r.title, !hr[r.id], "", r.title + (hr[r.id] ? "（隠している。押すと出す）" : "（出している。押すと隠す）"))).join("") + "</span></div>";
    return '<div class="tr-filter" data-tr-part="filter"><h3 class="cr-h">地図に出すもの</h3>' +
      '<p class="meta">札を押すと、地図と一覧に出す・隠すを切り替えます（線を消した札は隠しているもの）。隠した銀行などを通るしかないルートは出しません。</p>' + rows + routes + "</div>";
  }

  function html() {
    const d = data(), now = nowDate();
    const list = visible();
    const hiddenCount = routesBetween(d.routes, st.from, st.to).length - list.length;
    if (st.selected && !list.some((r) => r.id === st.selected)) st.selected = null;
    return '<div class="cr tr">' +
      '<p class="cr-intro">銀行・証券会社・第三者のサービスを通して、手数料をかけずにお金を別の銀行へ移す道筋（送金ルート）を並べます。出発と行き先を選ぶと、その順に通るルートだけをその間で描きます。「地図に出すもの」で、銀行・証券会社・ルートごとに出す・隠すを切り替えられます。</p>' +
      '<p class="caution"><strong>値は元の資料と検索の要約を写したものです。</strong>' + esc(d.origin || "") + "を元にしていて、各社の公式のページを開いて照らし合わせてはいません（" + esc(d.asof || "") + " 時点）。" +
      "手数料の無料の条件・回数・受付の時刻は変わります。送る前に各社の公式の情報で確かめてください。受付の締めの「今なら当日」は、この端末の時刻と曜日だけで決めていて、祝日は考えていません。</p>" +
      '<div class="cr-controls">' +
        "<label>出発 " + selectHtml("from", st.from, d) + "</label>" +
        "<label>行き先 " + selectHtml("to", st.to, d) + "</label>" +
      "</div>" + filterHtml(d) +
      '<h3 class="cr-h">ルートマップ' + (st.from !== "all" || st.to !== "all" ? "（" + (st.from !== "all" ? esc(nodeName(st.from)) : "すべて") + " → " + (st.to !== "all" ? esc(nodeName(st.to)) : "すべて") + "）" : "") + "</h3>" +
      '<div class="cr-map-wrap">' + mapSvg(list) + "</div>" +
      '<p class="meta">左の列が出発、右の列が行き先です（同じ銀行が両方に出ることがあります）。左や間の箱を押すとそこを出発に、右の箱を押すとそこを行き先にします。下の一覧のルートを押すと、その道筋が太くなり、段の手数料が箱の下に出ます。箱の色: ' +
        Object.keys(KINDS).map((k) => '<span class="cr-key cr-k-' + k + '">' + esc(KINDS[k]) + "</span>").join(" ") + "</p>" +
      '<h3 class="cr-h">ルート（' + list.length + " 件" + (hiddenCount > 0 ? "・隠している " + hiddenCount + " 件" : "") + "）</h3>" +
      (list.length ? '<ol class="cr-list">' + list.map((r, i) => cardHtml(r, i, now)).join("") + "</ol>"
        : '<p class="meta">' + (hiddenCount > 0 ? "出すルートがありません。「地図に出すもの」で隠したものを出してください。" : "この出発と行き先を通るルートはありません。") + "</p>") +
      "</div>";
  }

  function draw() { if (st.el) st.el.innerHTML = html(); }
  function pick(id) { return id === "all" || data().nodes[id] ? id : "all"; }
  function setFrom(id) { st.from = pick(id); if (st.from !== "all" && st.from === st.to) st.to = "all"; st.selected = null; draw(); }
  function setTo(id) { st.to = pick(id); if (st.to !== "all" && st.from === st.to) st.from = "all"; st.selected = null; draw(); }
  function select(id) { st.selected = st.selected === id ? null : id; draw(); }
  // 出す・隠すを入れ替える。key は "node:<id>" か "route:<id>"
  function toggleHidden(key) {
    const m = /^(node|route):(.+)$/.exec(String(key || ""));
    if (!m) return;
    const id = m[2];
    if (m[1] === "node" ? !data().nodes[id] : !data().routes.some((r) => r.id === id)) return;
    const box = m[1] === "node" ? st.hidden.nodes : st.hidden.routes;
    if (box[id]) delete box[id]; else box[id] = true;
    draw();
  }
  // まとめて出す・隠す。group は種類（bank・securities・service）か "routes"
  function setGroup(group, show) {
    const ids = group === "routes" ? data().routes.map((r) => r.id) : choices().filter((id) => kindOf(id) === group);
    const box = group === "routes" ? st.hidden.routes : st.hidden.nodes;
    for (const id of ids) { if (show) delete box[id]; else box[id] = true; }
    draw();
  }
  // そのルートの短い文をコピーする → Promise<文 | null>。写すのは charge.js の copyText
  function copyRoute(id) {
    const r = visible().find((x) => x.id === id);
    if (!r) return Promise.resolve(null);
    const text = routeText(r);
    const copy = CL.charge && CL.charge.copyText ? CL.charge.copyText(text) : Promise.resolve(false);
    return copy.then((ok) => { st.copied = { id, ok }; draw(); return text; });
  }

  function onClick(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const cp = t.closest("[data-tr-copy]");
    if (cp) { copyRoute(cp.getAttribute("data-tr-copy")); return; }
    const hide = t.closest("[data-tr-hide]");
    if (hide) { toggleHidden(hide.getAttribute("data-tr-hide")); return; }
    const bulk = t.closest("[data-tr-bulk]");
    if (bulk) { const v = bulk.getAttribute("data-tr-bulk").split(":"); setGroup(v[1], v[0] === "show"); return; }
    const node = t.closest("[data-tr-node]");
    if (node) { pickNode(node); return; }
    if (t.closest("summary, a, select, input, label")) return;
    const card = t.closest("[data-tr-route]");
    if (card) select(card.getAttribute("data-tr-route"));
  }
  function onChange(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    if (t.getAttribute("data-tr") === "from") setFrom(t.value);
    else if (t.getAttribute("data-tr") === "to") setTo(t.value);
  }
  function onKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const node = e.target && e.target.closest ? e.target.closest("[data-tr-node]") : null;
    if (node) { if (e.preventDefault) e.preventDefault(); pickNode(node); }
  }
  // 地図の箱を押した: 右の列（行き先の箱）なら行き先に、ほかは出発にする
  function pickNode(node) {
    const id = node.getAttribute("data-tr-node");
    if (node.getAttribute("data-tr-role") === "to") setTo(id); else setFrom(id);
  }

  function mount(el, opts) {
    opts = opts || {};
    if (st.el && st.el !== el) unmount();
    if (opts.now) st.now = opts.now;
    if (st.el !== el) {
      st.el = el;
      if (el && el.addEventListener) { el.addEventListener("click", onClick); el.addEventListener("change", onChange); el.addEventListener("keydown", onKey); }
    }
    draw();
  }
  function unmount() {
    if (st.el && st.el.removeEventListener) { st.el.removeEventListener("click", onClick); st.el.removeEventListener("change", onChange); st.el.removeEventListener("keydown", onKey); }
    st.el = null;
  }

  CL.transfer = { mount, unmount, html, state: () => st, setFrom, setTo, select, toggleHidden, setGroup, copyRoute, routeText, choices, routesBetween, applyHidden, roleSteps, cutoffState, routeState, totalFee, nodeName, KINDS };
})(window);
