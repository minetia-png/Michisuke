// app「公募ルート」（Issue #132）: 創作の公募（小説・動画・キャッチコピー・漫画・絵。まとめて「公募」）を、
// 応募できる人 → 主催 → 公募 の道筋で並べ、地図に描く。作りは研究費ルート（src/grants.js。Issue #126・#131）と同じ。
// データは src/kobo_data.js（window.CRYPTO_LAB_KOBO。手で足す。外から自動で取り込まない）。この画面は通信も保存もしない。
// できること:
//   - 一覧: 公募のカード（いちばん上の賞金・締切と残りの日数・応募できる人・主催・概要・タグ・賞・作品の形・条件・応募料・応募の仕方・注意点・公式のリンク）。
//   - いま応募できるものだけを出す（既定。締切済みは「締切済みも出す」で出す）。
//   - 選別: 立場（応募できる人）・ジャンル・地域（全国 ＋ 選んだ都道府県。データに地域のある公募があるときだけ）・
//     締切（30 日以内・90 日以内）・年齢（入れた歳では応募できない公募を隠す）。
//   - タグ: 公募の中身（題・概要・賞・作品の形・テーマ・条件・注意点）の文と、応募料・応募の仕方から、決まり（TAGS）で抜き出す。
//     札を押すと、そのタグを持つ公募だけにする（何個か押すと、全部を持つものだけ）。札の数字は、今の選別で出る件数。
//   - 並べ方: 締切の近い順（既定。受付中・これから → 常時 → 締切が未確認 → 締切済み）・賞金の大きい順・ジャンルごと。
//   - ルートマップ: チャージルートの layoutMap（src/charge.js）で、立場 → 主催 → 公募 の箱と線を並べる（一覧の上から MAP_MAX 件）。
//     立場の箱を押すとその立場で絞る。公募の箱か一覧のカードを押すと、その道筋が太くなり、地図のすぐ下に「選んだ公募」の欄が出る。
//   - コピー: 公募を 5 行ほどの文（itemText）か、文字の情報を全部（fullText）、クリップボードへ写す（写すのは charge.js の copyText）。
// 締切の残りの日数は、この端末の日付と、データの日付（日本の日付）を比べるだけ。時刻・消印・延長は見ない。
// 決まりは DOM に触らない関数（status・tagsOf・sortItems・filterItems・nowSummary・yenShort・itemText・fullText・mapRoutes）に分け、tests/test_kobo.js で確かめる。
(function (window) {
  "use strict";
  const CL = (window.CL = window.CL || {});
  const KINDS = { who: "応募できる人", host: "主催", item: "公募" };
  const KIND_CLASS = { who: "who", host: "funder", item: "grant" };   // 箱の色は研究費ルートの gr-k- を使う
  const CATS = { novel: "小説・文芸", video: "動画・映像", copy: "キャッチコピー・短い言葉", manga: "漫画", art: "絵・イラスト・デザイン" };
  const SORTS = { deadline: "締切の近い順", amount: "賞金の大きい順", cat: "ジャンルごと" };
  const WITHIN = { all: "すべて", 30: "30 日以内", 90: "90 日以内" };
  const WD = ["日", "月", "火", "水", "木", "金", "土"];
  const DAY = 86400000, SOON = 14, MAP_MAX = 12, MAN = 10000;
  const BOX_W = 150, BOX_H = 40, GAP_X = 56, GAP_Y = 14, PAD = 12, LABEL_H = 16;

  // タグの決まり。re は公募の中身の文（tagText）に当てる。fn は公募そのものを見る。並びが札の並び
  const TAG_GROUPS = { aim: "中身", cond: "条件", proc: "応募の仕方", amount: "賞金（いちばん上の賞）" };
  const TAGS = [
    // 賞と概要の文だけを見る（条件・注意点の「掲載をやめる」などを拾わない）
    { id: "debut", label: "本・連載・デビューにつながる", group: "aim", fn: (g) => /書籍化|連載|デビュー|出版|刊行|コミカライズ|漫画化|映像化|アニメ化|商品化/.test(prizeText(g)) },
    { id: "show", label: "掲載・展示・上映される", group: "aim", fn: (g) => /掲載|展示|上映|放映|放送|配信|採用|に載る/.test(prizeText(g)) },
    { id: "theme", label: "テーマ・課題あり", group: "aim", fn: (g) => !!g.theme },
    { id: "team", label: "グループでも出せる", group: "aim", fn: (g) => /(グループ|チーム|共同|合作|共作|団体)(?!は不可|での応募は不可|不可)/.test([g.cond, g.form].filter(Boolean).join("。")) },
    { id: "unpub", label: "未発表の作品だけ", group: "cond", fn: (g) => /未発表/.test(g.cond || "") },
    { id: "pubok", label: "発表済みも出せる", group: "cond", fn: (g) => /(発表済み|既発表|公開済み|公開中|投稿済み|同人誌|SNS|投稿サイト)[^。]{0,30}(も可|は可|でも可|応募できる|出せる|投稿できる|未発表の扱い)/.test(g.cond || "") },
    { id: "ai", label: "AI の扱いの決まりあり", group: "cond", re: /\bAI\b|ＡＩ|人工知能/ },
    { id: "age", label: "年齢の条件あり", group: "cond", fn: (g) => typeof g.ageMax === "number" || typeof g.ageMin === "number" },
    { id: "school", label: "学生・子ども向け", group: "cond", fn: (g) => (g.who || []).some((w) => w === "student" || w === "kids") },
    { id: "free", label: "応募無料", group: "proc", fn: (g) => /無料/.test(g.fee || "") && !/有料|[0-9０-９][0-9,，]* ?円/.test(g.fee || "") },
    { id: "paid", label: "応募料・出品料あり", group: "proc", fn: (g) => /有料|[0-9０-９][0-9,，]* ?円/.test(g.fee || "") },
    { id: "web", label: "Web で応募", group: "proc", fn: (g) => /Web|ウェブ|オンライン|インターネット|電子申請|フォーム|サイト|投稿|メール|アプリ|SNS|アップロード|Instagram|YouTube|TikTok/i.test(g.how || "") },
    { id: "post", label: "郵送・搬入", group: "proc", fn: (g) => /郵送|搬入|持参|持ち込み|はがき|ハガキ|宅配/.test(g.how || "") },
    // 「著作権は応募者に帰属」は、応募者に残るという意味なので先に消してから見る
    { id: "rights", label: "権利が主催に移る・帰属する", group: "proc", fn: (g, t) => /権[^。]{0,30}(に帰属|譲渡|が移|に移|に渡す|に設定)/.test(t.replace(/(応募者|作者|制作者|本人)(様)?に帰属/g, "")) },
    { id: "anytime", label: "常時受付", group: "proc", fn: (g) => !!g.anytime },
    { id: "amt_s", label: "10 万円まで", group: "amount", fn: (g) => typeof g.max === "number" && g.max <= 10 * MAN },
    { id: "amt_m", label: "100 万円まで", group: "amount", fn: (g) => typeof g.max === "number" && g.max > 10 * MAN && g.max <= 100 * MAN },
    { id: "amt_l", label: "100 万円超", group: "amount", fn: (g) => typeof g.max === "number" && g.max > 100 * MAN },
    { id: "amt_none", label: "賞金は無い・未確認", group: "amount", fn: (g) => typeof g.max !== "number" }
  ];
  const TAG_BY = {};
  for (const t of TAGS) TAG_BY[t.id] = t;

  const st = { el: null, who: "all", cat: "all", area: "all", within: "all", age: "", tags: [], sort: "deadline", showClosed: false, selected: null, byCard: false, now: null, copied: null };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function data() { return window.CRYPTO_LAB_KOBO || { nodes: {}, items: [] }; }
  function nodeName(id, short) { const n = data().nodes[id]; return n ? (short && n.short) || n.name : id; }
  function nowDate() { return st.now ? new Date(st.now) : new Date(); }
  // 主催の名前。地図の箱はまとめた名前（「出版社・雑誌」など）で、公募が org（具体の名前）を持てばそちらを出す
  function hostName(g) { return g.org || nodeName(g.host); }

  // "YYYY-MM-DD" → その日の 0 時（この端末の時刻）。形が違えば null
  function parseDay(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
  }
  function md(d) { return (d.getMonth() + 1) + "/" + d.getDate(); }
  function dayText(s) { const d = parseDay(s); return d ? d.getFullYear() + "/" + md(d) + "（" + WD[d.getDay()] + "）" : ""; }

  // 公募の今の状態 { state, label, days? }
  //   anytime（常時受付）・unknown（締切が未確認）・closed（締切済み）・upcoming（受付の開始前）・soon（締切まで SOON 日以内）・open（受付中）
  //   days は締切までの日数（今日が締切なら 0、過ぎていれば負）
  function status(g, now) {
    if (g.anytime) return { state: "anytime", label: "常時受付" };
    const dl = parseDay(g.deadline);
    if (!dl) return { state: "unknown", label: "締切は未確認" };
    now = now || nowDate();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((dl - today) / DAY);
    if (days < 0) return { state: "closed", label: "締切済み（" + md(dl) + "）", days };
    const op = parseDay(g.opens);
    if (op && today < op) return { state: "upcoming", label: "受付前（" + md(op) + " から・締切 " + md(dl) + "）", days };
    return { state: days <= SOON ? "soon" : "open", label: days === 0 ? "今日が締切" : "締切まで あと " + days + " 日", days };
  }
  // いま応募できる（受付中・受付前・常時）か。締切が未確認のものは入れない
  function canApply(s) { return s.state === "open" || s.state === "soon" || s.state === "upcoming" || s.state === "anytime"; }

  // タグを抜き出す元の文（公募の中身。主催の名前と公式のリンクは入れない。応募料と応募の仕方は fn で別に見る）
  // 欄どうしは「。」でつなぐ（決まりが、欄をまたいで言葉を拾わないように）
  function tagText(g) {
    return [g.title, g.summary, g.prize, g.form, g.theme, g.cond].concat(g.cautions || []).filter(Boolean).join("。");
  }
  // 賞と概要の文（「本・連載・デビューにつながる」「掲載・展示・上映される」を見る元）
  function prizeText(g) { return [g.prize, g.summary].filter(Boolean).join("。"); }
  // 公募のタグの id の並び（TAGS の順）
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
  // カードの頭に出す賞。いちばん上の賞の賞金（max）が分かれば「賞金 300 万円」、無ければ短い書き方（prizeShort）か「賞は下に」
  function prizeLabel(g) { return typeof g.max === "number" ? "賞金 " + yenShort(g.max) : g.prizeShort || "賞は下に"; }

  // 並べる。deadline: 受付中・これから（締切の近い順）→ 常時 → 締切が未確認 → 締切済み（締切の新しい順）。
  //         amount: いちばん上の賞の賞金の大きい順（分からないものは後ろ）。cat: ジャンル（CATS の順）ごと。同じなら deadline の順
  function sortItems(list, sort, now) {
    now = now || nowDate();
    const key = (g) => {
      const s = status(g, now);
      const grp = s.state === "anytime" ? 1 : s.state === "unknown" ? 2 : s.state === "closed" ? 3 : 0;
      return { grp, d: grp === 0 ? s.days : grp === 3 ? -s.days : 0 };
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
  //   who: "all" | 立場の id（「だれでも」の公募は、どの立場を選んでも残す）, cat: "all" | CATS の id,
  //   area: "all" | "national"（全国から応募できるものだけ）| 都道府県の名前（全国のもの ＋ その都道府県のもの）,
  //   within: "all" | 30 | 90（締切がその日数以内のものだけ。常時・未確認は外す）,
  //   age: 歳（数。その歳では応募できない公募〔ageMin より下・ageMax より上〕を外す。年齢の条件の無い公募は残す）,
  //   tags: [タグの id]（全部を持つものだけ）, showClosed: 締切済みも出す }
  function filterItems(list, f, now) {
    f = f || {};
    now = now || nowDate();
    const within = +f.within || 0, age = f.age === "" || f.age == null ? NaN : +f.age;
    const tags = f.tags || [];
    return list.filter((g) => {
      if (f.who && f.who !== "all" && g.who.indexOf(f.who) < 0 && g.who.indexOf("any") < 0) return false;
      if (f.cat && f.cat !== "all" && g.cat !== f.cat) return false;
      if (f.area && f.area !== "all" && g.area && g.area !== f.area) return false;
      const s = status(g, now);
      if (!f.showClosed && s.state === "closed") return false;
      if (within && !((s.state === "open" || s.state === "soon" || s.state === "upcoming") && s.days <= within)) return false;
      if (!isNaN(age) && typeof g.ageMax === "number" && age > g.ageMax) return false;
      if (!isNaN(age) && typeof g.ageMin === "number" && age < g.ageMin) return false;
      if (tags.length) { const have = tagsOf(g); for (const t of tags) if (have.indexOf(t) < 0) return false; }
      return true;
    });
  }

  // 立場の選ぶ欄に出すもの（どれかの公募に出てくる立場。データの nodes の順）
  function whoChoices(d) {
    d = d || data();
    const seen = {};
    for (const g of d.items) for (const id of g.who) seen[id] = true;
    return Object.keys(d.nodes).filter((id) => d.nodes[id].kind === "who" && seen[id]);
  }
  // 地域の選ぶ欄に出す都道府県（どれかの公募の area。出てくる順）
  function areaChoices(d) {
    d = d || data();
    const out = [];
    for (const g of d.items) if (g.area && out.indexOf(g.area) < 0) out.push(g.area);
    return out;
  }
  // タグごとの件数 { <id>: 件数 }（list の中で、そのタグを持つ公募の数）
  function tagCounts(list) {
    const n = {};
    for (const g of list) for (const t of tagsOf(g)) n[t] = (n[t] || 0) + 1;
    return n;
  }
  // いま応募できる公募の数 { total, dated（締切あり）, anytime（常時）, upcoming（受付前。dated の内数）, soon（14 日以内。dated の内数） }
  function nowSummary(list, now) {
    const out = { total: 0, dated: 0, anytime: 0, upcoming: 0, soon: 0 };
    for (const g of list) {
      const s = status(g, now);
      if (!canApply(s)) continue;
      out.total++;
      if (s.state === "anytime") out.anytime++; else out.dated++;
      if (s.state === "upcoming") out.upcoming++;
      if (s.state === "soon") out.soon++;
    }
    return out;
  }

  // 締切の文（カードとコピーに出す）
  function deadlineText(g) {
    if (g.anytime) return "常時受付（決まった締切なし）" + (g.deadlineNote ? "。" + g.deadlineNote : "");
    const t = dayText(g.deadline);
    if (!t) return "未確認" + (g.deadlineNote ? "（" + g.deadlineNote + "）" : "");
    return t + (g.time ? " " + g.time : "") + (g.call ? "（" + g.call + "）" : "") + (g.deadlineNote ? "。" + g.deadlineNote : "");
  }
  function whoText(g) { return g.who.map((id) => nodeName(id)).join("・"); }
  function officialSources(g) { return (g.sources || []).filter((x) => /^https:\/\//.test(x.url || "")); }

  // チャットに貼る用の短い文。1 行目: 題と賞。2 行目: 締切と今の状態。3 行目: 応募できる人と主催。4 行目: 作品の形。5 行目: 概要。6 行目: 公式のページ
  function itemText(g, now) {
    now = now || nowDate();
    const s = status(g, now);
    const lines = ["【公募】" + g.title + "｜" + (g.prize || prizeLabel(g))];
    lines.push("締切: " + deadlineText(g) + (s.state === "anytime" || s.state === "unknown" ? "" : "｜" + s.label));
    lines.push("応募できる人: " + whoText(g) + "｜主催: " + hostName(g));
    if (g.form) lines.push("作品の形: " + g.form);
    if (g.summary) lines.push(g.summary);
    const src = officialSources(g);
    lines.push(src.length ? "公式: " + src[0].url : "※出典未確認。応募の前に公式で確認");
    return lines.join("\n");
  }

  // 公募の文字の情報を全部。カードに出している欄を、上から 1 行ずつ。選んだ公募の欄に出し、「全部コピー」で写す
  function fullText(g, now) {
    now = now || nowDate();
    const s = status(g, now);
    const lines = ["【公募】" + g.title];
    const add = (k, v) => { if (v) lines.push(k + ": " + v); };
    add("ジャンル", CATS[g.cat]);
    add("賞", g.prize || prizeLabel(g));
    add("締切", deadlineText(g) + (s.state === "anytime" || s.state === "unknown" ? "" : "｜" + s.label));
    add("受付の開始", dayText(g.opens));
    add("例年の時期", g.usual);
    add("発表", g.result);
    add("作品の形", g.form);
    add("テーマ・部門", g.theme);
    add("条件", g.cond);
    add("応募料", g.fee);
    add("応募の仕方", g.how);
    add("地域", g.area ? g.area + "だけ" : "");
    add("応募できる人", whoText(g));
    add("主催", hostName(g));
    add("概要", g.summary);
    add("タグ", tagsOf(g).map(tagLabel).join("・"));
    if (g.cautions && g.cautions.length) { lines.push("注意点:"); for (const c of g.cautions) lines.push("・" + c); }
    const src = officialSources(g);
    if (src.length) {
      lines.push("公式のリンク:");
      for (const x of src) lines.push("・" + (x.title ? x.title + " " : "") + x.url + (x.retrieved ? "（" + x.retrieved + (x.checked === "search" ? " に検索の要約で確認" : " に確認") + "）" : ""));
    } else lines.push("※出典未確認。応募の前に公式で確認");
    return lines.join("\n");
  }

  // 地図に渡す道筋: 立場（選んでいればその立場だけ）→ 主催 → 公募（箱の id は「@<id>」）
  // 立場を選んでいて、公募が「だれでも」だけを持つときも、選んだ立場の箱から線を引く（その立場で応募できるので）
  function mapRoutes(list, who) {
    return list.map((g) => ({
      id: g.id,
      steps: [{ nodes: who && who !== "all" ? [who] : g.who.slice() }, { nodes: [g.host] }, { nodes: ["@" + g.id] }]
    }));
  }
  function clip(s, n) { const ch = Array.from(String(s)); return ch.length <= n ? String(s) : ch.slice(0, n - 1).join("") + "…"; }

  function mapSvg(list) {
    if (!CL.charge || !CL.charge.layoutMap) return '<p class="meta">地図の部品（src/charge.js）を読めていません。</p>';
    const d = data();
    const byId = {};
    for (const g of list) byId[g.id] = g;
    const L = CL.charge.layoutMap(mapRoutes(list, st.who));
    if (!L.nodes.length) return '<p class="meta">描く公募がありません。</p>';
    const rowH = BOX_H + LABEL_H + GAP_Y;
    const W = PAD * 2 + L.cols * BOX_W + (L.cols - 1) * GAP_X;
    const H = PAD * 2 + L.rows * rowH - GAP_Y;
    const pos = {};
    for (const n of L.nodes) pos[n.id] = { x: PAD + n.col * (BOX_W + GAP_X), y: PAD + n.row * rowH };
    const sel = st.selected && byId[st.selected] ? byId[st.selected] : null;
    const onNode = {};
    if (sel) { (st.who !== "all" ? [st.who] : sel.who).forEach((id) => { onNode[id] = true; }); onNode[sel.host] = true; onNode["@" + sel.id] = true; }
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
      return '<path class="cr-edge' + (on ? " on" : sel ? " dim" : "") + '" d="' + dd + '" marker-end="url(#kbArrow)"><title>' + esc(name(e.from) + " → " + name(e.to)) + "</title></path>";
    }).join("");
    const boxes = L.nodes.map((n) => {
      const p = pos[n.id], isItem = n.id.charAt(0) === "@";
      const g = isItem ? byId[n.id.slice(1)] : null;
      const kind = isItem ? "item" : (d.nodes[n.id] || {}).kind || "host";
      const cls = "cr-node gr-k-" + (KIND_CLASS[kind] || "funder") + (sel ? (onNode[n.id] ? " on" : " dim") : "") + (kind === "who" && st.who === n.id ? " start" : "");
      const tip = isItem ? g.title + "（" + prizeLabel(g) + "・" + status(g, nowDate()).label + "）。押すと道筋を強める"
        : nodeName(n.id) + "（" + (KINDS[kind] || "") + "）" + (kind === "who" ? "。押すとこの立場で絞る" : "");
      const attr = isItem ? ' data-kb-pick="' + esc(g.id) + '"' : kind === "who" ? ' data-kb-who="' + esc(n.id) + '"' : "";
      return '<g class="' + cls + '"' + attr + (attr ? ' tabindex="0" role="button"' : "") + "><title>" + esc(tip) + "</title>" +
        '<rect x="' + p.x + '" y="' + p.y + '" width="' + BOX_W + '" height="' + BOX_H + '" rx="8"/>' +
        '<text x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H / 2 + 4) + '" text-anchor="middle">' + esc(clip(isItem ? g.short || g.title : nodeName(n.id, true), 11)) + "</text>" +
        (isItem && sel === g ? '<text class="cr-rate" x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H + 13) + '" text-anchor="middle">' + esc(clip(prizeLabel(g), 14)) + "</text>" : "") +
        "</g>";
    }).join("");
    return '<svg class="cr-map" data-kb-part="map" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="公募ルートの地図">' +
      '<defs><marker id="kbArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>' +
      paths + boxes + "</svg>";
  }

  // 「全部コピー」のボタン（選んだ公募の欄と、選んだカードに出す）
  function copyAllButton(g) {
    const done = st.copied && st.copied.id === g.id && st.copied.full;
    return '<button type="button" class="cr-copy gr-copyall" data-kb-copyall="' + esc(g.id) + '" title="この公募の文字の情報（賞・締切・作品の形・条件・概要・注意点・公式のリンク）を全部コピーする">' +
      (done ? (st.copied.ok ? "✓ 全部コピーした" : "コピーできなかった") : "📋 全部コピー") + "</button>";
  }
  // 選んだ公募の欄（地図のすぐ下）。文字の情報を全部、なぞって選べる文で出す
  function focusHtml(g, now) {
    return '<div class="gr-focus" data-kb-part="focus"><div class="gr-focus-head"><h4 class="gr-focus-title">選んだ公募: ' + esc(g.title) + "</h4>" +
      copyAllButton(g) + '<button type="button" class="cr-copy" data-kb-pick="' + esc(g.id) + '" title="選ぶのをやめる">× 閉じる</button></div>' +
      '<pre class="gr-focus-text" tabindex="0" aria-label="選んだ公募の文字の情報">' + esc(fullText(g, now)) + "</pre>" +
      '<p class="meta">文をなぞって選べば、要る所だけコピーできます。「全部コピー」は、上の文をそのままクリップボードへコピーします。</p></div>';
  }

  function cardHtml(g, i, now) {
    const s = status(g, now);
    const src = officialSources(g);
    const copyDone = st.copied && st.copied.id === g.id && !st.copied.full;
    const fact = (k, v) => (v ? "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>" : "");
    const tags = tagsOf(g);
    return '<li class="cr-card' + (st.selected === g.id ? " sel" : "") + (s.state === "closed" ? " ended" : "") + '" data-kb-item="' + esc(g.id) + '">' +
      '<div class="cr-head"><span class="cr-rank">' + (i + 1) + '</span><span class="cr-big' + (typeof g.max === "number" ? "" : " none") + '">' + esc(prizeLabel(g)) + "</span>" +
      '<h4 class="cr-title">' + esc(g.title) + "</h4>" +
      '<span class="cr-st gr-st-' + s.state + '">' + esc(s.label) + "</span>" +
      '<button type="button" class="cr-copy" data-kb-copy="' + esc(g.id) + '" title="チャットに貼る用の短い文をコピーする">' +
        (copyDone ? (st.copied.ok ? "✓ コピーした" : "コピーできなかった") : "📋 コピー") + "</button>" + (st.selected === g.id ? copyAllButton(g) : "") + "</div>" +
      '<ol class="cr-chain"><li><span class="cr-step">' + g.who.map((id) => esc(nodeName(id))).join(" ／ ") + '</span><span class="cr-how">応募できる人</span></li>' +
        '<li><span class="cr-step">' + esc(hostName(g)) + '</span><span class="cr-how">主催（' + esc(nodeName(g.host, true)) + "）</span></li>" +
        '<li class="cr-end"><span class="cr-step">' + esc(g.short || g.title) + '</span><span class="cr-srate">' + esc(CATS[g.cat] || "") + "</span></li></ol>" +
      (g.summary ? '<p class="gr-sum">' + esc(g.summary) + "</p>" : "") +
      (tags.length ? '<p class="gr-ctags">' + tags.map((t) => '<button type="button" class="cr-tag gr-ctag' + (st.tags.indexOf(t) >= 0 ? " on" : "") + '" data-kb-tag="' + esc(t) + '" title="押すとこのタグで絞る・外す">' + esc(tagLabel(t)) + "</button>").join("") + "</p>" : "") +
      '<dl class="cr-facts">' + fact("締切", deadlineText(g)) + fact("受付の開始", dayText(g.opens)) + fact("例年の時期", g.usual) + fact("発表", g.result) +
        fact("賞", g.prize) + fact("作品の形", g.form) + fact("テーマ・部門", g.theme) + fact("条件", g.cond) + fact("応募料", g.fee) + fact("応募の仕方", g.how) +
        fact("地域", g.area ? g.area + "だけ" : "") + "</dl>" +
      (g.cautions && g.cautions.length ? '<details class="cr-caution"><summary>注意点（' + g.cautions.length + "）</summary><ul>" + g.cautions.map((c) => "<li>" + esc(c) + "</li>").join("") + "</ul></details>" : "") +
      '<div class="cr-src"><span class="cr-src-h">公式のリンク</span>' + (src.length
        ? src.map((x) => '<a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(x.title || x.url) + "</a>" + (x.retrieved ? "（" + esc(x.retrieved) + (x.checked === "search" ? " に検索の要約で確認。ページは開いていない）" : " にページを開いて確認）") : "")).join("・")
        : '<span class="cr-src-miss">未登録（出典未確認）</span>') + "</div></li>";
  }

  function filters(over) {
    return Object.assign({ who: st.who, cat: st.cat, area: st.area, within: st.within, age: st.age, tags: st.tags, showClosed: st.showClosed }, over || {});
  }
  function visible(now) { return sortItems(filterItems(data().items, filters(), now), st.sort, now); }

  // タグの札の欄。数字は、タグのほかの選別を当てたあとで、そのタグを持つ公募の数。0 件の札は、選んでいるものだけ出す
  function tagsHtml(now) {
    const counts = tagCounts(filterItems(data().items, filters({ tags: [] }), now));
    const rows = Object.keys(TAG_GROUPS).map((grp) => {
      const chips = TAGS.filter((t) => t.group === grp && (counts[t.id] || st.tags.indexOf(t.id) >= 0)).map((t) => {
        const on = st.tags.indexOf(t.id) >= 0;
        return '<button type="button" class="gr-tag' + (on ? " on" : "") + '" data-kb-tag="' + t.id + '" aria-pressed="' + on + '">' + esc(t.label) + ' <span class="gr-n">' + (counts[t.id] || 0) + "</span></button>";
      }).join("");
      return chips ? '<div class="tr-frow"><span class="tr-fh">' + esc(TAG_GROUPS[grp]) + '</span><span class="tr-chips">' + chips + "</span></div>" : "";
    }).join("");
    return '<div class="tr-filter gr-tags" data-kb-part="tags"><h3 class="cr-h">タグ' +
      (st.tags.length ? ' <button type="button" class="gr-clear" data-kb-tagclear="1">選んだタグを外す（' + st.tags.length + "）</button>" : "") + "</h3>" +
      '<p class="meta">公募の中身（題・概要・賞・作品の形・テーマ・条件・注意点）の文と、応募料・応募の仕方から、言葉の決まりで抜き出したタグです。押すと、そのタグを持つ公募だけにします（何個か押すと、全部を持つものだけ）。数字は、上の選別で出る公募のうち、そのタグを持つ件数。言葉で拾っているので、付きすぎ・付き漏れがあります。</p>' +
      (rows || '<p class="meta">この選別で出る公募がありません。</p>') + "</div>";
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
    return '<div class="cr gr kb">' +
      '<p class="cr-intro">小説・動画・キャッチコピー・漫画・絵の公募（新人賞・コンテスト）を、「応募できる人 → 主催 → 公募」の道筋で並べます。賞金・締切・作品の形・条件・応募料・公式のリンクを、公募ごとのカードに出します。はじめは、いま応募できる公募だけを出します。立場・ジャンル・締切・年齢とタグで、要る公募だけに絞れます。</p>' +
      '<p class="gr-now" data-kb-part="now"><strong>いま応募できる公募: ' + ns.total + " 件</strong>（締切のあるもの " + ns.dated + " 件" +
        (ns.soon ? "・うち 14 日以内 " + ns.soon + " 件" : "") + (ns.upcoming ? "・うち受付前 " + ns.upcoming + " 件" : "") + "、常時受付 " + ns.anytime + " 件。全 " + d.items.length + " 件の中で）</p>" +
      '<p class="caution"><strong>応募の前に、必ず公式の応募要項で確かめてください。</strong>値は' + esc(d.origin || "調べた時点の公式のページ") + "です（" + esc(d.asof || "") + " 時点）。" +
      "賞金・締切・作品の形・応募できる条件は回ごとに変わります。未発表の作品だけか、ほかの賞との二重応募、生成 AI を使った作品の扱い、受賞した作品の著作権・出版権がだれのものになるかは、公募ごとに違います。" +
      "「あと N 日」は、この端末の日付と日本の日付の締切を比べただけで、時刻・消印・必着の別は見ていません。毎年ある賞で次の回がまだ出ていないものは、前の回の締切のまま「締切済み」に入れ、「例年の時期」を書いてあります。この一覧は代表的な公募を選んだもので、全部ではありません。</p>" +
      '<div class="cr-controls">' +
        '<label>立場 <select data-kb="who" title="立場を選ぶと、その立場だけの公募 ＋ だれでも応募できる公募を出す">' + opt("all", "すべて", st.who) + whoChoices(d).map((id) => opt(id, nodeName(id), st.who)).join("") + "</select></label>" +
        '<label>ジャンル <select data-kb="cat">' + opt("all", "すべて", st.cat) + Object.keys(CATS).filter((c) => d.items.some((g) => g.cat === c)).map((c) => opt(c, CATS[c], st.cat)).join("") + "</select></label>" +
        (areas.length ? '<label>地域 <select data-kb="area" title="都道府県を選ぶと、全国から応募できる公募 ＋ その都道府県の公募だけを出す">' + opt("all", "すべて", st.area) + opt("national", "全国から応募できるものだけ", st.area) +
          areas.map((a) => opt(a, a + "（全国 ＋ " + a + "）", st.area)).join("") + "</select></label>" : "") +
        '<label>締切 <select data-kb="within">' + Object.keys(WITHIN).sort((a, b) => (a === "all" ? -1 : b === "all" ? 1 : a - b)).map((k) => opt(k, WITHIN[k], st.within)).join("") + "</select></label>" +
        '<label title="入れた歳では応募できない公募（年齢の条件のある公募）を隠す。基準の日は公募ごとに違うので目安">年齢 <input type="number" class="gr-age" data-kb="age" min="0" max="120" inputmode="numeric" placeholder="歳" value="' + esc(st.age) + '"></label>' +
      "</div>" +
      '<div class="cr-controls">' +
        '<span class="cr-sorts" role="group" aria-label="並べ方">' + Object.keys(SORTS).map((k) =>
          '<button type="button" data-kb-sort="' + k + '" class="' + (st.sort === k ? "on" : "") + '" aria-pressed="' + (st.sort === k) + '">' + esc(SORTS[k]) + "</button>").join("") + "</span>" +
        '<label><input type="checkbox" data-kb="showClosed"' + (st.showClosed ? " checked" : "") + "> 締切済みも出す</label>" +
      "</div>" +
      (st.sort === "amount" ? '<p class="meta">賞金の大きい順は、いちばん上の賞の賞金の数字だけで並べています。賞金のほかの賞（書籍化・連載・賞品）は数えていません。賞金が無い・確かめられなかった公募は後ろに並びます。</p>' : "") +
      tagsHtml(now) +
      '<h3 class="cr-h">ルートマップ' + (st.who !== "all" ? "（" + esc(nodeName(st.who)) + "）" : "") + "</h3>" +
      '<div class="cr-map-wrap">' + mapSvg(shown) + "</div>" +
      '<p class="meta">左から、応募できる人 → 主催 → 公募。' + (list.length > shown.length ? "地図に描くのは、下の一覧の上から " + shown.length + " 件です（絞る・並べ替えると入れ替わります）。" : "") +
        "立場の箱を押すとその立場で絞り、公募の箱を押すと、その道筋が太くなり、すぐ下にその公募の文字の情報が出ます（なぞって選ぶ・全部コピー）。下のカードを押すと、そのカードを選んで道筋を太くします（画面は動きません。カードの文をそのまま選んでコピーでき、カードにも「全部コピー」が出ます）。選んだカードの中は、押しても外れません。外すときは、カードの見出しの行を押します。箱の色: " +
        Object.keys(KINDS).map((k) => '<span class="cr-key gr-k-' + KIND_CLASS[k] + '">' + esc(KINDS[k]) + "</span>").join(" ") + "</p>" +
      // 選んだ公募の欄は、地図の箱から選んだときだけ出す。カードから選んだときは出さない（カードがずれて画面が動くため。#162）
      (picked && !st.byCard ? focusHtml(picked, now) : "") +
      '<h3 class="cr-h">公募（' + list.length + " 件" + (closed ? "・うち締切済み " + closed + " 件" : "") + (hidden > 0 ? "。締切済みの " + hidden + " 件は隠している" : "") + "）</h3>" +
      (list.length ? '<ol class="cr-list">' + list.map((g, i) => cardHtml(g, i, now)).join("") + "</ol>"
        : '<p class="meta">この条件に合う公募はありません。' + (hidden > 0 ? "締切済みなら " + hidden + " 件あります（「締切済みも出す」）。" : "") + "立場・ジャンル・締切を「すべて」にするか、年齢・タグを外してください。</p>") +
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
  // その公募の短い文をコピーする → Promise<文 | null>。写すのは charge.js の copyText。full が真なら、文字の情報を全部（fullText）
  function copyItem(id, full) {
    const g = data().items.find((x) => x.id === id);
    if (!g) return Promise.resolve(null);
    const text = full ? fullText(g) : itemText(g);
    const copy = CL.charge && CL.charge.copyText ? CL.charge.copyText(text) : Promise.resolve(false);
    return copy.then((ok) => { st.copied = { id, ok, full: !!full }; draw(); return text; });
  }
  // この画面の中の文を、いまなぞって選んでいるか。選んでいる間はカードを押した扱いにしない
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
    return "立場 " + st.who + " ジャンル " + st.cat + " 並べ方 " + st.sort + (st.area !== "all" ? " 地域 " + st.area : "") + (st.within !== "all" ? " 締切 " + st.within + " 日以内" : "") +
      (st.age ? " 年齢 " + st.age : "") + (st.tags.length ? " タグ " + st.tags.join(",") : "") + (st.showClosed ? " 締切済みも" : "") + (st.selected ? " " + st.selected : "");
  }

  function onClick(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const all = t.closest("[data-kb-copyall]");
    if (all) { copyItem(all.getAttribute("data-kb-copyall"), true); return; }
    const cp = t.closest("[data-kb-copy]");
    if (cp) { copyItem(cp.getAttribute("data-kb-copy")); return; }
    const so = t.closest("[data-kb-sort]");
    if (so) { setSort(so.getAttribute("data-kb-sort")); return; }
    if (t.closest("[data-kb-tagclear]")) { clearTags(); return; }
    const tag = t.closest("[data-kb-tag]");
    if (tag) { toggleTag(tag.getAttribute("data-kb-tag")); return; }
    const who = t.closest("[data-kb-who]");
    if (who) { const id = who.getAttribute("data-kb-who"); setWho(st.who === id ? "all" : id); return; }
    const pick = t.closest("[data-kb-pick]");
    if (pick) { select(pick.getAttribute("data-kb-pick")); return; }
    if (t.closest("summary, a, select, input, label")) return;
    const card = t.closest("[data-kb-item]");
    if (!card || selecting()) return;
    pickCard(e, t, card.getAttribute("data-kb-item"));
  }
  // カードを押した（#162）: 2 回目のクリック・選んだカードの中では選びを変えず、描き直してもカードを同じ高さに置く
  function pickCard(e, t, id) {
    const C = CL.charge || {};
    const act = C.cardAction ? C.cardAction(e, t, st.selected === id) : "pick";
    if (!act) return;
    const run = () => { st.selected = act === "pick" ? id : null; st.byCard = act === "pick"; draw(); };
    if (C.keepPlace) C.keepPlace(st.el, '[data-kb-item="' + String(id).replace(/["\\]/g, "\\$&") + '"]', run); else run();
  }
  function onChange(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const k = t.getAttribute("data-kb");
    if (k === "who") setWho(t.value);
    else if (k === "cat") setCat(t.value);
    else if (k === "area") setArea(t.value);
    else if (k === "within") setWithin(t.value);
    else if (k === "age") setAge(t.value);
    else if (k === "showClosed") setShowClosed(t.checked);
  }
  function onKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const g = e.target && e.target.closest ? e.target.closest("[data-kb-who], [data-kb-pick]") : null;
    if (!g) return;
    if (e.preventDefault) e.preventDefault();
    if (g.getAttribute("data-kb-who")) { const id = g.getAttribute("data-kb-who"); setWho(st.who === id ? "all" : id); }
    else select(g.getAttribute("data-kb-pick"));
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

  CL.kobo = { mount, unmount, html, state: () => st, summary, setWho, setCat, setArea, setWithin, setAge, setSort, setShowClosed, toggleTag, clearTags, select, copyItem,
    itemText, fullText, deadlineText, prizeLabel, status, canApply, tagText, tagsOf, tagLabel, tagCounts, nowSummary, sortItems, filterItems, whoChoices, areaChoices, mapRoutes,
    yenShort, parseDay, nodeName, hostName, KINDS, CATS, SORTS, WITHIN, TAGS, TAG_GROUPS, MAP_MAX, SOON };
})(window);
