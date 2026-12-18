// app「研究費ルート」（Issue #126）: 補助金・研究費・助成（まとめて「制度」）を、申請できる人 → 出し手 → 制度 の道筋で並べ、地図に描く。
// データは src/grants_data.js（window.CRYPTO_LAB_GRANTS。手で足す。外から自動で取り込まない）。この画面は通信も保存もしない。
// できること:
//   - 一覧: 制度のカード（金額・提出期限と残りの日数・申請できる人・出し手・概要・タグ・注意点・公式のリンク）。
//   - いま申請できるものだけを出す（既定。締切済みは「締切済みも出す」で出す）。
//   - 選別（#126 の返事）: 立場（申請できる人）・種類・地域（全国 ＋ 選んだ都道府県。チャージルートの地域と同じ考え）・
//     締切（30 日以内・90 日以内）・年齢（入れた歳では申請できない制度を隠す）。
//   - タグ（#126 の返事）: 制度の中身（題・概要・分野・条件・金額・注意点）の文から、決まり（TAGS）で抜き出す。
//     札を押すと、そのタグを持つ制度だけにする（何個か押すと、全部を持つものだけ）。札の数字は、今の選別で出る件数。
//   - 並べ方: 締切の近い順（既定。受付中・これから → 随時 → 期限が未確認 → 締切済み）・金額の大きい順。
//   - ルートマップ: チャージルートの layoutMap（src/charge.js）で、立場 → 出し手 → 制度 の箱と線を並べる（一覧の上から MAP_MAX 件）。
//     立場の箱を押すとその立場で絞る。制度の箱か一覧のカードを押すと、その道筋が太くなる。
//   - コピー: 制度を 4〜5 行の文にしてクリップボードへ写す（写すのは charge.js の copyText）。
//   - 選んだ制度の文字の情報（#131）: 制度を選ぶと、地図のすぐ下に、その制度の文字の情報を全部（fullText）出す。
//     文はなぞって選べて、「全部コピー」で丸ごと写せる（選んだカードにも同じボタン）。カードの文をなぞっている間は、選び直さない（描き直すと選んだ範囲が消える）。
//   - 採択事例（#139）: データの cases（制度ごとの採択の数・傾向・事例）を、制度のカードの「🏆 採択事例」の欄と、
//     切り替えた「採択事例」の画面（今の選別で出る制度の事例を、分類 CASE_KINDS ごとに見出しを付けて並べる。札で分類を絞る）に出す。
//     採択事例の画面は締切済みの制度の事例も出す。事例の「制度の名前 ›」を押すと、その制度のカードを開く。人の名前はデータに書かない。
//   - Markdown で書き出す（#191）: いま出している画面（制度のカード＝ルート・採択事例）を、いまの選別のまま .md の文にし、
//     この端末にファイルで保存する（外へは送らない）か、クリップボードへ写す。
// 期限の残りの日数は、この端末の日付と、データの日付（日本の日付）を比べるだけ。時刻と延長は見ない。
// 決まりは DOM に触らない関数（status・tagsOf・sortGrants・filterGrants・yenShort・grantText・mapRoutes）に分け、tests/test_grants.js で確かめる。
(function (window) {
  "use strict";
  const CL = (window.CL = window.CL || {});
  const KINDS = { who: "申請できる人", funder: "出し手", grant: "制度" };
  const CATS = { kokka: "国の研究費・フェローシップ", zaidan: "民間の財団の助成", hojo: "事業者向けの補助金・助成", chain: "ブロックチェーンの助成" };
  const SORTS = { deadline: "締切の近い順", amount: "金額の大きい順" };
  const WITHIN = { all: "すべて", 30: "30 日以内", 90: "90 日以内" };
  const WD = ["日", "月", "火", "水", "木", "金", "土"];
  const DAY = 86400000, SOON = 14, MAP_MAX = 12, MAN = 10000;
  const BOX_W = 150, BOX_H = 40, GAP_X = 56, GAP_Y = 14, PAD = 12, LABEL_H = 16;

  // タグの決まり。re は制度の中身の文（tagText）に当てる。fn は制度そのものを見る。並びが札の並び
  const TAG_GROUPS = { field: "分野", aim: "中身", proc: "手続き", amount: "金額（上限）" };
  const TAGS = [
    { id: "anyfield", label: "分野を問わない", group: "field", fn: (g, t) => g.field === "全分野" || /あらゆる分野|分野横断/.test(t) },
    { id: "med", label: "医学・生命", group: "field", re: /医学|医療|生命|疾病|がん|薬学|ライフサイエンス/ },
    { id: "it", label: "情報・IT・AI", group: "field", re: /情報|\bICT\b|\bIT\b|\bAI\b|ソフトウェア|デジタル/ },
    { id: "eng", label: "工学・ものづくり", group: "field", re: /工学|ものづくり|製品|設備|試作|ディープテック|デバイス|量産|新技術/ },
    { id: "sci", label: "自然科学", group: "field", re: /自然科学|基礎科学|理工|物理|化学/ },
    { id: "hum", label: "人文・社会", group: "field", re: /人文|社会科学|法学|経済学/ },
    { id: "env", label: "環境・エネルギー", group: "field", re: /環境|エネルギー|\bGX\b/ },
    { id: "food", label: "食", group: "field", re: /食品|食産業/ },
    { id: "bosai", label: "防災・減災", group: "field", re: /防災|減災|災害|消防/ },   // #163
    { id: "device", label: "機器・計測", group: "field", re: /機器|計測|測定|装置/ },   // #163
    { id: "chain", label: "ブロックチェーン", group: "field", re: /Ethereum|Solana|Superchain|Arbitrum|ブロックチェーン/ },
    { id: "young", label: "若手向け", group: "aim", re: /若手|[234]\d 歳(以下|未満)|学位を取ってから|博士号を取ってから/ },
    { id: "living", label: "生活費が出る", group: "aim", re: /月額|生活費|滞在費|奨学金への上乗せ/ },
    { id: "solo", label: "個人で", group: "aim", re: /一人で|個人型|個人の研究|個人か|個人・チーム/ },
    { id: "team", label: "共同・チーム", group: "aim", re: /共同研究|共同して|グループ|チーム|共同体|コンソーシアム/ },
    { id: "intl", label: "海外・国際", group: "aim", re: /海外|国際/ },
    { id: "rd", label: "開発・実用化", group: "aim", re: /研究開発|実用化|試作|製品[^。]{0,8}開発/ },
    { id: "demo", label: "実証", group: "aim", re: /実証|\bPoC\b|社会実装/ },   // #163
    { id: "equip", label: "設備・ツールの導入", group: "aim", re: /設備投資|設備やシステム|ツールを入れる|製品を選んで入れる/ },
    { id: "startup", label: "創業・起業", group: "aim", re: /創業|起業|スタートアップ|事業の立ち上げ/ },
    { id: "sales", label: "販路の開拓", group: "aim", re: /販路/ },
    { id: "suisen", label: "推薦が要る", group: "proc", re: /推薦[^。、]{0,12}が要る(?!か)|推薦による/ },
    { id: "kikan", label: "所属機関の手続き", group: "proc", re: /機関を通して|申請機関|大学が選ぶ|所属機関の長|所属長|機関か部局の長/ },
    { id: "eid", label: "G ビズ ID・e-Rad", group: "proc", re: /G ビズ ID|J グランツ|e-Rad/ },
    { id: "rate", label: "自己負担あり（補助率）", group: "proc", re: /(補助率|助成率)[^。]{0,12}[1-4]\/[2-5]|負担は 2\/3/ },
    { id: "anytime", label: "随時", group: "proc", fn: (g) => !!g.anytime },
    { id: "amt_s", label: "100 万円まで", group: "amount", fn: (g) => typeof g.max === "number" && g.max <= 100 * MAN },
    { id: "amt_m", label: "1,000 万円まで", group: "amount", fn: (g) => typeof g.max === "number" && g.max > 100 * MAN && g.max <= 1000 * MAN },
    { id: "amt_l", label: "1 億円まで", group: "amount", fn: (g) => typeof g.max === "number" && g.max > 1000 * MAN && g.max <= 10000 * MAN },
    { id: "amt_xl", label: "1 億円超", group: "amount", fn: (g) => typeof g.max === "number" && g.max > 10000 * MAN }
  ];
  const TAG_BY = {};
  for (const t of TAGS) TAG_BY[t.id] = t;

  // 採択事例の分類（#139）。データの cases の kind はこのどれか。並びが札と見出しの並び
  const CASE_KINDS = {
    basic: { label: "基礎の研究・解明", icon: "🔬" },
    tech: { label: "技術・材料・ものづくりの研究", icon: "⚙️" },
    med: { label: "医療・創薬・生命", icon: "🧬" },
    it: { label: "情報・AI・ソフトウェア", icon: "💻" },
    society: { label: "人文・社会・地域・教育", icon: "📚" },
    env: { label: "環境・エネルギー・農と食", icon: "🌱" },
    product: { label: "新製品・新サービスの開発", icon: "🧪" },
    factory: { label: "設備・省力化・生産性", icon: "🏭" },
    sales: { label: "販路・店・集客", icon: "🛍️" },
    succession: { label: "事業承継・M&A", icon: "🤝" },
    infra: { label: "ブロックチェーンの基盤・ツール・研究", icon: "⛓️" },
    dapp: { label: "ブロックチェーンのアプリ・普及", icon: "🌐" }
  };
  const VIEWS = { grants: "制度のカード", cases: "採択事例" };

  const st = { el: null, view: "grants", caseKind: "all", who: "all", cat: "all", area: "all", within: "all", age: "", tags: [], sort: "deadline", showClosed: false, selected: null, byCard: false, now: null, copied: null, mdDone: null };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function data() { return window.CRYPTO_LAB_GRANTS || { nodes: {}, grants: [] }; }
  function nodeName(id, short) { const n = data().nodes[id]; return n ? (short && n.short) || n.name : id; }
  function nowDate() { return st.now ? new Date(st.now) : new Date(); }
  // 出し手の名前。地図の箱はまとめた名前（「民間の財団」など）で、制度が org（その財団の名前）を持てばそちらを出す
  function funderName(g) { return g.org || nodeName(g.funder); }

  // "YYYY-MM-DD" → その日の 0 時（この端末の時刻）。形が違えば null
  function parseDay(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
  }
  function md(d) { return (d.getMonth() + 1) + "/" + d.getDate(); }
  function dayText(s) { const d = parseDay(s); return d ? d.getFullYear() + "/" + md(d) + "（" + WD[d.getDay()] + "）" : ""; }

  // 制度の今の状態 { state, label, days? }
  //   anytime（随時受付）・unknown（期限が未確認）・closed（締切済み）・upcoming（公募の開始前）・soon（締切まで SOON 日以内）・open（受付中）
  //   days は締切までの日数（今日が締切なら 0、過ぎていれば負）
  function status(g, now) {
    if (g.anytime) return { state: "anytime", label: "随時受付" };
    const dl = parseDay(g.deadline);
    if (!dl) return { state: "unknown", label: "期限は未確認" };
    now = now || nowDate();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = Math.round((dl - today) / DAY);
    if (days < 0) return { state: "closed", label: "締切済み（" + md(dl) + "）", days };
    const op = parseDay(g.opens);
    if (op && today < op) return { state: "upcoming", label: "公募前（" + md(op) + " から・締切 " + md(dl) + "）", days };
    return { state: days <= SOON ? "soon" : "open", label: days === 0 ? "今日が締切" : "締切まで あと " + days + " 日", days };
  }
  // いま申請できる（受付中・公募前・随時）か。期限が未確認のものは入れない
  function canApply(s) { return s.state === "open" || s.state === "soon" || s.state === "upcoming" || s.state === "anytime"; }

  // タグを抜き出す元の文（制度の中身。出し手の名前と公式のリンクは入れない）
  function tagText(g) {
    return [g.title, g.summary, g.field, g.cond, g.amount, g.period].concat(g.cautions || []).filter(Boolean).join(" ");
  }
  // 制度のタグの id の並び（TAGS の順）
  function tagsOf(g) {
    const t = tagText(g);
    return TAGS.filter((x) => (x.fn ? x.fn(g, t) : x.re.test(t))).map((x) => x.id);
  }
  function tagLabel(id) { return TAG_BY[id] ? TAG_BY[id].label : id; }

  // ── 採択事例（#139）──
  // データの cases: { <制度の id>: { stat?: { text, url, retrieved, checked? }, trend?: 傾向の 1 文, cases: [{ year, title, org?, who, kind, summary, url, retrieved, checked? }] } }
  function caseInfo(g, d) { const c = ((d || data()).cases || {})[g.id]; return c && Array.isArray(c.cases) ? c : { cases: [] }; }
  function casesOf(g, d) { return caseInfo(g, d).cases; }
  function caseKindLabel(k) { return CASE_KINDS[k] ? CASE_KINDS[k].icon + " " + CASE_KINDS[k].label : k; }
  // 制度の並び（list）の採択事例を 1 つの並びにする [{ g, c }]。kind が "all" でなければその分類だけ。
  // 並びは、分類（CASE_KINDS の順）→ 年度の新しい順 → 制度の並び（list の順）
  function allCases(list, kind, d) {
    const order = Object.keys(CASE_KINDS);
    const yr = (c) => { const m = /(\d{4})/.exec(String(c.year || "")); return m ? +m[1] : 0; };
    const out = [];
    list.forEach((g, i) => casesOf(g, d).forEach((c) => { if (!kind || kind === "all" || c.kind === kind) out.push({ g, c, i }); }));
    out.sort((a, b) => (order.indexOf(a.c.kind) - order.indexOf(b.c.kind)) || (yr(b.c) - yr(a.c)) || (a.i - b.i));
    return out.map((x) => ({ g: x.g, c: x.c }));
  }
  // 分類ごとの採択事例の数 { <kind>: 件数 }
  function caseKindCounts(list, d) {
    const n = {};
    for (const g of list) for (const c of casesOf(g, d)) n[c.kind] = (n[c.kind] || 0) + 1;
    return n;
  }
  // 採択事例 1 件の文（コピーと全部の文に使う）
  function caseLine(c) {
    return (c.year ? "［" + c.year + "］" : "") + c.title + (c.org || c.who ? "（" + [c.org, c.who].filter(Boolean).join("・") + "）" : "") +
      (c.summary ? " " + c.summary : "") + (CASE_KINDS[c.kind] ? "【" + CASE_KINDS[c.kind].label + "】" : "");
  }
  function checkedNote(x) { return x.retrieved ? "（" + x.retrieved + (x.checked === "search" ? " に検索の要約で確認。ページは開いていない）" : " にページを開いて確認）") : ""; }

  // 金額を短く書く（1 億 2,000 万円・500 万円・8,000 円）。数でなければ ""
  function yenShort(n) {
    if (typeof n !== "number" || !isFinite(n) || n < 0) return "";
    const oku = Math.floor(n / 1e8), man = Math.floor((n % 1e8) / 1e4), rest = n % 1e4;
    if (!oku && !man) return rest.toLocaleString("ja-JP") + " 円";
    return [oku ? oku.toLocaleString("ja-JP") + " 億" : "", man ? man.toLocaleString("ja-JP") + " 万" : ""].filter(Boolean).join(" ") + "円";
  }
  // カードの頭に出す金額。上限の総額（max）が分かれば「〜 500 万円」、無ければ短い書き方（amountShort）か「金額は下に」
  function amountLabel(g) { return typeof g.max === "number" ? "〜 " + yenShort(g.max) : g.amountShort || "金額は下に"; }

  // 並べる。deadline: 受付中・これから（締切の近い順）→ 随時 → 期限が未確認 → 締切済み（締切の新しい順）。
  //         amount: 上限の総額の大きい順（分からないものは後ろ）。同じなら deadline の順
  function sortGrants(list, sort, now) {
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
    } else out.sort(byDeadline);
    return out;
  }

  // 絞る。f = {
  //   who: "all" | 立場の id, cat: "all" | CATS の id,
  //   area: "all" | "national"（全国で申請できるものだけ）| 都道府県の名前（全国のもの ＋ その都道府県のもの）,
  //   within: "all" | 30 | 90（締切がその日数以内のものだけ。随時・未確認は外す）,
  //   age: 歳（数。その歳では申請できない制度〔ageMax より上〕を外す。年齢の条件の無い制度は残す）,
  //   tags: [タグの id]（全部を持つものだけ）, showClosed: 締切済みも出す }
  function filterGrants(list, f, now) {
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
      if (within && !((s.state === "open" || s.state === "soon" || s.state === "upcoming") && s.days <= within)) return false;
      if (!isNaN(age) && typeof g.ageMax === "number" && age > g.ageMax) return false;
      if (tags.length) { const have = tagsOf(g); for (const t of tags) if (have.indexOf(t) < 0) return false; }
      return true;
    });
  }

  // 立場の選ぶ欄に出すもの（どれかの制度に出てくる立場。データの nodes の順）
  function whoChoices(d) {
    d = d || data();
    const seen = {};
    for (const g of d.grants) for (const id of g.who) seen[id] = true;
    return Object.keys(d.nodes).filter((id) => d.nodes[id].kind === "who" && seen[id]);
  }
  // 地域の選ぶ欄に出す都道府県（どれかの制度の area。出てくる順）
  function areaChoices(d) {
    d = d || data();
    const out = [];
    for (const g of d.grants) if (g.area && out.indexOf(g.area) < 0) out.push(g.area);
    return out;
  }
  // タグごとの件数 { <id>: 件数 }（list の中で、そのタグを持つ制度の数）
  function tagCounts(list) {
    const n = {};
    for (const g of list) for (const t of tagsOf(g)) n[t] = (n[t] || 0) + 1;
    return n;
  }
  // いま申請できる制度の数 { total, dated（締切あり）, anytime（随時）, upcoming（公募前。dated の内数）, soon（14 日以内。dated の内数） }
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

  // 提出期限の文（カードとコピーに出す）
  function deadlineText(g) {
    if (g.anytime) return "随時（期限なし）" + (g.deadlineNote ? "。" + g.deadlineNote : "");
    const t = dayText(g.deadline);
    if (!t) return "未確認" + (g.deadlineNote ? "（" + g.deadlineNote + "）" : "");
    return t + (g.time ? " " + g.time : "") + (g.call ? "（" + g.call + "）" : "") + (g.deadlineNote ? "。" + g.deadlineNote : "");
  }

  // チャットに貼る用の短い文。1 行目: 題と金額。2 行目: 提出期限と今の状態。3 行目: 申請できる人と出し手。4 行目: 概要。5 行目: 公式のページ
  function grantText(g, now) {
    now = now || nowDate();
    const s = status(g, now);
    const lines = ["【研究費】" + g.title + "｜" + (g.amount || amountLabel(g))];
    lines.push("提出期限: " + deadlineText(g) + (s.state === "anytime" || s.state === "unknown" ? "" : "｜" + s.label));
    lines.push("申請できる人: " + g.who.map((id) => nodeName(id)).join("・") + "｜出し手: " + funderName(g));
    if (g.summary) lines.push(g.summary);
    const src = (g.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
    lines.push(src.length ? "公式: " + src[0].url : "※出典未確認。申請の前に公式で確認");
    return lines.join("\n");
  }

  // 制度の文字の情報を全部（#131）。カードに出している欄を、上から 1 行ずつ。選んだ制度の欄に出し、「全部コピー」で写す
  function fullText(g, now) {
    now = now || nowDate();
    const s = status(g, now);
    const lines = ["【研究費】" + g.title];
    const add = (k, v) => { if (v) lines.push(k + ": " + v); };
    add("金額", g.amount || amountLabel(g));
    add("提出期限", deadlineText(g) + (s.state === "anytime" || s.state === "unknown" ? "" : "｜" + s.label));
    add("公募の開始", dayText(g.opens));
    add("例年の時期", g.usual);
    add("期間", g.period);
    add("分野", g.field);
    add("条件", g.cond);
    add("地域", g.area ? g.area + "だけ" : "");
    add("申請できる人", g.who.map((id) => nodeName(id)).join("・"));
    add("出し手", funderName(g) + (CATS[g.cat] ? "（" + CATS[g.cat] + "）" : ""));
    add("概要", g.summary);
    add("タグ", tagsOf(g).map(tagLabel).join("・"));
    if (g.cautions && g.cautions.length) { lines.push("注意点:"); for (const c of g.cautions) lines.push("・" + c); }
    const ci = caseInfo(g);
    if (ci.cases.length || ci.stat || ci.trend) {
      lines.push("採択事例（" + ci.cases.length + " 件）:");
      if (ci.stat) lines.push("・採択の数: " + ci.stat.text + (ci.stat.url ? " " + ci.stat.url : ""));
      if (ci.trend) lines.push("・傾向: " + ci.trend);
      for (const c of ci.cases) lines.push("・" + caseLine(c) + (c.url ? " " + c.url : ""));
    }
    const src = (g.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
    if (src.length) {
      lines.push("公式のリンク:");
      for (const x of src) lines.push("・" + (x.title ? x.title + " " : "") + x.url + (x.retrieved ? "（" + x.retrieved + (x.checked === "search" ? " に検索の要約で確認" : " に確認") + "）" : ""));
    } else lines.push("※出典未確認。申請の前に公式で確認");
    return lines.join("\n");
  }

  // ── Markdown で書き出す（#191）──
  // 制度のカードの画面（ルート）と採択事例の画面を、いまの選別のまま Markdown の文にする。DOM に触らない
  // 文の中の Markdown の記号を、そのまま読める字にする（表の | と、強調・リンク・HTML の記号）
  function mdEsc(s) { return String(s == null ? "" : s).replace(/\r?\n/g, " ").replace(/([\\`*_\[\]<>|#])/g, "\\$1"); }
  function mdUrl(u) { return /^https:\/\//.test(u || "") ? "<" + String(u).replace(/[<>\s]/g, "") + ">" : ""; }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function stampText(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()) + " " + pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }
  // ファイルの名前: grants_routes_YYYYMMDD_HHMM.md・grants_cases_YYYYMMDD_HHMM.md
  function mdFileName(view, now) {
    const d = now || nowDate();
    return "grants_" + (view === "cases" ? "cases" : "routes") + "_" + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + "_" + pad2(d.getHours()) + pad2(d.getMinutes()) + ".md";
  }
  // いまの選別を人が読める文にする（f は filters() の形）
  function filterLabel(f) {
    const parts = ["立場 " + (f.who && f.who !== "all" ? nodeName(f.who) : "すべて"), "種類 " + (f.cat && f.cat !== "all" ? CATS[f.cat] || f.cat : "すべて")];
    if (f.area && f.area !== "all") parts.push("地域 " + (f.area === "national" ? "全国で申請できるものだけ" : f.area + "（全国 ＋ " + f.area + "）"));
    if (f.within && f.within !== "all") parts.push("締切 " + (WITHIN[f.within] || f.within + " 日以内"));
    if (f.age) parts.push("年齢 " + f.age + " 歳");
    if (f.tags && f.tags.length) parts.push("タグ " + f.tags.map(tagLabel).join("・"));
    if (f.showClosed) parts.push("締切済みも出す");
    return parts.join("／");
  }
  function mdHead(title, opts, now) {
    const d = data();
    return ["# 研究費ルート — " + title, "",
      "- 書き出した日時: " + stampText(now),
      "- データの時点: " + mdEsc(d.asof || "不明") + (d.origin ? "（" + mdEsc(d.origin) + "）" : ""),
      "- 選別: " + mdEsc(filterLabel(opts.filters || {})) + (opts.sort ? "／並べ方 " + (SORTS[opts.sort] || opts.sort) : ""),
      "", "> 申請の前に、必ず公式の公募要領で確かめてください。金額・期限・条件は公募の回ごとに変わります。「あと N 日」は書き出した日の日付で数えたものです。", ""];
  }
  // 制度のカード（ルート）の Markdown。list は画面に出している並び
  function grantsMarkdown(list, opts) {
    opts = opts || {};
    const now = opts.now || nowDate();
    const lines = mdHead("制度のカード（ルート）", opts, now);
    lines.push("制度: " + list.length + " 件", "");
    if (!list.length) { lines.push("この選別に合う制度はありません。"); return lines.join("\n") + "\n"; }
    lines.push("| # | 制度 | 道筋（申請できる人 → 出し手） | 金額 | 提出期限 | 状態 |", "|---:|---|---|---|---|---|");
    list.forEach((g, i) => {
      const s = status(g, now);
      lines.push("| " + (i + 1) + " | " + mdEsc(g.title) + " | " + mdEsc(g.who.map((id) => nodeName(id)).join("・") + " → " + funderName(g)) + " | " +
        mdEsc(amountLabel(g)) + " | " + mdEsc(g.anytime ? "随時" : dayText(g.deadline) || "未確認") + " | " + mdEsc(s.label) + " |");
    });
    list.forEach((g, i) => {
      const s = status(g, now);
      lines.push("", "## " + (i + 1) + ". " + mdEsc(g.title), "");
      const add = (k, v) => { if (v) lines.push("- **" + k + "**: " + mdEsc(v)); };
      add("道筋", g.who.map((id) => nodeName(id)).join("・") + " → " + funderName(g) + " → " + (g.short || g.title));
      add("金額", g.amount || amountLabel(g));
      add("提出期限", deadlineText(g) + (s.state === "anytime" || s.state === "unknown" ? "" : "｜" + s.label));
      add("公募の開始", dayText(g.opens));
      add("例年の時期", g.usual);
      add("期間", g.period);
      add("分野", g.field);
      add("条件", g.cond);
      add("地域", g.area ? g.area + "だけ" : "");
      add("種類", CATS[g.cat]);
      add("概要", g.summary);
      add("タグ", tagsOf(g).map(tagLabel).join("・"));
      if (g.cautions && g.cautions.length) { lines.push("- **注意点**:"); for (const c of g.cautions) lines.push("  - " + mdEsc(c)); }
      const ci = caseInfo(g);
      if (ci.cases.length || ci.stat || ci.trend) {
        lines.push("- **採択事例**: " + ci.cases.length + " 件" + (ci.cases.length ? "（中身は採択事例の書き出しに出す）" : ""));
        if (ci.stat) lines.push("  - 採択の数: " + mdEsc(ci.stat.text) + (ci.stat.url ? " " + mdUrl(ci.stat.url) : ""));
        if (ci.trend) lines.push("  - 傾向: " + mdEsc(ci.trend));
      }
      const src = (g.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
      if (src.length) {
        lines.push("- **公式のリンク**:");
        for (const x of src) lines.push("  - " + (x.title ? mdEsc(x.title) + " " : "") + mdUrl(x.url) + (x.retrieved ? "（" + mdEsc(x.retrieved) + (x.checked === "search" ? " に検索の要約で確認" : " に確認") + "）" : ""));
      } else lines.push("- ※出典未確認。申請の前に公式で確認");
    });
    return lines.join("\n") + "\n";
  }
  // 採択事例の Markdown。list は選別で出る制度（締切済みも含める）、kind は分類（"all" で全部）
  function casesMarkdown(list, kind, opts) {
    opts = opts || {};
    const now = opts.now || nowDate();
    const items = allCases(list, kind);
    const lines = mdHead("採択事例", opts, now);
    lines.push("- 分類: " + (kind && kind !== "all" && CASE_KINDS[kind] ? caseKindLabel(kind) : "すべて"),
      "", "採択事例: " + items.length + " 件（" + list.filter((g) => casesOf(g).length).length + " 制度の中から）。人の名前は載せていません（所属・会社・プロジェクトの名前と、採択者の種類だけ）。", "");
    if (!items.length) { lines.push("この選別で出る制度には、採択事例を載せていません。"); return lines.join("\n") + "\n"; }
    let cur = null;
    for (const x of items) {
      const c = x.c, g = x.g;
      if (c.kind !== cur) { cur = c.kind; lines.push("## " + mdEsc(caseKindLabel(cur)), ""); }
      lines.push("### " + (c.year ? "［" + mdEsc(c.year) + "］" : "") + mdEsc(c.title), "");
      if (c.org || c.who) lines.push("- **採択者**: " + mdEsc([c.org, c.who].filter(Boolean).join("・")));
      if (c.summary) lines.push("- **概要**: " + mdEsc(c.summary));
      lines.push("- **制度**: " + mdEsc(g.title) + "（" + mdEsc(funderName(g)) + "）");
      if (c.url) lines.push("- **出どころ**: " + mdUrl(c.url) + mdEsc(checkedNote(c)));
      lines.push("");
    }
    // 制度ごとの採択の数と傾向（画面では制度のカードの欄に出しているもの）
    const st2 = list.filter((g) => { const ci = caseInfo(g); return ci.stat || ci.trend; });
    if (st2.length) {
      lines.push("## 制度ごとの採択の数と傾向", "");
      for (const g of st2) {
        const ci = caseInfo(g);
        lines.push("- **" + mdEsc(g.title) + "**");
        if (ci.stat) lines.push("  - 採択の数: " + mdEsc(ci.stat.text) + (ci.stat.url ? " " + mdUrl(ci.stat.url) : "") + mdEsc(checkedNote(ci.stat)));
        if (ci.trend) lines.push("  - 傾向: " + mdEsc(ci.trend));
      }
    }
    return lines.join("\n").replace(/\n+$/, "") + "\n";
  }
  // いま出している画面（制度のカード・採択事例）の Markdown
  function currentMarkdown(now) {
    now = now || nowDate();
    const list = visible(now), f = filters();
    return st.view === "cases" ? casesMarkdown(list, st.caseKind, { now, filters: f, sort: st.sort }) : grantsMarkdown(list, { now, filters: f, sort: st.sort });
  }
  // 文を .md のファイルにして、この端末に保存する（外へは送らない）。書き出せなければ false
  function downloadText(text, name) {
    try {
      const U = window.URL, doc = window.document;
      if (!U || typeof U.createObjectURL !== "function" || typeof window.Blob !== "function" || !doc || !doc.createElement) return false;
      const url = U.createObjectURL(new window.Blob([text], { type: "text/markdown;charset=utf-8" }));
      const a = doc.createElement("a");
      a.href = url; a.download = name;
      doc.body.appendChild(a); a.click(); a.remove();
      window.setTimeout(() => U.revokeObjectURL(url), 1000);
      return true;
    } catch (e) { return false; }
  }
  // 「⬇ md で書き出す」（how が "copy" なら「📋 md をコピー」）→ Promise<文>
  function exportMd(how) {
    const now = nowDate();
    const text = currentMarkdown(now);
    const done = (ok) => { st.mdDone = { view: st.view, how: how === "copy" ? "copy" : "file", ok: !!ok }; draw(); return text; };
    if (how === "copy") return (CL.charge && CL.charge.copyText ? CL.charge.copyText(text) : Promise.resolve(false)).then(done);
    return Promise.resolve(done(downloadText(text, mdFileName(st.view, now))));
  }
  function mdBar() {
    const m = st.mdDone && st.mdDone.view === st.view ? st.mdDone : null;
    const what = st.view === "cases" ? "採択事例" : "制度のカード（ルート）";
    const lab = (how, idle, ok) => (m && m.how === how ? (m.ok ? ok : (how === "copy" ? "コピーできなかった" : "書き出せなかった")) : idle);
    return '<div class="gr-md" data-gr-part="md"><span class="meta">いまの選別の' + esc(what) + "を Markdown で:</span>" +
      '<button type="button" class="cr-copy" data-gr-md="file" title="いま出している' + esc(what) + 'を、Markdown のファイル（.md）にしてこの端末に保存する（外へは送らない）">' + lab("file", "⬇ md で書き出す", "✓ 書き出した") + "</button>" +
      '<button type="button" class="cr-copy" data-gr-md="copy" title="同じ Markdown の文をクリップボードへコピーする">' + lab("copy", "📋 md をコピー", "✓ コピーした") + "</button></div>";
  }

  // 地図に渡す道筋: 立場（選んでいればその立場だけ）→ 出し手 → 制度（箱の id は「@<id>」）
  function mapRoutes(list, who) {
    return list.map((g) => ({
      id: g.id,
      steps: [{ nodes: who && who !== "all" ? [who] : g.who.slice() }, { nodes: [g.funder] }, { nodes: ["@" + g.id] }]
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
    if (sel) { (st.who !== "all" ? [st.who] : sel.who).forEach((id) => { onNode[id] = true; }); onNode[sel.funder] = true; onNode["@" + sel.id] = true; }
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
      return '<path class="cr-edge' + (on ? " on" : sel ? " dim" : "") + '" d="' + dd + '" marker-end="url(#grArrow)"><title>' + esc(name(e.from) + " → " + name(e.to)) + "</title></path>";
    }).join("");
    const boxes = L.nodes.map((n) => {
      const p = pos[n.id], isGrant = n.id.charAt(0) === "@";
      const g = isGrant ? byId[n.id.slice(1)] : null;
      const kind = isGrant ? "grant" : (d.nodes[n.id] || {}).kind || "funder";
      const cls = "cr-node gr-k-" + kind + (sel ? (onNode[n.id] ? " on" : " dim") : "") + (kind === "who" && st.who === n.id ? " start" : "");
      const tip = isGrant ? g.title + "（" + amountLabel(g) + "・" + status(g, nowDate()).label + "）。押すと道筋を強める"
        : nodeName(n.id) + "（" + KINDS[kind] + "）" + (kind === "who" ? "。押すとこの立場で絞る" : "");
      const attr = isGrant ? ' data-gr-pick="' + esc(g.id) + '"' : kind === "who" ? ' data-gr-who="' + esc(n.id) + '"' : "";
      return '<g class="' + cls + '"' + attr + (attr ? ' tabindex="0" role="button"' : "") + "><title>" + esc(tip) + "</title>" +
        '<rect x="' + p.x + '" y="' + p.y + '" width="' + BOX_W + '" height="' + BOX_H + '" rx="8"/>' +
        '<text x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H / 2 + 4) + '" text-anchor="middle">' + esc(clip(isGrant ? g.short || g.title : nodeName(n.id, true), 11)) + "</text>" +
        (isGrant && sel === g ? '<text class="cr-rate" x="' + (p.x + BOX_W / 2) + '" y="' + (p.y + BOX_H + 13) + '" text-anchor="middle">' + esc(clip(amountLabel(g), 14)) + "</text>" : "") +
        "</g>";
    }).join("");
    return '<svg class="cr-map" data-gr-part="map" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="研究費ルートの地図">' +
      '<defs><marker id="grArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z"/></marker></defs>' +
      paths + boxes + "</svg>";
  }

  // 「全部コピー」のボタン（選んだ制度の欄と、選んだカードに出す。#131）
  function copyAllButton(g) {
    const done = st.copied && st.copied.id === g.id && st.copied.full;
    return '<button type="button" class="cr-copy gr-copyall" data-gr-copyall="' + esc(g.id) + '" title="この制度の文字の情報（金額・期限・条件・概要・注意点・公式のリンク）を全部コピーする">' +
      (done ? (st.copied.ok ? "✓ 全部コピーした" : "コピーできなかった") : "📋 全部コピー") + "</button>";
  }
  // 選んだ制度の欄（地図のすぐ下。#131）。文字の情報を全部、なぞって選べる文で出す
  function focusHtml(g, now) {
    return '<div class="gr-focus" data-gr-part="focus"><div class="gr-focus-head"><h4 class="gr-focus-title">選んだ制度: ' + esc(g.title) + "</h4>" +
      copyAllButton(g) + '<button type="button" class="cr-copy" data-gr-pick="' + esc(g.id) + '" title="選ぶのをやめる">× 閉じる</button></div>' +
      '<pre class="gr-focus-text" tabindex="0" aria-label="選んだ制度の文字の情報">' + esc(fullText(g, now)) + "</pre>" +
      '<p class="meta">文をなぞって選べば、要る所だけコピーできます。「全部コピー」は、上の文をそのままクリップボードへコピーします。</p></div>';
  }

  // 採択事例 1 件の箱（採択事例の画面と、制度のカードの中の欄に出す）。withGrant が真なら、どの制度の事例かも出す
  function caseItemHtml(c, g, withGrant) {
    const k = CASE_KINDS[c.kind];
    return '<li class="gr-case gr-ck-' + esc(c.kind) + '">' +
      '<div class="gr-case-head">' + (k ? '<span class="gr-case-kind">' + esc(k.icon + " " + k.label) + "</span>" : "") +
        (c.year ? '<span class="gr-case-year">' + esc(c.year) + "</span>" : "") + "</div>" +
      '<p class="gr-case-title">' + esc(c.title) + "</p>" +
      (c.org || c.who ? '<p class="gr-case-who">' + esc([c.org, c.who].filter(Boolean).join("・")) + "</p>" : "") +
      (c.summary ? '<p class="gr-case-sum">' + esc(c.summary) + "</p>" : "") +
      '<p class="gr-case-foot">' + (withGrant ? '<button type="button" class="gr-case-grant" data-gr-opengrant="' + esc(g.id) + '" title="この制度のカードを開く">' + esc(g.short || g.title) + " ›</button>" : "") +
        (c.url ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener noreferrer">出どころ</a><span class="gr-case-chk">' + esc(checkedNote(c)) + "</span>" : "") + "</p></li>";
  }
  // 制度のカードの中の「採択事例」の欄（畳んで出す）。採択の数・傾向・事例
  function casesDetails(g) {
    const ci = caseInfo(g);
    if (!ci.cases.length && !ci.stat && !ci.trend) return "";
    return '<details class="gr-cases"><summary>🏆 採択事例（' + ci.cases.length + " 件）</summary>" +
      (ci.stat ? '<p class="gr-case-stat">採択の数: ' + esc(ci.stat.text) + (ci.stat.url ? ' <a href="' + esc(ci.stat.url) + '" target="_blank" rel="noopener noreferrer">出どころ</a>' + esc(checkedNote(ci.stat)) : "") + "</p>" : "") +
      (ci.trend ? '<p class="gr-case-trend">傾向: ' + esc(ci.trend) + "</p>" : "") +
      (ci.cases.length ? '<ul class="gr-case-list">' + ci.cases.map((c) => caseItemHtml(c, g, false)).join("") + "</ul>" : "") + "</details>";
  }
  // 採択事例の画面（#139）: 今の選別で出る制度の採択事例を、分類ごとに見出しを付けて並べる。札で分類を絞る
  function casesViewHtml(list) {
    const counts = caseKindCounts(list);
    const total = Object.keys(counts).reduce((s, k) => s + counts[k], 0);
    if (st.caseKind !== "all" && !counts[st.caseKind]) st.caseKind = "all";
    const chips = '<button type="button" class="gr-tag' + (st.caseKind === "all" ? " on" : "") + '" data-gr-ckind="all" aria-pressed="' + (st.caseKind === "all") + '">すべて <span class="gr-n">' + total + "</span></button>" +
      Object.keys(CASE_KINDS).filter((k) => counts[k]).map((k) => '<button type="button" class="gr-tag' + (st.caseKind === k ? " on" : "") + '" data-gr-ckind="' + k + '" aria-pressed="' + (st.caseKind === k) + '">' +
        esc(caseKindLabel(k)) + ' <span class="gr-n">' + counts[k] + "</span></button>").join("");
    const items = allCases(list, st.caseKind);
    const withCases = list.filter((g) => casesOf(g).length).length;
    let body = "", cur = null;
    for (const x of items) {
      if (x.c.kind !== cur) {
        if (cur !== null) body += "</ul></section>";
        cur = x.c.kind;
        body += '<section class="gr-case-group"><h4 class="gr-case-gh">' + esc(caseKindLabel(cur)) + ' <span class="gr-n">' + (counts[cur] || 0) + " 件</span></h4><ul class=\"gr-case-list gr-case-grid\">";
      }
      body += caseItemHtml(x.c, x.g, true);
    }
    if (cur !== null) body += "</ul></section>";
    return '<div class="gr-casesview" data-gr-part="cases">' +
      '<p class="meta">上の選別（立場・種類・地域・締切・年齢・タグ）で出る制度の、実際に採択された課題・事業の例です。締切済みの制度の事例も出します。分類は、事例の中身を見て手で付けました。' +
        "人の名前は載せていません（所属・会社・プロジェクトの名前と、採択者の種類だけ）。採択の数と傾向は、各制度のカードの「🏆 採択事例」に出します。</p>" +
      '<div class="tr-filter"><div class="tr-frow"><span class="tr-fh">分類</span><span class="tr-chips">' + chips + "</span></div></div>" +
      '<h3 class="cr-h">採択事例（' + items.length + " 件。" + withCases + " 制度の中から）</h3>" +
      (items.length ? body : '<p class="meta">この選別で出る制度には、採択事例を載せていません。立場・種類などを「すべて」にしてみてください。</p>') + "</div>";
  }

  function cardHtml(g, i, now) {
    const s = status(g, now);
    const src = (g.sources || []).filter((x) => /^https:\/\//.test(x.url || ""));
    const copyDone = st.copied && st.copied.id === g.id && !st.copied.full;
    const fact = (k, v) => (v ? "<dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd>" : "");
    const tags = tagsOf(g);
    return '<li class="cr-card' + (st.selected === g.id ? " sel" : "") + (s.state === "closed" ? " ended" : "") + '" data-gr-grant="' + esc(g.id) + '">' +
      '<div class="cr-head"><span class="cr-rank">' + (i + 1) + '</span><span class="cr-big' + (typeof g.max === "number" ? "" : " none") + '">' + esc(amountLabel(g)) + "</span>" +
      '<h4 class="cr-title">' + esc(g.title) + "</h4>" +
      '<span class="cr-st gr-st-' + s.state + '">' + esc(s.label) + "</span>" +
      '<button type="button" class="cr-copy" data-gr-copy="' + esc(g.id) + '" title="チャットに貼る用の短い文をコピーする">' +
        (copyDone ? (st.copied.ok ? "✓ コピーした" : "コピーできなかった") : "📋 コピー") + "</button>" + (st.selected === g.id ? copyAllButton(g) : "") + "</div>" +
      '<ol class="cr-chain"><li><span class="cr-step">' + g.who.map((id) => esc(nodeName(id))).join(" ／ ") + '</span><span class="cr-how">申請できる人</span></li>' +
        '<li><span class="cr-step">' + esc(funderName(g)) + '</span><span class="cr-how">出し手（' + esc(CATS[g.cat] || "") + "）</span></li>" +
        '<li class="cr-end"><span class="cr-step">' + esc(g.short || g.title) + '</span><span class="cr-srate">' + esc(amountLabel(g)) + "</span></li></ol>" +
      (g.summary ? '<p class="gr-sum">' + esc(g.summary) + "</p>" : "") +
      (tags.length ? '<p class="gr-ctags">' + tags.map((t) => '<button type="button" class="cr-tag gr-ctag' + (st.tags.indexOf(t) >= 0 ? " on" : "") + '" data-gr-tag="' + esc(t) + '" title="押すとこのタグで絞る・外す">' + esc(tagLabel(t)) + "</button>").join("") + "</p>" : "") +
      '<dl class="cr-facts">' + fact("提出期限", deadlineText(g)) + fact("公募の開始", dayText(g.opens)) + fact("例年の時期", g.usual) +
        fact("金額", g.amount) + fact("期間", g.period) + fact("分野", g.field) + fact("条件", g.cond) + fact("地域", g.area ? g.area + "だけ" : "") + "</dl>" +
      (g.cautions && g.cautions.length ? '<details class="cr-caution"><summary>注意点（' + g.cautions.length + "）</summary><ul>" + g.cautions.map((c) => "<li>" + esc(c) + "</li>").join("") + "</ul></details>" : "") +
      casesDetails(g) +
      '<div class="cr-src"><span class="cr-src-h">公式のリンク</span>' + (src.length
        ? src.map((x) => '<a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' + esc(x.title || x.url) + "</a>" + (x.retrieved ? "（" + esc(x.retrieved) + (x.checked === "search" ? " に検索の要約で確認。ページは開いていない）" : " にページを開いて確認）") : "")).join("・")
        : '<span class="cr-src-miss">未登録（出典未確認）</span>') + "</div></li>";
  }

  function filters(over) {
    // 採択事例の画面では、締切済みの制度の事例も出す（採択の例は期限と関係なく役に立つ。#139）
    return Object.assign({ who: st.who, cat: st.cat, area: st.area, within: st.within, age: st.age, tags: st.tags, showClosed: st.showClosed || st.view === "cases" }, over || {});
  }
  function visible(now) { return sortGrants(filterGrants(data().grants, filters(), now), st.sort, now); }

  // タグの札の欄。数字は、タグのほかの選別を当てたあとで、そのタグを持つ制度の数。0 件の札は、選んでいるものだけ出す
  function tagsHtml(now) {
    const counts = tagCounts(filterGrants(data().grants, filters({ tags: [] }), now));
    const rows = Object.keys(TAG_GROUPS).map((grp) => {
      const chips = TAGS.filter((t) => t.group === grp && (counts[t.id] || st.tags.indexOf(t.id) >= 0)).map((t) => {
        const on = st.tags.indexOf(t.id) >= 0;
        return '<button type="button" class="gr-tag' + (on ? " on" : "") + '" data-gr-tag="' + t.id + '" aria-pressed="' + on + '">' + esc(t.label) + ' <span class="gr-n">' + (counts[t.id] || 0) + "</span></button>";
      }).join("");
      return chips ? '<div class="tr-frow"><span class="tr-fh">' + esc(TAG_GROUPS[grp]) + '</span><span class="tr-chips">' + chips + "</span></div>" : "";
    }).join("");
    return '<div class="tr-filter gr-tags" data-gr-part="tags"><h3 class="cr-h">タグ' +
      (st.tags.length ? ' <button type="button" class="gr-clear" data-gr-tagclear="1">選んだタグを外す（' + st.tags.length + "）</button>" : "") + "</h3>" +
      '<p class="meta">制度の中身（題・概要・分野・条件・金額・注意点）の文から、言葉の決まりで抜き出したタグです。押すと、そのタグを持つ制度だけにします（何個か押すと、全部を持つものだけ）。数字は、上の選別で出る制度のうち、そのタグを持つ件数。言葉で拾っているので、付きすぎ・付き漏れがあります。</p>' +
      (rows || '<p class="meta">この選別で出る制度がありません。</p>') + "</div>";
  }

  function html() {
    const d = data(), now = nowDate();
    const list = visible(now);
    if (st.selected && !list.some((g) => g.id === st.selected)) st.selected = null;
    const hidden = st.showClosed ? 0 : filterGrants(d.grants, filters({ showClosed: true }), now).length - list.length;
    const closed = list.filter((g) => status(g, now).state === "closed").length;
    const ns = nowSummary(d.grants, now);
    const shown = list.slice(0, MAP_MAX);
    const picked = st.selected ? list.find((g) => g.id === st.selected) : null;
    const areas = areaChoices(d);
    // 切り替えのボタンに出す数: 制度のカードは「締切済みも出す」に従い、採択事例は締切済みの制度の分も数える
    const nGrants = st.view === "cases" ? filterGrants(d.grants, filters({ showClosed: st.showClosed }), now).length : list.length;
    const nCases = allCases(filterGrants(d.grants, filters({ showClosed: true }), now)).length;
    const opt = (v, label, cur) => '<option value="' + esc(v) + '"' + (String(cur) === String(v) ? " selected" : "") + ">" + esc(label) + "</option>";
    return '<div class="cr gr">' +
      '<p class="cr-intro">補助金・研究費・助成（制度）を、「申請できる人 → 出し手 → 制度」の道筋で並べます。金額・申請書の提出期限・概要・公式のリンクを、制度ごとのカードに出します。はじめは、いま申請できる制度だけを出します。立場・種類・地域・締切・年齢とタグで、要る制度だけに絞れます。「🏆 採択事例」に切り替えると、絞った制度で実際に採択された課題・事業の例を、分類ごとに見られます。</p>' +
      '<p class="gr-now" data-gr-part="now"><strong>いま申請できる制度: ' + ns.total + " 件</strong>（締切のあるもの " + ns.dated + " 件" +
        (ns.soon ? "・うち 14 日以内 " + ns.soon + " 件" : "") + (ns.upcoming ? "・うち公募前 " + ns.upcoming + " 件" : "") + "、随時 " + ns.anytime + " 件。全 " + d.grants.length + " 件の中で）</p>" +
      '<p class="caution"><strong>申請の前に、必ず公式の公募要領で確かめてください。</strong>値は' + esc(d.origin || "調べた時点の公式のページ") + "です（" + esc(d.asof || "") + " 時点）。" +
      "金額・期限・申請できる条件は公募の回ごとに変わり、期限は延びる・早まることがあります。大学などでは、所属機関の中の締切がこれより早いのがふつうです。" +
      "「あと N 日」は、この端末の日付と日本の日付の期限を比べただけで、時刻は見ていません。この一覧は代表的な制度を選んだもので、全部ではありません。</p>" +
      '<div class="cr-controls">' +
        '<label>立場 <select data-gr="who">' + opt("all", "すべて", st.who) + whoChoices(d).map((id) => opt(id, nodeName(id), st.who)).join("") + "</select></label>" +
        '<label>種類 <select data-gr="cat">' + opt("all", "すべて", st.cat) + Object.keys(CATS).filter((c) => d.grants.some((g) => g.cat === c)).map((c) => opt(c, CATS[c], st.cat)).join("") + "</select></label>" +
        '<label>地域 <select data-gr="area" title="都道府県を選ぶと、全国で申請できる制度 ＋ その都道府県の制度だけを出す">' + opt("all", "すべて", st.area) + opt("national", "全国で申請できるものだけ", st.area) +
          areas.map((a) => opt(a, a + "（全国 ＋ " + a + "）", st.area)).join("") + "</select></label>" +
        '<label>締切 <select data-gr="within">' + Object.keys(WITHIN).sort((a, b) => (a === "all" ? -1 : b === "all" ? 1 : a - b)).map((k) => opt(k, WITHIN[k], st.within)).join("") + "</select></label>" +
        '<label title="入れた歳では申請できない制度（年齢の上限のある制度）を隠す。基準の日は制度ごとに違うので目安">年齢 <input type="number" class="gr-age" data-gr="age" min="15" max="99" inputmode="numeric" placeholder="歳" value="' + esc(st.age) + '"></label>' +
      "</div>" +
      '<div class="cr-controls">' +
        '<span class="cr-sorts" role="group" aria-label="並べ方">' + Object.keys(SORTS).map((k) =>
          '<button type="button" data-gr-sort="' + k + '" class="' + (st.sort === k ? "on" : "") + '" aria-pressed="' + (st.sort === k) + '">' + esc(SORTS[k]) + "</button>").join("") + "</span>" +
        (st.view === "cases" ? "" : '<label><input type="checkbox" data-gr="showClosed"' + (st.showClosed ? " checked" : "") + "> 締切済みも出す</label>") +
      "</div>" +
      tagsHtml(now) +
      '<div class="gr-views" role="group" aria-label="出すもの">' + Object.keys(VIEWS).map((k) =>
        '<button type="button" data-gr-view="' + k + '" class="' + (st.view === k ? "on" : "") + '" aria-pressed="' + (st.view === k) + '">' +
        (k === "cases" ? "🏆 " : "📋 ") + esc(VIEWS[k]) + ' <span class="gr-n">' + (k === "cases" ? nCases + " 件" : nGrants + " 件") + "</span></button>").join("") + "</div>" +
      mdBar() +
      (st.view === "cases" ? casesViewHtml(list) : grantsPart(list, shown, picked, closed, hidden, now)) +
      "</div>";
  }

  // 制度のカードの画面（ルートマップ・選んだ制度の欄・カードの一覧）
  function grantsPart(list, shown, picked, closed, hidden, now) {
    return '<h3 class="cr-h">ルートマップ' + (st.who !== "all" ? "（" + esc(nodeName(st.who)) + "）" : "") + "</h3>" +
      '<div class="cr-map-wrap">' + mapSvg(shown) + "</div>" +
      '<p class="meta">左から、申請できる人 → 出し手 → 制度。' + (list.length > shown.length ? "地図に描くのは、下の一覧の上から " + shown.length + " 件です（絞ると入れ替わります）。" : "") +
        "立場の箱を押すとその立場で絞り、制度の箱を押すと、その道筋が太くなり、すぐ下にその制度の文字の情報が出ます（なぞって選ぶ・全部コピー）。下のカードを押すと、そのカードを選んで道筋を太くします（画面は動きません。カードの文をそのまま選んでコピーでき、カードにも「全部コピー」が出ます）。選んだカードの中は、押しても外れません。外すときは、カードの見出しの行を押します。箱の色: " +
        Object.keys(KINDS).map((k) => '<span class="cr-key gr-k-' + k + '">' + esc(KINDS[k]) + "</span>").join(" ") + "</p>" +
      // 選んだ制度の欄は、地図の箱・採択事例から選んだときだけ出す。カードから選んだときは出さない
      // （カードの上に欄が入ると、カードがずれて画面が動く。カードの文はそのまま選んでコピーできる。#162）
      (picked && !st.byCard ? focusHtml(picked, now) : "") +
      '<h3 class="cr-h">制度（' + list.length + " 件" + (closed ? "・うち締切済み " + closed + " 件" : "") + (hidden > 0 ? "。締切済みの " + hidden + " 件は隠している" : "") + "）</h3>" +
      (list.length ? '<ol class="cr-list">' + list.map((g, i) => cardHtml(g, i, now)).join("") + "</ol>"
        : '<p class="meta">この条件に合う制度はありません。' + (hidden > 0 ? "締切済みなら " + hidden + " 件あります（「締切済みも出す」）。" : "") + "立場・種類・地域・締切を「すべて」にするか、年齢・タグを外してください。</p>");
  }

  // 「✓ 書き出した」は書き出した直後の 1 回だけ出す（選別を変えたあとに残すと、いまの選別を書き出したように見える）
  function draw() { if (st.el) st.el.innerHTML = html(); st.mdDone = null; }
  function setWho(id) { const n = data().nodes[id]; st.who = n && n.kind === "who" ? id : "all"; draw(); }
  function setCat(id) { st.cat = CATS[id] ? id : "all"; draw(); }
  function setArea(a) { st.area = a === "national" || areaChoices().indexOf(a) >= 0 ? a : "all"; draw(); }
  function setWithin(k) { st.within = WITHIN[k] && k !== "all" ? String(k) : "all"; draw(); }
  // 年齢（15〜99 の整数。ほかは空＝年齢で絞らない）
  function setAge(v) { const n = Math.floor(+v); st.age = v !== "" && v != null && n >= 15 && n <= 99 ? String(n) : ""; draw(); }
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
  // 出すものを切り替える（制度のカード・採択事例。#139）
  function setView(k) { st.view = VIEWS[k] ? k : "grants"; draw(); }
  function setCaseKind(k) { st.caseKind = CASE_KINDS[k] ? k : "all"; draw(); }
  // 採択事例から、その制度のカードを開く（制度のカードの画面にして選ぶ。締切済みの制度なら「締切済みも出す」を入れる）
  function openGrant(id) {
    const g = data().grants.find((x) => x.id === id);
    if (!g) return;
    st.view = "grants";
    if (status(g, nowDate()).state === "closed") st.showClosed = true;
    st.selected = id;
    st.byCard = false;
    draw();
    try {
      const el = st.el && st.el.querySelector ? st.el.querySelector('[data-gr-part="focus"]') : null;
      if (el && el.scrollIntoView) el.scrollIntoView({ block: "start", behavior: "smooth" });
    } catch (e) { /* 動かなくても選んだままにする */ }
  }
  // その制度の短い文をコピーする → Promise<文 | null>。写すのは charge.js の copyText
  // full が真なら、文字の情報を全部（fullText。#131）
  function copyGrant(id, full) {
    const g = data().grants.find((x) => x.id === id);
    if (!g) return Promise.resolve(null);
    const text = full ? fullText(g) : grantText(g);
    const copy = CL.charge && CL.charge.copyText ? CL.charge.copyText(text) : Promise.resolve(false);
    return copy.then((ok) => { st.copied = { id, ok, full: !!full }; draw(); return text; });
  }
  // この画面の中の文を、いまなぞって選んでいるか（#131）。選んでいる間はカードを押した扱いにしない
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
    return "立場 " + st.who + " 種類 " + st.cat + " 並べ方 " + st.sort + (st.area !== "all" ? " 地域 " + st.area : "") + (st.within !== "all" ? " 締切 " + st.within + " 日以内" : "") +
      (st.age ? " 年齢 " + st.age : "") + (st.tags.length ? " タグ " + st.tags.join(",") : "") + (st.showClosed ? " 締切済みも" : "") + (st.selected ? " " + st.selected : "") +
      (st.view === "cases" ? " 採択事例" + (st.caseKind !== "all" ? " " + st.caseKind : "") : "");
  }

  function onClick(e) {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const all = t.closest("[data-gr-copyall]");
    if (all) { copyGrant(all.getAttribute("data-gr-copyall"), true); return; }
    const cp = t.closest("[data-gr-copy]");
    if (cp) { copyGrant(cp.getAttribute("data-gr-copy")); return; }
    const mdb = t.closest("[data-gr-md]");
    if (mdb) { exportMd(mdb.getAttribute("data-gr-md")); return; }
    const vw = t.closest("[data-gr-view]");
    if (vw) { setView(vw.getAttribute("data-gr-view")); return; }
    const ck = t.closest("[data-gr-ckind]");
    if (ck) { setCaseKind(ck.getAttribute("data-gr-ckind")); return; }
    const og = t.closest("[data-gr-opengrant]");
    if (og) { openGrant(og.getAttribute("data-gr-opengrant")); return; }
    const so = t.closest("[data-gr-sort]");
    if (so) { setSort(so.getAttribute("data-gr-sort")); return; }
    if (t.closest("[data-gr-tagclear]")) { clearTags(); return; }
    const tag = t.closest("[data-gr-tag]");
    if (tag) { toggleTag(tag.getAttribute("data-gr-tag")); return; }
    const who = t.closest("[data-gr-who]");
    if (who) { const id = who.getAttribute("data-gr-who"); setWho(st.who === id ? "all" : id); return; }
    const pick = t.closest("[data-gr-pick]");
    if (pick) { select(pick.getAttribute("data-gr-pick")); return; }
    if (t.closest("summary, a, select, input, label")) return;
    const card = t.closest("[data-gr-grant]");
    if (!card || selecting()) return;
    pickCard(e, t, card.getAttribute("data-gr-grant"));
  }
  // カードを押した（#162）: 2 回目のクリック・選んだカードの中では選びを変えず、描き直してもカードを同じ高さに置く
  function pickCard(e, t, id) {
    const C = CL.charge || {};
    const act = C.cardAction ? C.cardAction(e, t, st.selected === id) : "pick";
    if (!act) return;
    const run = () => { st.selected = act === "pick" ? id : null; st.byCard = act === "pick"; draw(); };
    if (C.keepPlace) C.keepPlace(st.el, '[data-gr-grant="' + String(id).replace(/["\\]/g, "\\$&") + '"]', run); else run();
  }
  function onChange(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const k = t.getAttribute("data-gr");
    if (k === "who") setWho(t.value);
    else if (k === "cat") setCat(t.value);
    else if (k === "area") setArea(t.value);
    else if (k === "within") setWithin(t.value);
    else if (k === "age") setAge(t.value);
    else if (k === "showClosed") setShowClosed(t.checked);
  }
  function onKey(e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const g = e.target && e.target.closest ? e.target.closest("[data-gr-who], [data-gr-pick]") : null;
    if (!g) return;
    if (e.preventDefault) e.preventDefault();
    if (g.getAttribute("data-gr-who")) { const id = g.getAttribute("data-gr-who"); setWho(st.who === id ? "all" : id); }
    else select(g.getAttribute("data-gr-pick"));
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

  CL.grants = { mount, unmount, html, state: () => st, summary, setWho, setCat, setArea, setWithin, setAge, setSort, setShowClosed, toggleTag, clearTags, select, copyGrant,
    setView, setCaseKind, openGrant,
    grantsMarkdown, casesMarkdown, currentMarkdown, exportMd, mdFileName, mdEsc, filterLabel,
    grantText, fullText, deadlineText, amountLabel, status, canApply, tagText, tagsOf, tagLabel, tagCounts, nowSummary, sortGrants, filterGrants, whoChoices, areaChoices, mapRoutes,
    caseInfo, casesOf, allCases, caseKindCounts, caseLine, caseKindLabel,
    yenShort, parseDay, nodeName, KINDS, CATS, SORTS, WITHIN, TAGS, TAG_GROUPS, CASE_KINDS, VIEWS, MAP_MAX, SOON };
})(window);
