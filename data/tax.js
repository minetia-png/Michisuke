// app「税金ルート」（Issue #128）: 税金を減らす制度（控除・非課税）と、もらえるお金（給付金・手当・補助金・助成金）を、
// 使える人 → 窓口 → 制度 の道筋で並べ、地図に描く。作りは研究費ルート（src/grants.js。Issue #126）と同じ。
// データは src/tax_data.js（window.CRYPTO_LAB_TAX。手で足す。外から自動で取り込まない）。この画面は通信も保存もしない。
// できること:
//   - 一覧: 制度のカード（お得の額・手続きの期限と残りの日数・使える人・窓口・概要・手続き・タグ・注意点・公式のリンク）。
//   - いま使えるもの・これから始まるものを出す（既定。期限を過ぎたものは「期限を過ぎたものも出す」で出す）。
//   - 選別: 立場（使える人）・種類・地域（全国 ＋ 選んだ都道府県）・期限（30 日・90 日・180 日以内）・年齢（入れた歳では使えない制度を隠す）。
//   - タグ: 制度の中身（題・概要・条件・額・手続き・注意点）の文から、決まり（TAGS）で抜き出す。
//     札を押すと、そのタグを持つ制度だけにする（何個か押すと、全部を持つものだけ）。札の数字は、今の選別で出る件数。
//   - 並べ方: 期限の近い順（既定。期限のあるもの → これから始まるもの → いつでも → 期限が未確認 → 期限を過ぎたもの）・
//     金額の大きい順・種類ごと。
//   - ルートマップ: チャージルートの layoutMap（src/charge.js）で、立場 → 窓口 → 制度 の箱と線を並べる（一覧の上から MAP_MAX 件）。
//     立場の箱を押すとその立場で絞る。制度の箱か一覧のカードを押すと、その道筋が太くなる。
//   - コピー: 制度を 5〜6 行の文にしてクリップボードへ写す（写すのは charge.js の copyText）。
//   - 選んだ制度の文字の情報（#133。研究費ルートの #131 と同じ）: 制度を選ぶと、地図のすぐ下に、その制度の文字の情報を全部（fullText）出す。
//     文はなぞって選べて、「全部コピー」で丸ごと写せる（選んだカードにも同じボタン）。カードの文をなぞっている間は、選び直さない（描き直すと選んだ範囲が消える）。
// 期限の残りの日数は、この端末の日付と、データの日付（日本の日付）を比べるだけ。時刻と延長は見ない。
// 決まりは DOM に触らない関数（status・tagsOf・sortItems・filterItems・nowSummary・yenShort・itemText・fullText・mapRoutes）に分け、tests/test_tax.js で確かめる。
(function (window) {
  "use strict";
  const CL = (window.CL = window.CL || {});
  const KINDS = { who: "使える人", office: "窓口", item: "制度" };
  const KIND_CLASS = { who: "who", office: "funder", item: "grant" };   // 箱の色は研究費ルートの gr-k- を使う
  const CATS = {
    koujo: "税金を減らす（所得控除・税額控除）", hikazei: "貯める・増やす・贈る（非課税・掛金の控除・割引）", toushi: "投資・暗号資産の税の決まり",
    kyufu: "もらえるお金（給付金・手当）", hojo: "補助金（家・車・省エネ）", jigyo: "事業者の節税・助成金"
  };
  const SORTS = { deadline: "期限の近い順", amount: "金額の大きい順", cat: "種類ごと" };
  const WITHIN = { all: "すべて", 30: "30 日以内", 90: "90 日以内", 180: "180 日以内" };
  const WD = ["日", "月", "火", "水", "木", "金", "土"];
  const DAY = 86400000, SOON = 14, MAP_MAX = 12, MAN = 10000;
  const BOX_W = 150, BOX_H = 40, GAP_X = 56, GAP_Y = 14, PAD = 12, LABEL_H = 16;

  // タグの決まり。re は制度の中身の文（tagText）に当てる。fn は制度そのものを見る。並びが札の並び
  const TAG_GROUPS = { topic: "中身", proc: "手続き", amount: "金額（上限）" };
  const TAGS = [
    { id: "kosodate", label: "子育て・教育", group: "topic", re: /子ども|こども|児童|出産|育児|教育資金|授業料|高校|大学|学生|扶養/ },
    { id: "iryo", label: "医療・介護", group: "topic", re: /医療|介護|傷病|療養|病気|けが/ },
    { id: "ie", label: "住まい", group: "topic", re: /住宅|リフォーム|窓|給湯|家賃|住居|耐震/ },
    { id: "kuruma", label: "車", group: "topic", re: /自動車|電気自動車|\bEV\b|\bCEV\b/ },
    { id: "rougo", label: "老後・年金", group: "topic", re: /年金|老後|退職|iDeCo|共済金/ },
    { id: "toushi", label: "投資", group: "topic", re: /NISA|株式|配当|投資信託|投資枠|証券/ },
    { id: "angou", label: "暗号資産", group: "topic", re: /暗号資産|仮想通貨/ },
    { id: "hoken", label: "保険", group: "topic", re: /保険料控除|生命保険|地震保険/ },
    { id: "kifu", label: "寄付", group: "topic", re: /寄附|寄付|ふるさと納税/ },
    { id: "shigoto", label: "学び直し・仕事", group: "topic", re: /教育訓練|リスキリング|職業訓練|失業|再就職|求職|離職/ },
    { id: "zoyo", label: "贈与・相続", group: "topic", re: /贈与|相続/ },
    { id: "yatoi", label: "人を雇う", group: "topic", re: /賃上げ|賃金|正社員|従業員|雇用|労働者を/ },
    { id: "shohi", label: "消費税・インボイス", group: "topic", re: /消費税|インボイス/ },
    { id: "setsubi", label: "設備・経費", group: "topic", re: /減価償却|設備|償却|経費|損金|交際費/ },
    { id: "kakutei", label: "確定申告で", group: "proc", re: /確定申告|還付申告|申告書に/ },
    { id: "nencho", label: "年末調整で", group: "proc", re: /年末調整/ },
    { id: "todoke", label: "先に届出・申込が要る", group: "proc", re: /届出|承認申請|申し込|申込|口座を開/ },
    { id: "kaisei", label: "改正・変更あり", group: "proc", re: /改正|引き上げ|引き下げ|見直|延長|廃止|新しく始ま|終了|創設|拡充/ },
    { id: "yosan", label: "予算が尽きると終わる", group: "proc", re: /予算/ },
    { id: "anytime", label: "いつでも", group: "proc", fn: (g) => !!g.anytime },
    { id: "amt_s", label: "10 万円まで", group: "amount", fn: (g) => typeof g.max === "number" && g.max <= 10 * MAN },
    { id: "amt_m", label: "100 万円まで", group: "amount", fn: (g) => typeof g.max === "number" && g.max > 10 * MAN && g.max <= 100 * MAN },
    { id: "amt_l", label: "1,000 万円まで", group: "amount", fn: (g) => typeof g.max === "number" && g.max > 100 * MAN && g.max <= 1000 * MAN },
    { id: "amt_xl", label: "1,000 万円超", group: "amount", fn: (g) => typeof g.max === "number" && g.max > 1000 * MAN }
  ];
  const TAG_BY = {};
  for (const t of TAGS) TAG_BY[t.id] = t;

  const st = { el: null, who: "all", cat: "all", area: "all", within: "all", age: "", tags: [], sort: "deadline", showClosed: false, selected: null, byCard: false, now: null, copied: null };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function data() { return window.CRYPTO_LAB_TAX || { nodes: {}, items: [] }; }
  function nodeName(id, short) { const n = data().nodes[id]; return n ? (short && n.short) || n.name : id; }
  function nowDate() { return st.now ? new Date(st.now) : new Date(); }
  // 窓口の名前。地図の箱はまとめた名前で、制度が org（具体の名前）を持てばそちらを出す
  function officeName(g) { return g.org || nodeName(g.office); }

  // "YYYY-MM-DD" → その日の 0 時（この端末の時刻）。形が違えば null
  function parseDay(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
  }
  function md(d) { return (d.getMonth() + 1) + "/" + d.getDate(); }
  function ymd(d) { return d.getFullYear() + "/" + md(d); }
  function dayText(s) { const d = parseDay(s); return d ? ymd(d) + "（" + WD[d.getDay()] + "）" : ""; }

  // 制度の今の状態 { state, label, days?, opensIn? }
  //   closed（期限を過ぎた）・upcoming（受付・施行の前）・soon（期限まで SOON 日以内）・open（期限まで日がある）・
  //   anytime（いつでも）・unknown（期限が未確認）
  //   始まる日が未定の改正（pending: true）も upcoming（opensIn は付かない）
  //   days は期限までの日数（今日が期限なら 0、過ぎていれば負。期限の無いものには付かない）。opensIn は始まるまでの日数（upcoming だけ）
  function status(g, now) {
    now = now || nowDate();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dl = parseDay(g.deadline), op = parseDay(g.opens);
    const opensIn = op && today < op ? Math.round((op - today) / DAY) : 0;
    if (dl) {
      const days = Math.round((dl - today) / DAY);
      if (days < 0) return { state: "closed", label: "期限を過ぎた（" + md(dl) + "）", days };
      if (opensIn) return { state: "upcoming", label: "受付前（" + md(op) + " から・期限 " + md(dl) + "）", days, opensIn };
      return { state: days <= SOON ? "soon" : "open", label: days === 0 ? "今日が期限" : "期限まで あと " + days + " 日", days };
    }
    if (opensIn) return { state: "upcoming", label: "これから（" + ymd(op) + " から）", opensIn };
    if (g.pending) return { state: "upcoming", label: "これから（始まる日は未定）" };   // 決まった改正で、始まる日がまだ決まっていないもの
    if (g.anytime) return { state: "anytime", label: "いつでも" };
    return { state: "unknown", label: "期限は未確認" };
  }
  // いま使える（期限まで日がある・いつでも）か。受付前・期限が未確認のものは入れない
  function canUse(s) { return s.state === "open" || s.state === "soon" || s.state === "anytime"; }

  // タグを抜き出す元の文（制度の中身。窓口の名前と公式のリンクは入れない）
  function tagText(g) {
    return [g.title, g.summary, g.cond, g.amount, g.how].concat(g.cautions || []).filter(Boolean).join(" ");
  }
  // 制度のタグの id の並び（TAGS の順）
  function tagsOf(g) {
    const t = tagText(g);
    return TAGS.filter((x) => (x.fn ? x.fn(g, t) : x.re.test(t))).map((x) => x.id);
  }
  function tagLabel(id) { return TAG_BY[id] ? TAG_BY[id].label : id; }

  // 金額を短く書く（1 億 2,000 万円・500 万円・8,000 円）。数でなければ ""
  function yenShort(n) {
    if (typeof n !== "number" || !isFinite(n) || n < 0) return "";
    const oku = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4;
    if (!oku && !man) return rest.toLocaleString("ja-JP") + " 円";
    return [oku ? oku.toLocaleString("ja-JP") + " 億" : "", man ? man.toLocaleString("ja-JP") + " 万" : ""].filter(Boolean).join(" ") + "円";
  }
  // カードの頭に出す金額。上限の額（max）が分かれば「控除 〜 40 万円」（頭は額の種類 maxKind）、無ければ短い書き方（amountShort）か「額は下に」
  function amountLabel(g) {
    return typeof g.max === "number" ? (g.maxKind ? g.maxKind + " " : "") + "〜 " + yenShort(g.max) : g.amountShort || "額は下に";
  }

  // 並べる。deadline: 期限のあるもの（近い順）→ これから始まるもの（始まる日の近い順）→ いつでも → 期限が未確認 → 期限を過ぎたもの（新しい順）。
  //         amount: 上限の額の大きい順（分からないものは後ろ）。cat: 種類（CATS の順）ごと。同じなら deadline の順
  function sortItems(list, sort, now) {
    now = now || nowDate();
    const key = (g) => {
      const s = status(g, now);
      if (s.state === "closed") return { grp: 4, d: -s.days };
      if (s.state === "unknown") return { grp: 3, d: 0 };
      if (s.state === "anytime") return { grp: 2, d: 0 };
      if (typeof s.days !== "number") return { grp: 1, d: s.opensIn || 99999 };   // 始まる日が未定のものは、これからの中でいちばん後ろ
      return { grp: 0, d: s.days };
    };
    const byDeadline = (a, b) => {
      const ka = key(a), kb = key(b);
      return ka.grp - kb.grp || ka.d - kb.d || (a.title < b.title ? -1 : a.title > b.title ? 1 : 0);
    };
    const out = list.slice();
    if (sort === "amount") {
      const v = (g) => (typeof g.max === "number" ? g.max : -1);
      out.sort((a, b) => v(b) - v(a) || byDeadline(a, b));
    } else if (sort === "cat") {
      const order = Object.keys(CATS);
      const c = (g) => { const i = order.indexOf(g.cat); return i < 0 ? order.length : i; };
      out.sort((a, b) => c(a) - c(b) || byDeadline(a, b));
    } else out.sort(byDeadline);
    return out;
  }

  // 絞る。f = {
  //   who: "all" | 立場の id, cat: "all" | CATS の id,
  //   area: "all" | "national"（全国で使えるものだけ）| 都道府県の名前（全国のもの ＋ その都道府県のもの）,
  //   within: "all" | 30 | 90 | 180（期限がその日数以内のものだけ。いつでも・未確認・期限の無いこれからのものは外す）,
  //   age: 歳（数。その歳では使えない制度〔ageMin より下・ageMax より上〕を外す。年齢の条件の無い制度は残す）,
  //   tags: [タグの id]（全部を持つものだけ）, showClosed: 期限を過ぎたものも出す }
  function filterItems(list, f, now) {
    f = f || {};
    now = now || nowDate();
    const within = +f.within || 0, age = f.age === "" || f.age == null ? NaN : +f.age;
    const tags = f.tags || [];
    return list.filter((g) => {
      if (f.who && f.who !== "all" && g.who.indexOf(f.who) < 0) return false;
      if (f.cat && f.cat !== "all" && g.cat !== f.cat) return false;
      if (f.area && f.area !== "all" && g.area && g.area !== f.area) return false;
      const s = status(g, now);
      if (!f.showClosed && s.state === "closed") return false;
      if (within && !((s.state === "open" || s.state === "soon" || s.state === "upcoming") && typeof s.days === "number" && s.days <= within)) return false;
      if (!isNaN(age) && typeof g.ageMax === "number" && age > g.ageMax) return false;
      if (!isNaN(age) && typeof g.ageMin === "number" && age < g.ageMin) return false;
      if (tags.length) { const have = tagsOf(g); for (const t of tags) if (have.indexOf(t) < 0) return false; }
      return true;
    });
  }

  // 立場の選ぶ欄に出すもの（どれかの制度に出てくる立場。データの nodes の順）
  function whoChoices(d) {
    d = d || data();
    const seen = {};
    for (const g of d.items) for (const id of g.who) seen[id] = true;
    return Object.keys(d.nodes).filter((id) => d.nodes[id].kind === "who" && seen[id]);
  }
  // 地域の選ぶ欄に出す都道府県（どれかの制度の area。出てくる順）
  function areaChoices(d) {
    d = d || data();
    const out = [];
    for (const g of d.items) if (g.area && out.indexOf(g.area) < 0) out.push(g.area);
    return out;
  }
  // タグごとの件数 { <id>: 件数 }（list の中で、そのタグを持つ制度の数）
  function tagCounts(list) {
    const n = {};
    for (const g of list) for (const t of tagsOf(g)) n[t] = (n[t] || 0) + 1;
    return n;
  }
  // いま使える制度の数 { total, dated（期限あり）, anytime（いつでも）, soon（14 日以内。dated の内数）, upcoming（これから始まる。total の外） }
  function nowSummary(list, now) {
    const out = { total: 0, dated: 0, anytime: 0, soon: 0, upcoming: 0 };
    for (const g of list) {
      const s = status(g, now);
      if (s.state === "upcoming") out.upcoming++;
      if (!canUse(s)) continue;
      out.total++;
      if (s.state === "anytime") out.anytime++; else out.dated++;
      if (s.state === "soon") out.soon++;
    }
    return out;
  }

  // 期限の文（カードとコピーに出す）
  function deadlineText(g) {
    const t = dayText(g.deadline);
    if (t) return t + (g.time ? " " + g.time : "") + (g.call ? "（" + g.call + "）" : "") + (g.deadlineNote ? "。" + g.deadlineNote : "");
    if (g.anytime) return "いつでも（決まった期限なし）" + (g.deadlineNote ? "。" + g.deadlineNote : "");
    return "未確認" + (g.deadlineNote ? "（" + g.deadlineNote + "）" : "");
  }

  // チャットに貼る用の短い文。1 行目: 題と額。2 行目: 期限と今の状態。3 行目: 使える人と窓口。4 行目: 概要。5 行目: 手続き。6 行目: 公式のページ
  function itemText(g, now) {
    now = now || nowDate();
    const s = status(g, now);
    const lines = ["【税金ルート】" + g.title + "｜" + (g.amount || amountLabel(g))];
    lines.push("期限: " + deadlineText(g) + (s.state === "anytime" || s.state === "unknown" ? "" : "｜" + s.label));
    lines.push("使える人: " + g.who.map((id) => nodeName(id)).join("・") + "｜窓口: " + officeName(g));
    if (g.summary) lines.push(g.summary);
    if (g.how) lines.push("手続き: " + g.how);
    const src = (g.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
    lines.push(src.length ? "公式: " + src[0].url : "※出典未確認。手続きの前に公式で確認");
    return lines.join("\n");
  }

  // 制度の文字の情報を全部（#133）。カードに出している欄を、上から 1 行ずつ。選んだ制度の欄に出し、「全部コピー」で写す
  function fullText(g, now) {
    now = now || nowDate();
    const s = status(g, now);
    const lines = ["【税金ルート】" + g.title];
    const add = (k, v) => { if (v) lines.push(k + ": " + v); };
    add("お得の額", g.amount || amountLabel(g));
    add("期限", deadlineText(g) + (s.state === "anytime" || s.state === "unknown" ? "" : "｜" + s.label));
    add("始まる日", dayText(g.opens));
    add("毎年の時期", g.usual);
    add("条件", g.cond);
    add("手続き", g.how);
    add("地域", g.area ? g.area + "だけ" : "");
    add("使える人", g.who.map((id) => nodeName(id)).join("・"));
    add("窓口", officeName(g) + (CATS[g.cat] ? "（" + CATS[g.cat] + "）" : ""));
    add("概要", g.summary);
    add("タグ", tagsOf(g).map(tagLabel).join("・"));
    if (g.cautions && g.cautions.length) { lines.push("注意点・改正:"); for (const c of g.cautions) lines.push("・" + c); }
    const src = (g.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
    if (src.length) {
      lines.push("公式のリンク:");
      for (const x of src) lines.push("・" + (x.title ? x.title + " " : "") + x.url + (x.retrieved ? "（" + x.retrieved + (x.checked === "search" ? " に検索の要約で確認" : " に確認") + "）" : ""));
    } else lines.push("※出典未確認。手続きの前に公式で確認");
    return lines.join("\n");
  }

  // 地図に渡す道筋: 立場（選んでいればその立場だけ）→ 窓口 → 制度（箱の id は「@<id>」）
  function mapRoutes(list, who) {
    return list.map((g) => ({
      id: g.id,
      steps: [{ nodes: who && who !== "all" ? [who] : g.who.slice() }, { nodes: [g.office] }, { nodes: ["@" + g.id] }]
    }));
  }
  function clip(s, n) { const ch = Array.from(String(s)); return ch.length <= n ? String(s) : ch.slice(0, n - 1).join("") + "…"; }

  function mapSvg(list) {
    if (!CL.charge || !CL.charge.layoutMap) return '<p class="meta">地図の部品（src/charge.js）を読めていません。</p>';
    const d = data();
    const byId = {};
    for (const g of list) byId[g.id] = g;
    const L = CL.charge.layoutMap(mapRoutes(list, st.who));
    if (!L.nodes.length) return '<p class="meta">描く制度がありません。</p>';
    const rowH = BOX_H + LABEL_H + GAP_Y;
    const W = PAD * 2 + L.cols * BOX_W + (L.cols - 1) * GAP_X;
    const H = PAD * 2 + L.rows * rowH - GAP_Y;
    const pos = {};
    for (const n of L.nodes) pos[n.id] = { x: PAD + n.col * (BOX_W + GAP_X), y: PAD + n.row * rowH };
    const sel = st.selected && byId[st.selected] ? byId[st.selected] : null;
    const onNode = {};
    if (sel) { (st.who !== "all" ? [st.who] : sel.who).forEach((id) => { onNode[id] = true; }); onNode[sel.office] = true; onNode["@" + sel.id] = true; }
    const name = (key) => (key.charAt(0) === "@" ? (byId[key.slice(1)] || {}).title || key : nodeName(key));
    const curve = (xa, ya, xb, yb) => { const m = (xa + xb) / 2; return " C" + m + " " + ya + " " + m + " " + yb + " " + xb + " " + yb; };
    const paths = L.edges.map((e) => {
      const a = pos[e.from], b = pos[e.to];
      const x1 = a.x + BOX_W, y1 = a.y + BOX_H / 2, x2 = b.x, y2 = b.y + BOX_H / 2;
      const on = sel && e.routes.indexOf(sel.id) >= 0;
      let dd = "M" + x1 + " " + y1, px = x1, py = y1;
      for (const v of e.via || []) {
        const vx = PAD + v.col * (BOX_W + GAP_X), vy = PAD + v.row * rowH + BOX_H / 2;
        dd += curve(px, py, vx, vy) + " L" + (vx + BOX_W) + " " + vy;
        px = vx + BOX_W; py = vy;
      }
      dd += curve(px, py, x2, y2);
      return '<path class="cr-edge' + (on ? " on" : sel ? " dim" : "") + '" d="' + dd + '" marker-end="url(#txArrow)"><title>' + esc(name(e.from) + " → " + name(e.to)) + "</title></path>";
    }).join("");
    const boxes = L.nodes.map((n) => {
      const p = pos[n.id], isItem = n.id.charAt(0) === "@";
      const g = isItem ? byId[n.id.slice(1)] : null;
      const kind = isItem ? "item" : (d.nodes[n.id] || {}).kind || "office";
      const cls = "cr-node gr-k-" + (KIND_CLASS[kind] || "funder") + (sel ? (onNode[n.id] ? " on" : " dim") : "") + (kind === "who" && st.who === n.id ? " start" : "");
      const tip = isItem ? g.title + "（" + amountLabel(g) + "・" + status(g, nowDate()).label + "）。押すと道筋を強める"
        : nodeName(n.id) + "（" + (KINDS[kind] || "") + "）" + (kind === "who" ? "。押すとこの立場で絞る" : "");
      const attr = isItem ? ' data-tx-pick="' + esc(g.id) + '"' : kind === "who" ? ' data-tx-who="' + esc(n.id) + '"' : "";
      return '<g class="' + cls + '"' + attr + (attr ? ' tabindex="0" role="button"' : "") + "><title>" + esc(tip) + "</title>" +
        '<rect x="' + p.x + '" y="' + p.y + '" width="' + BOX_W + '" height="' + BOX_H + '" rx="8"/>' +
        '<text x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H / 2 + 4) + '" text-anchor="middle">' + esc(clip(isItem ? g.short || g.title : nodeName(n.id, true), 11)) + "</text>" +
        (isItem && sel === g ? '<text class="cr-rate" x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H + 13) + '" text-anchor="middle">' + esc(clip(amountLabel(g), 14)) + "</text>" : "") +
        "</g>";
    }).join("");
    return '<svg class="cr-map" data-tx-part="map" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="税金ルートの地図">' +
      '<defs><marker id="txArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>' +
      paths + boxes + "</svg>";
  }

  // 「全部コピー」のボタン（選んだ制度の欄と、選んだカードに出す。#133）
  function copyAllButton(g) {
    const done = st.copied && st.copied.id === g.id && st.copied.full;
    return '<button type="button" class="cr-copy gr-copyall" data-tx-copyall="' + esc(g.id) + '" title="この制度の文字の情報（お得の額・期限・条件・手続き・概要・注意点・公式のリンク）を全部コピーする">' +
      (done ? (st.copied.ok ? "✓ 全部コピーした" : "コピーできなかった") : "📋 全部コピー") + "</button>";
  }
  // 選んだ制度の欄（地図のすぐ下。#133）。文字の情報を全部、なぞって選べる文で出す
  function focusHtml(g, now) {
    return '<div class="gr-focus" data-tx-part="focus"><div class="gr-focus-head"><h4 class="gr-focus-title">選んだ制度: ' + esc(g.title) + "</h4>" +
      copyAllButton(g) + '<button type="button" class="cr-copy" data-tx-pick="' + esc(g.id) + '" title="選ぶのをやめる">× 閉じる</button></div>' +
      '<pre class="gr-focus-text" tabindex="0" aria-label="選んだ制度の文字の情報">' + esc(fullText(g, now)) + "</pre>" +
      '<p class="meta">文をなぞって選べば、要る所だけコピーできます。「全部コピー」は、上の文をそのままクリップボードへコピーします。</p></div>';
  }

  function cardHtml(g, i, now) {
    const s = status(g, now);
    const src = (g.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
    const copyDone = st.copied && st.copied.id === g.id && !st.copied.full;
    const fact = (k, v) => (v ? "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>" : "");
    const tags = tagsOf(g);
    return '<li class="cr-card' + (st.selected === g.id ? " sel" : "") + (s.state === "closed" ? " ended" : "") + '" data-tx-item="' + esc(g.id) + '">' +
      '<div class="cr-head"><span class="cr-rank">' + (i + 1) + '</span><span class="cr-big' + (typeof g.max === "number" ? "" : " none") + '">' + esc(amountLabel(g)) + "</span>" +
      '<h4 class="cr-title">' + esc(g.title) + "</h4>" +
      '<span class="cr-st gr-st-' + s.state + '">' + esc(s.label) + "</span>" +
      '<button type="button" class="cr-copy" data-tx-copy="' + esc(g.id) + '" title="チャットに貼る用の短い文をコピーする">' +
        (copyDone ? (st.copied.ok ? "✓ コピーした" : "コピーできなかった") : "📋 コピー") + "</button>" + (st.selected === g.id ? copyAllButton(g) : "") + "</div>" +
      '<ol class="cr-chain"><li><span class="cr-step">' + g.who.map((id) => esc(nodeName(id))).join(" ／ ") + '</span><span class="cr-how">使える人</span></li>' +
        '<li><span class="cr-step">' + esc(officeName(g)) + '</span><span class="cr-how">窓口（' + esc(CATS[g.cat] || "") + "）</span></li>" +
        '<li class="cr-end"><span class="cr-step">' + esc(g.short || g.title) + '</span><span class="cr-srate">' + esc(amountLabel(g)) + "</span></li></ol>" +
      (g.summary ? '<p class="gr-sum">' + esc(g.summary) + "</p>" : "") +
      (tags.length ? '<p class="gr-ctags">' + tags.map((t) => '<button type="button" class="cr-tag gr-ctag' + (st.tags.indexOf(t) >= 0 ? " on" : "") + '" data-tx-tag="' + esc(t) + '" title="押すとこのタグで絞る・外す">' + esc(tagLabel(t)) + "</button>").join("") + "</p>" : "") +
      '<dl class="cr-facts">' + fact("お得の額", g.amount) + fact("期限", deadlineText(g)) + fact("始まる日", dayText(g.opens)) + fact("毎年の時期", g.usual) +
        fact("条件", g.cond) + fact("手続き", g.how) + fact("地域", g.area ? g.area + "だけ" : "") + "</dl>" +
      (g.cautions && g.cautions.length ? '<details class="cr-caution"><summary>注意点・改正（' + g.cautions.length + "）</summary><ul>" + g.cautions.map((c) => "<li>" + esc(c) + "</li>").join("") + "</ul></details>" : "") +
      '<div class="cr-src"><span class="cr-src-h">公式のリンク</span>' + (src.length
        ? src.map((x) => '<a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(x.title || x.url) + "</a>" + (x.retrieved ? "（" + esc(x.retrieved) + (x.checked === "search" ? " に検索の要約で確認。ページは開いていない）" : " にページを開いて確認）") : "")).join("・")
        : '<span class="cr-src-miss">未登録（出典未確認）</span>') + "</div></li>";
  }

  function filters(over) {
    return Object.assign({ who: st.who, cat: st.cat, area: st.area, within: st.within, age: st.age, tags: st.tags, showClosed: st.showClosed }, over || {});
  }
  function visible(now) { return sortItems(filterItems(data().items, filters(), now), st.sort, now); }

  // タグの札の欄。数字は、タグのほかの選別を当てたあとで、そのタグを持つ制度の数。0 件の札は、選んでいるものだけ出す
  function tagsHtml(now) {
    const counts = tagCounts(filterItems(data().items, filters({ tags: [] }), now));
    const rows = Object.keys(TAG_GROUPS).map((grp) => {
      const chips = TAGS.filter((t) => t.group === grp && (counts[t.id] || st.tags.indexOf(t.id) >= 0)).map((t) => {
        const on = st.tags.indexOf(t.id) >= 0;
        return '<button type="button" class="gr-tag' + (on ? " on" : "") + '" data-tx-tag="' + t.id + '" aria-pressed="' + on + '">' + esc(t.label) + ' <span class="gr-n">' + (counts[t.id] || 0) + "</span></button>";
      }).join("");
      return chips ? '<div class="tr-frow"><span class="tr-fh">' + esc(TAG_GROUPS[grp]) + '</span><span class="tr-chips">' + chips + "</span></div>" : "";
    }).join("");
    return '<div class="tr-filter gr-tags" data-tx-part="tags"><h3 class="cr-h">タグ' +
      (st.tags.length ? ' <button type="button" class="gr-clear" data-tx-tagclear="1">選んだタグを外す（' + st.tags.length + "）</button>" : "") + "</h3>" +
      '<p class="meta">制度の中身（題・概要・条件・額・手続き・注意点）の文から、言葉の決まりで抜き出したタグです。押すと、そのタグを持つ制度だけにします（何個か押すと、全部を持つものだけ）。数字は、上の選別で出る制度のうち、そのタグを持つ件数。言葉で拾っているので、付きすぎ・付き漏れがあります。</p>' +
      (rows || '<p class="meta">この選別で出る制度がありません。</p>') + "</div>";
  }

  function html() {
    const d = data(), now = nowDate();
    const list = visible(now);
    if (st.selected && !list.some((g) => g.id === st.selected)) st.selected = null;
    const hidden = st.showClosed ? 0 : filterItems(d.items, filters({ showClosed: true }), now).length - list.length;
    const closed = list.filter((g) => status(g, now).state === "closed").length;
    const ns = nowSummary(d.items, now);
    const shown = list.slice(0, MAP_MAX);
    const picked = st.selected ? list.find((g) => g.id === st.selected) : null;
    const areas = areaChoices(d);
    const opt = (v, label, cur) => '<option value="' + esc(v) + '"' + (String(cur) === String(v) ? " selected" : "") + ">" + esc(label) + "</option>";
    return '<div class="cr gr tx">' +
      '<p class="cr-intro">税金を減らす制度（控除・非課税）と、もらえるお金（給付金・手当・補助金・助成金）を、「使える人 → 窓口 → 制度」の道筋で並べます。お得の額・手続きの期限・条件・手続きの仕方・公式のリンクを、制度ごとのカードに出します。立場・種類・期限・年齢とタグで、要る制度だけに絞り、期限・金額・種類で並べ替えられます。</p>' +
      '<p class="gr-now" data-tx-part="now"><strong>いま使える制度: ' + ns.total + " 件</strong>（期限のあるもの " + ns.dated + " 件" +
        (ns.soon ? "・うち 14 日以内 " + ns.soon + " 件" : "") + "、いつでも " + ns.anytime + " 件" + (ns.upcoming ? "。ほかに、これから始まるもの " + ns.upcoming + " 件" : "") + "。全 " + d.items.length + " 件の中で）</p>" +
      '<p class="caution"><strong>申告・申請の前に、必ず公式のページか、税務署・市区町村・勤務先などの窓口で確かめてください。</strong>値は' + esc(d.origin || "調べた時点の公式のページ") + "です（" + esc(d.asof || "") + " 時点）。" +
      "額・条件・期限は税制改正や年度で変わり、使えるかどうかは収入・家族・住んでいる所で違います。この画面は税務の助言ではありません。" +
      "「控除」の額は所得から引く額で、減る税金はその一部（所得税の税率 5〜45% ＋ 住民税 10% ほど）です。「税額控除」は税額からそのまま引く額です。" +
      "「あと N 日」は、この端末の日付と日本の日付の期限を比べただけで、時刻は見ていません。この一覧は代表的な制度を選んだもので、全部ではありません。</p>" +
      '<div class="cr-controls">' +
        '<label>立場 <select data-tx="who">' + opt("all", "すべて", st.who) + whoChoices(d).map((id) => opt(id, nodeName(id), st.who)).join("") + "</select></label>" +
        '<label>種類 <select data-tx="cat">' + opt("all", "すべて", st.cat) + Object.keys(CATS).filter((c) => d.items.some((g) => g.cat === c)).map((c) => opt(c, CATS[c], st.cat)).join("") + "</select></label>" +
        (areas.length ? '<label>地域 <select data-tx="area" title="都道府県を選ぶと、全国で使える制度 ＋ その都道府県の制度だけを出す">' + opt("all", "すべて", st.area) + opt("national", "全国で使えるものだけ", st.area) +
          areas.map((a) => opt(a, a + "（全国 ＋ " + a + "）", st.area)).join("") + "</select></label>" : "") +
        '<label>期限 <select data-tx="within">' + Object.keys(WITHIN).sort((a, b) => (a === "all" ? -1 : b === "all" ? 1 : a - b)).map((k) => opt(k, WITHIN[k], st.within)).join("") + "</select></label>" +
        '<label title="入れた歳では使えない制度（年齢の条件のある制度）を隠す。基準の日は制度ごとに違うので目安">年齢 <input type="number" class="gr-age" data-tx="age" min="0" max="120" inputmode="numeric" placeholder="歳" value="' + esc(st.age) + '"></label>' +
      "</div>" +
      '<div class="cr-controls">' +
        '<span class="cr-sorts" role="group" aria-label="並べ方">' + Object.keys(SORTS).map((k) =>
          '<button type="button" data-tx-sort="' + k + '" class="' + (st.sort === k ? "on" : "") + '" aria-pressed="' + (st.sort === k) + '">' + esc(SORTS[k]) + "</button>").join("") + "</span>" +
        '<label><input type="checkbox" data-tx="showClosed"' + (st.showClosed ? " checked" : "") + "> 期限を過ぎたものも出す</label>" +
      "</div>" +
      (st.sort === "amount" ? '<p class="meta">金額の大きい順は、上限の額の数字だけで並べています。控除（所得から引く額）・税額控除・非課税の枠・給付・補助は意味が違うので、頭の言葉を見て比べてください。</p>' : "") +
      tagsHtml(now) +
      '<h3 class="cr-h">ルートマップ' + (st.who !== "all" ? "（" + esc(nodeName(st.who)) + "）" : "") + "</h3>" +
      '<div class="cr-map-wrap">' + mapSvg(shown) + "</div>" +
      '<p class="meta">左から、使える人 → 窓口 → 制度。' + (list.length > shown.length ? "地図に描くのは、下の一覧の上から " + shown.length + " 件です（絞る・並べ替えると入れ替わります）。" : "") +
        "立場の箱を押すとその立場で絞り、制度の箱を押すと、その道筋が太くなり、すぐ下にその制度の文字の情報が出ます（なぞって選ぶ・全部コピー）。下のカードを押すと、そのカードを選んで道筋を太くします（画面は動きません。カードの文をそのまま選んでコピーでき、カードにも「全部コピー」が出ます）。選んだカードの中は、押しても外れません。外すときは、カードの見出しの行を押します。箱の色: " +
        Object.keys(KINDS).map((k) => '<span class="cr-key gr-k-' + KIND_CLASS[k] + '">' + esc(KINDS[k]) + "</span>").join(" ") + "</p>" +
      // 選んだ制度の欄は、地図の箱から選んだときだけ出す。カードから選んだときは出さない（カードがずれて画面が動くため。#162）
      (picked && !st.byCard ? focusHtml(picked, now) : "") +
      '<h3 class="cr-h">制度（' + list.length + " 件" + (closed ? "・うち期限を過ぎたもの " + closed + " 件" : "") + (hidden > 0 ? "。期限を過ぎた " + hidden + " 件は隠している" : "") + "）</h3>" +
      (list.length ? '<ol class="cr-list">' + list.map((g, i) => cardHtml(g, i, now)).join("") + "</ol>"
        : '<p class="meta">この条件に合う制度はありません。' + (hidden > 0 ? "期限を過ぎたものなら " + hidden + " 件あります（「期限を過ぎたものも出す」）。" : "") + "立場・種類・期限を「すべて」にするか、年齢・タグを外してください。</p>") +
      "</div>";
  }

  function draw() { if (st.el) st.el.innerHTML = html(); }
  function setWho(id) { const n = data().nodes[id]; st.who = n && n.kind === "who" ? id : "all"; draw(); }
  function setCat(id) { st.cat = CATS[id] ? id : "all"; draw(); }
  function setArea(a) { st.area = a === "national" || areaChoices().indexOf(a) >= 0 ? a : "all"; draw(); }
  function setWithin(k) { st.within = WITHIN[k] && k !== "all" ? String(k) : "all"; draw(); }
  // 年齢（0〜120 の整数。ほかは空＝年齢で絞らない）
  function setAge(v) { const n = Math.floor(+v); st.age = v !== "" && v != null && n >= 0 && n <= 120 ? String(n) : ""; draw(); }
  function setSort(k) { st.sort = SORTS[k] ? k : "deadline"; draw(); }
  function setShowClosed(v) { st.showClosed = !!v; draw(); }
  function toggleTag(id) {
    if (!TAG_BY[id]) return;
    const i = st.tags.indexOf(id);
    if (i >= 0) st.tags.splice(i, 1); else st.tags.push(id);
    draw();
  }
  function clearTags() { st.tags = []; draw(); }
  function select(id) { st.selected = st.selected === id ? null : id; st.byCard = false; draw(); }
  // その制度の短い文をコピーする → Promise<文 | null>。写すのは charge.js の copyText
  // full が真なら、文字の情報を全部（fullText。#133）
  function copyItem(id, full) {
    const g = data().items.find((x) => x.id === id);
    if (!g) return Promise.resolve(null);
    const text = full ? fullText(g) : itemText(g);
    const copy = CL.charge && CL.charge.copyText ? CL.charge.copyText(text) : Promise.resolve(false);
    return copy.then((ok) => { st.copied = { id, ok, full: !!full }; draw(); return text; });
  }
  // この画面の中の文を、いまなぞって選んでいるか（#133）。選んでいる間はカードを押した扱いにしない
  // （押した扱いにすると画面を描き直して、選んだ範囲が消える。なぞり終わりもクリックとして届く）
  function selecting() {
    try {
      const sel = window.getSelection ? window.getSelection() : null;
      if (!sel || sel.isCollapsed || !String(sel).trim()) return false;
      return !st.el || !st.el.contains || !sel.anchorNode || st.el.contains(sel.anchorNode);
    } catch (e) { return false; }
  }
  // 「!」の今の状態に出す短い文
  function summary() {
    return "立場 " + st.who + " 種類 " + st.cat + " 並べ方 " + st.sort + (st.area !== "all" ? " 地域 " + st.area : "") + (st.within !== "all" ? " 期限 " + st.within + " 日以内" : "") +
      (st.age ? " 年齢 " + st.age : "") + (st.tags.length ? " タグ " + st.tags.join(",") : "") + (st.showClosed ? " 期限を過ぎたものも" : "") + (st.selected ? " " + st.selected : "");
  }

  function onClick(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const all = t.closest("[data-tx-copyall]");
    if (all) { copyItem(all.getAttribute("data-tx-copyall"), true); return; }
    const cp = t.closest("[data-tx-copy]");
    if (cp) { copyItem(cp.getAttribute("data-tx-copy")); return; }
    const so = t.closest("[data-tx-sort]");
    if (so) { setSort(so.getAttribute("data-tx-sort")); return; }
    if (t.closest("[data-tx-tagclear]")) { clearTags(); return; }
    const tag = t.closest("[data-tx-tag]");
    if (tag) { toggleTag(tag.getAttribute("data-tx-tag")); return; }
    const who = t.closest("[data-tx-who]");
    if (who) { const id = who.getAttribute("data-tx-who"); setWho(st.who === id ? "all" : id); return; }
    const pick = t.closest("[data-tx-pick]");
    if (pick) { select(pick.getAttribute("data-tx-pick")); return; }
    if (t.closest("summary, a, select, input, label")) return;
    const card = t.closest("[data-tx-item]");
    if (!card || selecting()) return;
    pickCard(e, t, card.getAttribute("data-tx-item"));
  }
  // カードを押した（#162）: 2 回目のクリック・選んだカードの中では選びを変えず、描き直してもカードを同じ高さに置く
  function pickCard(e, t, id) {
    const C = CL.charge || {};
    const act = C.cardAction ? C.cardAction(e, t, st.selected === id) : "pick";
    if (!act) return;
    const run = () => { st.selected = act === "pick" ? id : null; st.byCard = act === "pick"; draw(); };
    if (C.keepPlace) C.keepPlace(st.el, '[data-tx-item="' + String(id).replace(/["\\]/g, "\\$&") + '"]', run); else run();
  }
  function onChange(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const k = t.getAttribute("data-tx");
    if (k === "who") setWho(t.value);
    else if (k === "cat") setCat(t.value);
    else if (k === "area") setArea(t.value);
    else if (k === "within") setWithin(t.value);
    else if (k === "age") setAge(t.value);
    else if (k === "showClosed") setShowClosed(t.checked);
  }
  function onKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const g = e.target && e.target.closest ? e.target.closest("[data-tx-who], [data-tx-pick]") : null;
    if (!g) return;
    if (e.preventDefault) e.preventDefault();
    if (g.getAttribute("data-tx-who")) { const id = g.getAttribute("data-tx-who"); setWho(st.who === id ? "all" : id); }
    else select(g.getAttribute("data-tx-pick"));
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

  CL.tax = { mount, unmount, html, state: () => st, summary, setWho, setCat, setArea, setWithin, setAge, setSort, setShowClosed, toggleTag, clearTags, select, copyItem,
    itemText, fullText, deadlineText, amountLabel, status, canUse, tagText, tagsOf, tagLabel, tagCounts, nowSummary, sortItems, filterItems, whoChoices, areaChoices, mapRoutes,
    yenShort, parseDay, nodeName, KINDS, CATS, SORTS, WITHIN, TAGS, TAG_GROUPS, MAP_MAX, SOON };
})(window);
