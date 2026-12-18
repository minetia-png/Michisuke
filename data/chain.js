// app「チェーン間ルート」（Issue #19）: あるチェーンのトークンを、別のチェーンへ移す道筋（ブリッジ・交換の組み合わせ）を並べ、地図に描く。
// データは src/chain_routes.js（window.CRYPTO_LAB_CHAINS。手で入れた目安。出典未確認）。この画面は通信も保存もしない。
// できること:
//   - 出発（トークンとチェーン）・行き先（チェーンと、どのトークンで受け取るか）・額（米ドル）を選ぶと、3 回までの乗り継ぎで行ける道筋を全部探す。
//   - 並べ方: 手数料の安い順（既定）・早い順・乗り継ぎの少ない順。
//   - 手数料: 額 × 率 ＋ 固定の手数料 ＋ ガス代（出発のチェーン。受け取りの操作が要るときは行き先のチェーンも）を、乗り継ぐたびに額から引いて足す。
//   - 流通量: 乗り継ぎごとに、その時の額を「1 回で送っても手数料が大きく変わらない額の目安」と比べ、いちばん悪いものをルートの判定にする。
//   - ネイティブトークン: 「ガス代のネイティブトークンを持っていない」を選ぶと、ガス代が要る所で止まるルートを「通れない」として後ろに回す。
//     ガスレスの交換で USDC をネイティブトークンに替える・ガスの補給を受け取る、で通れるルートはそのまま並ぶ。
//   - 遠回りは省く: 一度出たチェーンへ戻る道と、同じトークンのままブリッジを 2 回続ける道（1 回で行けるとき）は出さない。
//   - 全体図（#19 の返事）: 左にチェーン、右にブリッジを並べ、そのブリッジがそのチェーンを扱えば線で結ぶ（overview）。
//     箱を押すと、つながる先を強めて説明を出す（selectOverview）。同じチェーンの中の交換は図に入れず、チェーンの説明に出す。
//   - ルートマップ: 上位のルート（最大 6 本）を左から右へ箱と線で描く（並べ方はチャージルートの layoutMap を使う）。
//     線を合わせて輪になるルートは地図に入れない（列が伸びて地図が見えなくなるため。mapRoutes）。
//     ルートを押すとその線が太くなり、乗り継ぎのブリッジと手数料が箱の下に出る。箱を押すとそこを出発にする。
// 決まりは DOM に触らない関数（findRoutes・evaluate・sortRoutes・liquidity）に分け、tests/test_chain.js で確かめる。
(function (window) {
  "use strict";
  const CL = (window.CL = window.CL || {});
  const SORTS = [["cost", "手数料の安い順"], ["time", "早い順"], ["hops", "乗り継ぎの少ない順"]];
  const LIQ = {
    unlimited: { rank: 0, label: "制限なし（焼いて作る・預けて作る）" },
    ok: { rank: 1, label: "十分（目安）" },
    split: { rank: 2, label: "分けて送ると安全" },
    short: { rank: 3, label: "足りないおそれ" }
  };
  const MAX_HOPS = 3, MAP_ROUTES = 6, LIST_ROUTES = 12;
  const BOX_W = 130, BOX_H = 44, GAP_X = 56, GAP_Y = 24, PAD = 12, LABEL_H = 16;
  const st = { el: null, from: "usdc_arbitrum", toChain: "base", toToken: "any", amount: 1000, noNative: false, sort: "cost", selected: null, showAll: false, ov: null };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function data() { return window.CRYPTO_LAB_CHAINS || { chains: {}, nodes: {}, bridges: {}, hops: [] }; }
  function chainOf(id, d) { d = d || data(); const n = d.nodes[id]; return n ? d.chains[n.chain] : null; }
  function isNative(id, d) { d = d || data(); const n = d.nodes[id], c = chainOf(id, d); return !!(n && c && n.token === c.native); }
  function nodeName(id, d) { d = d || data(); const n = d.nodes[id], c = chainOf(id, d); return n && c ? n.token + "（" + c.name + "）" : id; }
  function usd(x) { return "$" + (Math.abs(x) >= 100 ? Math.round(x).toLocaleString("en-US") : x.toFixed(2)); }
  function fmtMinutes(m) {
    if (m < 1) return "1 分未満";
    if (m < 60) return "約 " + Math.round(m) + " 分";
    if (m < 1440) return "約 " + Math.round(m / 60) + " 時間";
    return "約 " + Math.round(m / 1440) + " 日";
  }

  // 1 回の乗り継ぎの流通量の判定。amount はその乗り継ぎで送る額（米ドル）
  function liquidity(hop, amount) {
    if (hop.depthUsd == null) return "unlimited";
    if (amount <= hop.depthUsd) return "ok";
    if (amount <= hop.depthUsd * 3) return "split";
    return "short";
  }

  // 乗り継ぎの並び path を、額 amount で通したときの見積もり
  //   { id, hops, cost, costPct, out, minutes, liquidity, problems: [文], ok, steps: [{ hop, fee, amount, liq }] }
  function evaluate(path, amount, noNative, d) {
    d = d || data();
    let amt = amount, cost = 0, minutes = 0, liq = "unlimited";
    const gasOn = {};   // ネイティブトークンを手に入れたチェーン（ガスの補給・ネイティブへの交換）
    const problems = [], steps = [];
    const hasGas = (nodeId) => !noNative || isNative(nodeId, d) || gasOn[d.nodes[nodeId].chain];
    for (const h of path) {
      const fc = chainOf(h.from, d), tc = chainOf(h.to, d);
      if (!h.gasless && !hasGas(h.from)) problems.push(fc.name + " で " + fc.native + " が要る（" + (d.bridges[h.via] || {}).short + " のガス代）");
      if (h.destGas && !hasGas(h.to)) problems.push(tc.name + " で受け取りの操作に " + tc.native + " が要る");
      const l = liquidity(h, amt);
      if (LIQ[l].rank > LIQ[liq].rank) liq = l;
      const fee = amt * h.feePct / 100 + h.feeUsd + (h.gasless ? 0 : fc.gasUsd) + (h.destGas ? tc.gasUsd : 0);
      steps.push({ hop: h, fee, amount: amt, liq: l });
      amt -= fee; cost += fee; minutes += h.minutes;
      if (h.refuel || isNative(h.to, d)) gasOn[d.nodes[h.to].chain] = true;
    }
    if (amt <= 0) problems.push("手数料が送る額を上回る");
    return {
      id: path.map((h) => h.id).join("|"), hops: path.slice(), steps,   // 写す（findRoutes は path を使い回して空に戻す）
      cost, costPct: amount > 0 ? cost / amount * 100 : 0, out: amt, minutes, liquidity: liq,
      problems, ok: problems.length === 0
    };
  }

  // 出発 from から、行き先（toChain・toToken。"any" はどのトークンでも）まで、maxHops 回までの乗り継ぎの道筋を全部探して見積もる。
  // 同じ箱は 2 回通らない。行き先に着いたらそこで終わる（その先へは進まない）
  function findRoutes(opts, d) {
    d = d || data();
    const o = Object.assign({ toToken: "any", amount: 1000, noNative: false, maxHops: MAX_HOPS }, opts);
    const out = {};
    for (const h of d.hops) (out[h.from] = out[h.from] || []).push(h);
    const isGoal = (id) => { const n = d.nodes[id]; return n && n.chain === o.toChain && (o.toToken === "any" || n.token === o.toToken); };
    const direct = {};   // 1 回で行ける組（"from>to"）
    for (const h of d.hops) direct[h.from + ">" + h.to] = true;
    const isBridge = (h) => ((d.bridges[h.via] || {}).kind || "bridge") === "bridge";
    const found = [];
    const seen = { [o.from]: true };
    const left = {};     // 出ていったチェーン（戻らない）
    const walk = (node, path) => {
      if (path.length && isGoal(node)) { found.push(evaluate(path, o.amount, o.noNative, d)); return; }
      if (path.length >= o.maxHops) return;
      const here = d.nodes[node].chain;
      for (const h of out[node] || []) {
        if (seen[h.to]) continue;
        const there = d.nodes[h.to].chain;
        // 一度出たチェーンへ戻る道は省く（遠回りなだけ。地図に輪ができて並べられない。#19 の返事）
        if (there !== here && left[there]) continue;
        // 同じトークンのまま 2 回続けてブリッジで乗り継ぐ道は、1 回で行けるなら省く（CCTP で別のチェーンを経由するだけの道など）
        const last = path[path.length - 1];
        if (last && isBridge(last) && isBridge(h) && d.nodes[last.from].token === d.nodes[h.to].token &&
          d.nodes[last.to].token === d.nodes[h.to].token && direct[last.from + ">" + h.to]) continue;
        const leaving = there !== here && !left[here];
        if (leaving) left[here] = true;
        seen[h.to] = true; path.push(h);
        walk(h.to, path);
        path.pop(); seen[h.to] = false;
        if (leaving) left[here] = false;
      }
    };
    if (d.nodes[o.from] && !isGoal(o.from)) walk(o.from, []);
    return found;
  }

  // 並べる。通れるものが先。key: "cost" | "time" | "hops"。同じなら手数料 → 時間 → id
  function sortRoutes(list, key) {
    const v = (r) => (key === "time" ? r.minutes : key === "hops" ? r.hops.length : r.cost);
    return list.slice().sort((a, b) => (a.ok === b.ok ? 0 : a.ok ? -1 : 1) || v(a) - v(b) || a.cost - b.cost || a.minutes - b.minutes || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }

  // 地図に描くルートを選ぶ。前から順に入れ、線を合わせると輪（A → B と B → A など）になるルートは入れない。
  //   layoutMap は「最長の道」で列を決めるので、輪があると列が箱の数まで伸び、箱が右へ散らばって地図が見えなくなる（#19 の返事）
  function mapRoutes(routes) {
    const next = {};   // 箱 → 線の先
    const reach = (a, b) => {   // a から b へ行けるか
      const stack = [a], seen = {};
      while (stack.length) {
        const x = stack.pop();
        if (x === b) return true;
        if (seen[x]) continue;
        seen[x] = true;
        for (const y of next[x] || []) stack.push(y);
      }
      return false;
    };
    const out = [];
    for (const r of routes) {
      if (r.hops.some((h) => reach(h.to, h.from))) continue;
      const added = [];
      let loop = false;
      for (const h of r.hops) {
        if (reach(h.to, h.from)) { loop = true; break; }
        (next[h.from] = next[h.from] || []).push(h.to); added.push(h);
      }
      if (loop) { for (const h of added) next[h.from].splice(next[h.from].lastIndexOf(h.to), 1); continue; }
      out.push(r);
    }
    return out;
  }

  // 地図の線と箱の並び（チャージルートの layoutMap に渡す形にする）
  function mapLayout(routes) {
    if (!CL.charge || !CL.charge.layoutMap) return null;
    return CL.charge.layoutMap(routes.map((r) => ({ id: r.id, steps: [{ nodes: [r.hops[0].from] }].concat(r.hops.map((h) => ({ nodes: [h.to] }))) })));
  }

  function hopFeeText(s, d) {
    const h = s.hop, parts = [];
    if (h.feePct) parts.push(h.feePct + "%");
    if (h.feeUsd) parts.push(usd(h.feeUsd));
    const fc = chainOf(h.from, d), tc = chainOf(h.to, d);
    if (!h.gasless) parts.push("ガス " + usd(fc.gasUsd));
    if (h.destGas) parts.push("受け取りのガス " + usd(tc.gasUsd));
    return parts.join(" ＋ ") + " ＝ " + usd(s.fee);
  }

  function mapSvg(routes) {
    const d = data();
    const L = mapLayout(routes);
    if (L == null) return '<p class="meta">地図の部品（src/charge.js）を読めていません。</p>';
    if (!L.nodes.length) return '<p class="meta">描くルートがありません。</p>';
    const rowH = BOX_H + LABEL_H + GAP_Y;
    const W = PAD * 2 + L.cols * BOX_W + (L.cols - 1) * GAP_X;
    const H = PAD * 2 + L.rows * rowH - GAP_Y;
    const pos = {};
    for (const n of L.nodes) pos[n.id] = { x: PAD + n.col * (BOX_W + GAP_X), y: PAD + n.row * rowH };
    const sel = routes.find((r) => r.id === st.selected) || null;
    const onNode = {}, label = {};
    if (sel) {
      onNode[sel.hops[0].from] = true;
      for (const h of sel.hops) { onNode[h.to] = true; label[h.to] = (d.bridges[h.via] || {}).short || h.via; }
    }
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
      return '<path class="cr-edge' + (on ? " on" : sel ? " dim" : "") + '" d="' + dd + '" marker-end="url(#cnArrow)"><title>' +
        esc(nodeName(e.from, d) + " → " + nodeName(e.to, d)) + "</title></path>";
    }).join("");
    const boxes = L.nodes.map((n) => {
      const p = pos[n.id], node = d.nodes[n.id] || {}, c = chainOf(n.id, d) || {};
      const cls = "cr-node cn-c-" + esc(node.chain || "x") + (sel ? (onNode[n.id] ? " on" : " dim") : "") + (st.from === n.id ? " start" : "");
      return '<g class="' + cls + '" data-cn-node="' + esc(n.id) + '" tabindex="0" role="button"><title>' + esc(nodeName(n.id, d)) + "。押すとここを出発にする</title>" +
        '<rect x="' + p.x + '" y="' + p.y + '" width="' + BOX_W + '" height="' + BOX_H + '" rx="8"/>' +
        '<text x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + 19) + '" text-anchor="middle" class="cn-tok">' + esc(node.token || n.id) + "</text>" +
        '<text x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + 35) + '" text-anchor="middle">' + esc(c.name || "") + "</text>" +
        (label[n.id] ? '<text class="cr-rate" x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H + 13) + '" text-anchor="middle">' + esc(label[n.id]) + "</text>" : "") +
        "</g>";
    }).join("");
    return '<svg class="cr-map" data-cn-part="map" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="チェーン間のルートマップ">' +
      '<defs><marker id="cnArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>' +
      paths + boxes + "</svg>";
  }

  // チェーンとブリッジの全体図の中身（#19 の返事「チェーンの種類とブリッジをマップにして」）。交換（kind: "swap"）は入れない。
  //   { chains: [チェーンの id], bridges: [{ id, chains: { <チェーンの id>: [トークン] } }], swaps: { <チェーンの id>: [交換の id] } }
  function overview(d) {
    d = d || data();
    const bridges = {}, swaps = {};
    for (const h of d.hops) {
      const b = d.bridges[h.via] || {};
      if ((b.kind || "bridge") !== "bridge") {
        const c = d.nodes[h.from].chain;
        swaps[c] = swaps[c] || [];
        if (swaps[c].indexOf(h.via) < 0) swaps[c].push(h.via);
        continue;
      }
      const e = (bridges[h.via] = bridges[h.via] || {});
      for (const id of [h.from, h.to]) {
        const n = d.nodes[id];
        e[n.chain] = e[n.chain] || [];
        if (e[n.chain].indexOf(n.token) < 0) e[n.chain].push(n.token);
      }
    }
    return {
      chains: Object.keys(d.chains),
      bridges: Object.keys(d.bridges).filter((id) => bridges[id]).map((id) => ({ id, chains: bridges[id] })),
      swaps
    };
  }

  const OV_W = 150, OV_GAP = 200, OV_ROW = BOX_H + 14;
  function overviewSvg() {
    const d = data(), ov = overview(d);
    const sel = st.ov || "";
    const selC = sel.indexOf("c:") === 0 ? sel.slice(2) : null, selB = sel.indexOf("b:") === 0 ? sel.slice(2) : null;
    const n = Math.max(ov.chains.length, ov.bridges.length);
    const H = PAD * 2 + n * OV_ROW - 14, W = PAD * 2 + OV_W * 2 + OV_GAP;
    const top = (count) => PAD + (n - count) * OV_ROW / 2;
    const cy = {}, by = {};
    ov.chains.forEach((c, i) => { cy[c] = top(ov.chains.length) + i * OV_ROW; });
    ov.bridges.forEach((b, i) => { by[b.id] = top(ov.bridges.length) + i * OV_ROW; });
    const bx = PAD + OV_W + OV_GAP;
    const lit = (c, b) => (selC ? c === selC : selB ? b === selB : false);
    const edges = [];
    for (const b of ov.bridges) for (const c of Object.keys(b.chains)) {
      const x1 = PAD + OV_W, y1 = cy[c] + BOX_H / 2, x2 = bx, y2 = by[b.id] + BOX_H / 2, m = (x1 + x2) / 2;
      const on = lit(c, b.id);
      edges.push('<path class="cr-edge' + (on ? " on" : sel ? " dim" : "") + '" d="M' + x1 + " " + y1 + " C" + m + " " + y1 + " " + m + " " + y2 + " " + x2 + " " + y2 + '"><title>' +
        esc(d.chains[c].name + " ⇄ " + d.bridges[b.id].name + "（" + b.chains[c].join("・") + "）") + "</title></path>");
    }
    const linkedC = {}, linkedB = {};
    for (const b of ov.bridges) for (const c of Object.keys(b.chains)) if (lit(c, b.id)) { linkedC[c] = true; linkedB[b.id] = true; }
    const box = (x, y, key, cls, l1, l2, title) => '<g class="cr-node ' + cls + '" data-cn-ov="' + esc(key) + '" tabindex="0" role="button"><title>' + esc(title) + "</title>" +
      '<rect x="' + x + '" y="' + y + '" width="' + OV_W + '" height="' + BOX_H + '" rx="8"/>' +
      '<text x="' + (x + OV_W / 2) + '" y="' + (y + 19) + '" text-anchor="middle" class="cn-tok">' + esc(l1) + "</text>" +
      '<text x="' + (x + OV_W / 2) + '" y="' + (y + 35) + '" text-anchor="middle">' + esc(l2) + "</text></g>";
    const state = (key, linked) => (sel ? (sel === key ? " on" : linked ? "" : " dim") : "");
    const cBoxes = ov.chains.map((c) => {
      const ch = d.chains[c];
      return box(PAD, cy[c], "c:" + c, "cn-c-" + esc(c) + state("c:" + c, linkedC[c]), ch.name, "ガス代: " + ch.native, ch.name + "。押すとつながるブリッジを強める");
    }).join("");
    const bBoxes = ov.bridges.map((b) => {
      const toks = [];
      for (const c of Object.keys(b.chains)) for (const t of b.chains[c]) if (toks.indexOf(t) < 0) toks.push(t);
      return box(bx, by[b.id], "b:" + b.id, "cn-ov-bridge" + state("b:" + b.id, linkedB[b.id]), d.bridges[b.id].short, toks.join("・"), d.bridges[b.id].name + "。押すとつながるチェーンを強める");
    }).join("");
    return '<svg class="cr-map" data-cn-part="overview" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="チェーンとブリッジの全体図">' +
      edges.join("") + cBoxes + bBoxes + "</svg>";
  }

  // 全体図で選んだものの説明
  function overviewInfo() {
    const d = data(), ov = overview(d), sel = st.ov || "";
    if (sel.indexOf("c:") === 0) {
      const c = sel.slice(2), ch = d.chains[c];
      if (!ch) return "";
      const bs = ov.bridges.filter((b) => b.chains[c]).map((b) => d.bridges[b.id].short + "（" + b.chains[c].join("・") + "）");
      const sw = (ov.swaps[c] || []).map((id) => d.bridges[id].short);
      return '<p class="meta cn-ov-info"><strong>' + esc(ch.name) + "</strong>（ガス代は " + esc(ch.native) + "）とつながるブリッジ: " + esc(bs.join("、") || "なし") +
        "。チェーンの中の交換: " + esc(sw.join("、") || "なし") + "。</p>";
    }
    if (sel.indexOf("b:") === 0) {
      const b = ov.bridges.find((x) => x.id === sel.slice(2));
      if (!b) return "";
      const cs = Object.keys(b.chains).map((c) => d.chains[c].name + "（" + b.chains[c].join("・") + "）");
      return '<p class="meta cn-ov-info"><strong>' + esc(d.bridges[b.id].name) + "</strong>: " + esc(cs.join("、")) + "。" + esc(d.bridges[b.id].note || "") + "</p>";
    }
    return '<p class="meta cn-ov-info">チェーンかブリッジの箱を押すと、つながる先を強めて、その説明を出します。もう一度押すと戻ります。</p>';
  }

  function cardHtml(r, i) {
    const d = data();
    const gas = !st.noNative ? "ガス代のネイティブトークンを持っている前提"
      : r.ok ? "ネイティブトークンが無くても通れる" : "ネイティブトークンが無いと通れない";
    return '<li class="cn-card' + (r.ok ? "" : " blocked") + (st.selected === r.id ? " sel" : "") + '" data-cn-route="' + esc(r.id) + '">' +
      '<div class="cr-head"><span class="cr-rank">' + (i + 1) + "</span>" +
      '<span class="cr-big" title="手数料とガス代の合計（目安）">' + esc(usd(r.cost)) + '</span><span class="cr-tag">' + esc(r.costPct.toFixed(2)) + "%</span>" +
      '<span class="cn-fact">' + esc(fmtMinutes(r.minutes)) + "</span>" +
      '<span class="cn-fact">乗り継ぎ ' + r.hops.length + " 回</span>" +
      '<span class="cn-fact">受け取り ' + esc(usd(Math.max(0, r.out))) + "</span>" +
      '<button type="button" class="cr-copy" data-cn-copy="' + esc(r.id) + '" title="チャットに貼る用の短い文をコピーする">' +
        (st.copied && st.copied.id === r.id ? (st.copied.ok ? "✓ コピーした" : "コピーできなかった") : "📋 コピー") + "</button></div>" +
      '<div class="cn-badges"><span class="cn-liq cn-liq-' + r.liquidity + '">流通量: ' + esc(LIQ[r.liquidity].label) + "</span>" +
      '<span class="cn-gas' + (r.ok ? "" : " bad") + '">' + esc(gas) + "</span></div>" +
      (r.problems.length ? '<ul class="cn-problems">' + r.problems.map((p) => "<li>" + esc(p) + "</li>").join("") + "</ul>" : "") +
      '<ol class="cn-hops">' + r.steps.map((s) => {
        const h = s.hop, b = d.bridges[h.via] || {};
        const flags = [];
        if (h.gasless) flags.push("ガスレス");
        if (h.destGas) flags.push("行き先で受け取りの操作");
        if (h.refuel) flags.push("ガスの補給つき");
        return "<li>" +
          '<span class="cr-step">' + esc(nodeName(h.from, d)) + " → " + esc(nodeName(h.to, d)) + "</span>" +
          '<span class="cn-via">' + esc(b.name || h.via) + "</span>" +
          '<span class="cn-fee">' + esc(hopFeeText(s, d)) + "・" + esc(fmtMinutes(h.minutes)) + "・流通量 " + esc(LIQ[s.liq].label) + "</span>" +
          (flags.length ? '<span class="cn-flags">' + flags.map((f) => '<span class="cr-tag">' + esc(f) + "</span>").join("") + "</span>" : "") +
          (h.gaslessHow ? '<span class="cr-how">' + esc(h.gaslessHow) + "</span>" : "") +
          (h.note || b.note ? '<span class="cr-how">' + esc(h.note || b.note) + "</span>" : "") +
          "</li>";
      }).join("") + "</ol></li>";
  }

  // チャットに貼る用の短い文（#19 の返事「ルートをチャットで送る用に、テキストでコンパクトにまとめてコピー」）
  //   1 行目: 出発 → 着く箱と額。2 行目: 道筋（[ブリッジ]）。3 行目: 手数料・時間・受け取り・流通量。
  //   ネイティブなしのときはその判定と要るもの。最後に「目安・出典未確認」
  function routeText(r, amount, noNative) {
    const d = data();
    const last = r.hops[r.hops.length - 1];
    const lines = ["【チェーン間】" + nodeName(r.hops[0].from, d) + " → " + nodeName(last.to, d) + "｜" + usd(amount),
      nodeName(r.hops[0].from, d) + r.hops.map((h) => " →[" + ((d.bridges[h.via] || {}).short || h.via) + "]→ " + nodeName(h.to, d)).join(""),
      "手数料 " + usd(r.cost) + "（" + r.costPct.toFixed(2) + "%）・" + fmtMinutes(r.minutes) + "・受け取り " + usd(Math.max(0, r.out)) + "・流通量 " + LIQ[r.liquidity].label];
    if (noNative) lines.push(r.ok ? "ネイティブトークンなしで通れる" : "ネイティブトークンが要る: " + r.problems.join("／"));
    lines.push("※手数料は目安・出典未確認。送る前に各ブリッジの見積もりで確認");
    return lines.join("\n");
  }
  // そのルートの短い文をコピーする → Promise<文 | null>。写すのは charge.js の copyText
  function copyRoute(id) {
    const r = visible().all.find((x) => x.id === id);
    if (!r) return Promise.resolve(null);
    const text = routeText(r, st.amount, st.noNative);
    const copy = CL.charge && CL.charge.copyText ? CL.charge.copyText(text) : Promise.resolve(false);
    return copy.then((ok) => { st.copied = { id, ok }; draw(); return text; });
  }

  // 今の選び方で探して並べたもの
  function visible() {
    const all = sortRoutes(findRoutes({ from: st.from, toChain: st.toChain, toToken: st.toToken, amount: st.amount, noNative: st.noNative }), st.sort);
    return { all, ok: all.filter((r) => r.ok).length };
  }

  function nodeOptions(d) {
    return Object.keys(d.chains).map((c) => {
      const ids = Object.keys(d.nodes).filter((id) => d.nodes[id].chain === c);
      return '<optgroup label="' + esc(d.chains[c].name) + '">' + ids.map((id) => '<option value="' + esc(id) + '"' + (st.from === id ? " selected" : "") + ">" + esc(nodeName(id, d)) + "</option>").join("") + "</optgroup>";
    }).join("");
  }

  function html() {
    const d = data();
    const fromNode = d.nodes[st.from];
    const same = fromNode && fromNode.chain === st.toChain && st.toToken === "any";
    const v = same ? { all: [], ok: 0 } : visible();
    const list = st.showAll ? v.all : v.all.slice(0, LIST_ROUTES);
    if (st.selected && !list.some((r) => r.id === st.selected)) st.selected = null;
    let forMap = mapRoutes(v.ok ? v.all.filter((r) => r.ok) : v.all).slice(0, MAP_ROUTES);
    if (st.selected && !forMap.some((r) => r.id === st.selected)) { const s = list.find((r) => r.id === st.selected); if (s) forMap = mapRoutes(forMap.concat([s])); }
    const tokens = Object.keys(d.nodes).filter((id) => d.nodes[id].chain === st.toChain).map((id) => d.nodes[id].token);
    return '<div class="cr cn">' +
      '<p class="cr-intro">あるチェーンのトークンを別のチェーンへ移す道筋（ブリッジと交換の組み合わせ）を、3 回までの乗り継ぎで探して並べます。' +
        "手数料はガス代を含めた合計、流通量は送る額で足りるか、ネイティブトークン（ガス代）が無くても通れるかを、ルートごとに出します。</p>" +
      '<p class="caution"><strong>どの値も目安で、出典未確認です。</strong>' + esc(d.origin || "") + "（" + esc(d.asof || "") + " 時点）。" +
        "手数料・ガス代・流通量はその時々で大きく変わります。定期的に取り直す仕組みはまだありません。送る前に、各ブリッジの画面の見積もりで確かめてください。</p>" +
      '<h3 class="cr-h">チェーンとブリッジの全体図（左: チェーン、右: ブリッジ。線は、そのブリッジがそのチェーンを扱うこと）</h3>' +
      '<div class="cr-map-wrap">' + overviewSvg() + "</div>" + overviewInfo() +
      '<h3 class="cr-h">ルートを探す</h3>' +
      '<div class="cr-controls">' +
        '<label>出発 <select data-cn="from">' + nodeOptions(d) + "</select></label>" +
        '<label>行き先 <select data-cn="toChain">' + Object.keys(d.chains).map((c) => '<option value="' + esc(c) + '"' + (st.toChain === c ? " selected" : "") + ">" + esc(d.chains[c].name) + "</option>").join("") + "</select></label>" +
        '<label>受け取る <select data-cn="toToken"><option value="any"' + (st.toToken === "any" ? " selected" : "") + ">どれでも</option>" +
          tokens.map((t) => '<option value="' + esc(t) + '"' + (st.toToken === t ? " selected" : "") + ">" + esc(t) + "</option>").join("") + "</select></label>" +
        '<label>額 $ <input type="number" min="1" step="1" data-cn="amount" value="' + esc(st.amount) + '" class="cn-amount"></label>' +
        '<label class="cr-ended"><input type="checkbox" data-cn="noNative"' + (st.noNative ? " checked" : "") + "> ガス代のネイティブトークンを持っていない</label>" +
        '<span class="cr-sorts" role="group" aria-label="並べ方">' + SORTS.map((s) => '<button type="button" data-cn-sort="' + s[0] + '" aria-pressed="' + (st.sort === s[0]) + '"' + (st.sort === s[0] ? ' class="on"' : "") + ">" + esc(s[1]) + "</button>").join("") + "</span>" +
      "</div>" +
      (same ? '<p class="meta">出発と行き先が同じチェーンです。受け取るトークンを選ぶと、同じチェーンの中の交換を出します。</p>' :
        '<h3 class="cr-h">ルートマップ（' + esc(nodeName(st.from, d)) + " → " + esc((d.chains[st.toChain] || {}).name || "") + "。上位 " + forMap.length + " 本）</h3>" +
        '<div class="cr-map-wrap">' + mapSvg(forMap) + "</div>" +
        '<p class="meta">箱を押すとそこを出発にします。下の一覧のルートを押すと、その線が太くなり、乗り継ぎのブリッジが箱の下に出ます。</p>' +
        '<h3 class="cr-h">ルート（' + v.all.length + " 本" + (st.noNative ? "・ネイティブトークンなしで通れるのは " + v.ok + " 本" : "") + "）</h3>" +
        (list.length ? '<ol class="cr-list">' + list.map((r, i) => cardHtml(r, i)).join("") + "</ol>" : '<p class="meta">3 回までの乗り継ぎでは行けません。</p>') +
        (v.all.length > LIST_ROUTES ? '<p><button type="button" class="cr-btn" data-cn-more="1">' + (st.showAll ? "上位 " + LIST_ROUTES + " 本だけにする" : "残り " + (v.all.length - LIST_ROUTES) + " 本も出す") + "</button></p>" : "")) +
      (CL.routesEdit ? CL.routesEdit.html("chains") : "") +   // データを直す欄（#19 の返事。src/routes_edit.js）
      "</div>";
  }

  function draw() { if (st.el) st.el.innerHTML = html(); }

  function setFrom(id) { if (data().nodes[id]) { st.from = id; st.selected = null; } draw(); }
  function setTo(chain, token) {
    const d = data();
    if (d.chains[chain]) st.toChain = chain;
    const ok = token === "any" || Object.keys(d.nodes).some((id) => d.nodes[id].chain === st.toChain && d.nodes[id].token === token);
    st.toToken = ok && token ? token : "any";
    st.selected = null; draw();
  }
  function setAmount(x) { const n = Number(x); if (isFinite(n) && n > 0) st.amount = n; draw(); }
  function setNoNative(b) { st.noNative = !!b; draw(); }
  function setSort(key) { if (SORTS.some((s) => s[0] === key)) st.sort = key; draw(); }
  function select(id) { st.selected = st.selected === id ? null : id; draw(); }
  // 全体図で箱を選ぶ（"c:<チェーン>" か "b:<ブリッジ>"。同じものをもう一度選ぶと戻す）
  function selectOverview(key) { st.ov = st.ov === key ? null : key; draw(); }

  function onClick(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const sort = t.closest("[data-cn-sort]");
    if (sort) { setSort(sort.getAttribute("data-cn-sort")); return; }
    if (t.closest("[data-cn-more]")) { st.showAll = !st.showAll; draw(); return; }
    const cp = t.closest("[data-cn-copy]");
    if (cp) { copyRoute(cp.getAttribute("data-cn-copy")); return; }
    const ov = t.closest("[data-cn-ov]");
    if (ov) { selectOverview(ov.getAttribute("data-cn-ov")); return; }
    const node = t.closest("[data-cn-node]");
    if (node) { setFrom(node.getAttribute("data-cn-node")); return; }
    if (t.closest("a, select, input, label")) return;
    const card = t.closest("[data-cn-route]");
    if (card) select(card.getAttribute("data-cn-route"));
  }
  function onChange(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const k = t.getAttribute("data-cn");
    if (k === "from") setFrom(t.value);
    else if (k === "toChain") setTo(t.value, st.toToken);
    else if (k === "toToken") setTo(st.toChain, t.value);
    else if (k === "amount") setAmount(t.value);
    else if (k === "noNative") setNoNative(t.checked);
  }
  function onKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const ov = e.target && e.target.closest ? e.target.closest("[data-cn-ov]") : null;
    if (ov) { if (e.preventDefault) e.preventDefault(); selectOverview(ov.getAttribute("data-cn-ov")); return; }
    const node = e.target && e.target.closest ? e.target.closest("[data-cn-node]") : null;
    if (node) { if (e.preventDefault) e.preventDefault(); setFrom(node.getAttribute("data-cn-node")); }
  }

  function mount(el) {
    if (st.el && st.el !== el) unmount();
    if (st.el !== el) {
      st.el = el;
      if (el && el.addEventListener) { el.addEventListener("click", onClick); el.addEventListener("change", onChange); el.addEventListener("keydown", onKey); }
      if (CL.routesEdit) CL.routesEdit.attach(el, "chains", draw);
    }
    draw();
  }
  function unmount() {
    if (st.el && CL.routesEdit) CL.routesEdit.detach(st.el);
    if (st.el && st.el.removeEventListener) { st.el.removeEventListener("click", onClick); st.el.removeEventListener("change", onChange); st.el.removeEventListener("keydown", onKey); }
    st.el = null;
  }

  CL.chain = {
    mount, unmount, html, state: () => st, setFrom, setTo, setAmount, setNoNative, setSort, select, selectOverview, copyRoute, routeText,
    overview, findRoutes, evaluate, sortRoutes, liquidity, mapRoutes, mapLayout, nodeName, isNative, fmtMinutes, LIQ
  };
})(window);
