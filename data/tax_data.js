// app「税金ルート」のデータ（Issue #128）。手で足す（外から自動で取り込まない。通信しない）。
// 税金を減らす制度（控除・非課税）と、もらえるお金（給付金・手当・補助金・助成金）を、使える人 → 窓口 → 制度 の道筋で持つ。
// 2026-12-08 に Web 検索と公式のページ（国税庁・財務省・総務省・金融庁・厚生労働省・こども家庭庁・国土交通省 など）で調べた。
// 2026-12-25（#200）: 令和 9 年度の与党の大綱（2026-12-18）で変わる制度と、年末に変わる補助金だけを見直した（全部は開き直していない）。
// ページを開いて額と期限を読んだものと、検索の要約でしか確かめていないもの（sources の checked: "search"）がある。画面にもそう出す。
// 代表的な制度を選んだもので、全部ではない。年・年度が変わったら、額・期限（deadline）・対象の年（call）・retrieved を直す。
//
// 形:
//   asof: 調べた日。origin: 画面の注意の帯に出す、値の出どころの一言
//   nodes: { <id>: { name, short（地図の箱に出す短い名前。無ければ name）, kind } }   kind: who（使える人）| office（窓口＝手続きをする所）
//   items: [{
//     id, title（制度の名前）, short（地図の箱とカードの道筋に出す短い名前。無ければ title）,
//     who: [<who の id>, …]（1〜3 個）, office: <office の id>, org: 窓口の具体の名前（office がまとめた箱のとき。無くてよい）,
//     cat: koujo（税金を減らす）| hikazei（貯める・増やす・贈る。非課税・掛金の控除・割引）| toushi（投資・暗号資産の税の決まり）|
//          kyufu（もらえるお金）| hojo（補助金）| jigyo（事業者の節税・助成金）,
//     amount: お得の額の、公式の書き方に沿った文,
//     max: 上限の額（円の数。公式に上限があるときだけ。無ければ null）, maxKind: その額の種類（max があるときは必ず書く）
//          "控除"（所得から引く額・損金）| "税額控除"（税額から引く額）| "非課税枠" | "給付" | "補助",
//     amountShort: max が null のときにカードの頭に出す短い額（無くてよい）,
//     cond: 使える条件, ageMin・ageMax: 使えるいちばん下・上の歳（「65 歳未満」は ageMax 64。年齢の条件が無ければ書かない。書くなら cond にも書く）,
//     area: その都道府県の人だけが使えるときの都道府県の名前（書かなければ全国）,
//     ※ タグはここに書かない。src/tax.js が題・概要・条件・額・手続き・注意点の文から抜き出す（TAGS）。
//     call: 対象の年・年度, opens: 受付・施行の開始日 "YYYY-MM-DD"（無くてよい。先の日なら「受付前」「これから」と出る）,
//     deadline: いま直近の期限 "YYYY-MM-DD"（日本の日付。手続きの期限か、制度の適用期限。どちらかは deadlineNote に書く。分からなければ null）,
//     time: 期限の時刻の書き方（無くてよい）, anytime: true（決まった期限が無い。deadline は書かない）, deadlineNote: 期限の補足,
//     pending: true（決まった改正で、始まる日がまだ決まっていない。「これから（始まる日は未定）」と出る。opens・deadline は書かない）,
//     usual: 毎年の時期, summary: 概要, how: 手続きの仕方, cautions: [注意点・改正の文],
//     sources: [{ url（公式のページ。https）, title, retrieved: "YYYY-MM-DD", checked: "search"（検索の要約で確かめた。ページを開いて読んだなら書かない） }]
//   }]
//   ※ URL を書くなら sources の src("…") の 1 つ目の値だけにする（コメントにも書かない）。リンクとして持つだけで、通信しない。
//     src(url, title, search) は { url, title, retrieved: 調べた日, checked: search なら "search" } を作る。
(function (window) {
  const D = "2026-12-08";
  const D2 = "2026-12-25";   // 令和 9 年度の与党の大綱と、年末に変わる物を開き直した日（Issue #200）
  const src = (url, title, search, day) => (search ? { url: url, title: title, retrieved: day || D, checked: "search" } : { url: url, title: title, retrieved: day || D });
  // 令和 9 年度の与党の大綱（2026-12-18 決定。PDF の本文を読んだ）。法律はまだで、2027 年の国会で成立して決まる
  const TAIKOU9 = () => src("https://storage.jimin.jp/pdf/news/policy/214884_1.pdf", "自由民主党・日本維新の会 令和 9 年度税制改正大綱（2026-12-18）", false, D2);
  const TAIKOU9_NOTE = "（令和 9 年度の与党の大綱。法律が成立して決まる）";
  const TAIKOU =() => src("https://www.mof.go.jp/tax_policy/tax_reform/outline/fy2026/08taikou_01.htm", "財務省 令和 8 年度税制改正の大綱（個人所得課税）");
  const NENCHO = () => src("https://www.nta.go.jp/publication/pamph/gensen/nencho2026/pdf/102.pdf", "国税庁 令和 8 年分 年末調整のしかた「昨年と比べて変わった点」");
  const NENCHO_NOTE = "年末調整の書類の締切は勤務先が決める（多くは 11〜12 月）。間に合わなければ、2027-03-15 までの確定申告で受けられる";
  const KANPU_NOTE = "確定申告の期限。税金が戻るだけの還付申告なら 2027-01-01 から 2031-12-31 まで出せる";
  window.CRYPTO_LAB_TAX = {
    asof: D,
    origin: "2026-12-08 に各制度の公式のページと Web 検索で調べ、2026-12-25 に令和 9 年度の与党の税制改正大綱と、年末に変わる補助金だけを見直したもの（大綱の中身は法律が成立して決まる。ページを開かず、検索の要約だけで確かめた制度は、カードのリンクの横にそう書いてあります）",
    nodes: {
      any: { name: "税金を納めている人（だれでも）", short: "だれでも", kind: "who" },
      emp: { name: "会社員・公務員（給与の人）", short: "会社員・公務員", kind: "who" },
      solo: { name: "個人事業主・フリーランス", short: "個人事業主", kind: "who" },
      family: { name: "子育て世帯", kind: "who" },
      home: { name: "家・車を買う・直す人", short: "家・車を買う人", kind: "who" },
      invest: { name: "投資・資産づくりをする人", short: "投資する人", kind: "who" },
      crypto: { name: "暗号資産を持つ人", kind: "who" },
      learn: { name: "学ぶ・転職する・休む人", short: "学ぶ・休む人", kind: "who" },
      corp: { name: "中小企業（法人）・人を雇う事業者", short: "中小企業・雇う人", kind: "who" },
      zeimu: { name: "税務署（確定申告・e-Tax）", short: "税務署（申告）", kind: "office" },
      kaisha: { name: "勤務先（年末調整・会社経由）", short: "勤務先", kind: "office" },
      shiku: { name: "市区町村・都道府県", short: "市区町村", kind: "office" },
      kinyu: { name: "金融機関（証券会社・銀行・取引所）", short: "金融機関", kind: "office" },
      kenpo: { name: "健康保険（協会けんぽ・健保組合・国保）", short: "健康保険", kind: "office" },
      hello: { name: "ハローワーク・労働局", short: "ハローワーク", kind: "office" },
      jimu: { name: "国の補助金の事務局（販売・工事の事業者経由）", short: "補助金の事務局", kind: "office" },
      kyosai: { name: "中小機構（共済）", kind: "office" },
      nenkin: { name: "年金事務所・国民年金基金", short: "年金の窓口", kind: "office" },
      gakko: { name: "学校・都道府県", kind: "office" }
    },
    items: [
      // ── 税金を減らす（所得控除・税額控除） ──
      {
        id: "kakutei_shinkoku", title: "確定申告と還付申告（2026 年分）", short: "確定申告・還付申告",
        who: ["any"], office: "zeimu", cat: "koujo",
        amount: "払いすぎた所得税が戻る。還付申告は、その年の翌年 1 月 1 日から 5 年間出せる", max: null, amountShort: "払いすぎが戻る",
        cond: "2026 年 1〜12 月の所得がある人。年末調整で引けない控除（医療費・寄附金など）を使う人",
        call: "2026 年分〔令和 8 年分〕", opens: "2027-02-16", deadline: "2027-03-15",
        deadlineNote: "申告と納付の期限。還付申告は 2027-01-01 から 2031-12-31 まで出せる", usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "1 年分の所得と税額を自分で計算して申告する。税金が戻るだけの還付申告は、申告の期間と関係なく 5 年間出せる。",
        how: "確定申告書を e-Tax か所轄の税務署へ出す。",
        cautions: ["2021 年分の還付申告は 2026-12-31 が最後（「翌年 1 月 1 日から 5 年間」からの計算）", "青色申告特別控除など、期限内の申告が条件の特例は 3 月 15 日までに出す"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2024.htm", "国税庁 No.2024 確定申告"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2030.htm", "国税庁 No.2030 還付申告")]
      },
      {
        id: "kiso_kyuyo_kojo", title: "基礎控除・給与所得控除の引上げと年末調整（2026 年分）", short: "基礎控除・年収の壁",
        who: ["any", "emp"], office: "kaisha", cat: "koujo",
        amount: "基礎控除は合計所得 489 万円以下で 104 万円、489 万円超 655 万円以下で 67 万円、655 万円超 2,350 万円以下で 62 万円。給与所得控除の最低額は 74 万円",
        max: 1040000, maxKind: "控除",
        cond: "基礎控除は合計所得 2,500 万円以下の人（2,350 万円超は 48・32・16 万円と減る）。給与所得控除 74 万円は給与収入 220 万円以下",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: NENCHO_NOTE, usual: "毎年 11〜12 月（年末調整）",
        summary: "令和 8 年度改正で基礎控除と給与所得控除の最低額が上がり、給与だけの人は年収 178 万円（74 万円 ＋ 104 万円）まで所得税がかからない。2026 年 12 月の年末調整で 1 年分をまとめて精算する。",
        how: "扶養控除等申告書、基礎控除・配偶者控除等・特定親族特別控除の申告書、保険料控除申告書などを勤務先へ出す（年末調整）。",
        cautions: [
          "改正は 2026-12-01 施行で 2026 年分から使う。11 月までの毎月の天引きは変わらず、12 月の年末調整で精算する",
          "104 万円・67 万円は 2026・2027 年分の特例の額。2028 年分以後は、合計所得 132 万円以下が 99 万円、それより上は 62 万円",
          "給与所得控除の最低 74 万円も 2026・2027 年分の額。2028 年分以後は 69 万円",
          "所得の線が 62 万円に上がって新しく扶養に入る親族がいる人は、扶養控除等（異動）申告書を出す",
          "住民税は別の決まり。給与所得控除 74 万円は令和 9 年度分の住民税から"
        ],
        sources: [NENCHO(), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1199.htm", "国税庁 No.1199 基礎控除"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1410.htm", "国税庁 No.1410 給与所得控除"), TAIKOU()]
      },
      {
        id: "tokutei_shinzoku_kojo", title: "特定親族特別控除（19〜22 歳の子など）", short: "特定親族特別控除",
        who: ["family", "emp"], office: "kaisha", cat: "koujo",
        amount: "19〜22 歳の子などの合計所得が 62 万円超 123 万円以下のとき、所得から 63 万〜3 万円を引く（85 万円以下なら 63 万円）", max: 630000, maxKind: "控除",
        cond: "12 月 31 日に 19 歳以上 23 歳未満で、生計を一にする配偶者以外の親族がいる人。その親族の合計所得が 62 万円超 123 万円以下（給与だけなら年収 136 万円超 197 万円以下）",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: NENCHO_NOTE, usual: "毎年 11〜12 月（年末調整）か 2〜3 月（確定申告）",
        summary: "大学生年代の子がアルバイトで扶養の線を超えても、親が段階的に控除を受けられる。",
        how: "特定親族特別控除申告書を勤務先へ出すか、確定申告書に書く。",
        cautions: [
          "2026 年分から所得の下の線が 58 万円超から 62 万円超に、給与収入の上の線が 188 万円から 197 万円に変わった",
          "子の合計所得が 62 万円以下なら、特定扶養親族として扶養控除 63 万円になる",
          "控除額は 85 万円超から 61・51・41・31・21・11・6・3 万円と下がる",
          "子の社会保険の扶養は別の決まり"
        ],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1177.htm", "国税庁 No.1177 特定親族特別控除"), NENCHO()]
      },
      {
        id: "haigusha_kojo", title: "配偶者控除・配偶者特別控除", short: "配偶者控除",
        who: ["any", "emp"], office: "kaisha", cat: "koujo",
        amount: "配偶者控除は所得から最高 38 万円（70 歳以上の配偶者は 48 万円）。配偶者特別控除は最高 38 万円から 3 万円まで段階的に引く", max: 480000, maxKind: "控除",
        cond: "本人の合計所得 1,000 万円以下。配偶者控除は配偶者の合計所得 62 万円以下（給与だけなら年収 136 万円以下）。配偶者特別控除は 62 万円超 133 万円以下（年収 136 万円超 207 万円以下）",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: NENCHO_NOTE, usual: "毎年 11〜12 月（年末調整）か 2〜3 月（確定申告）",
        summary: "配偶者の所得が少ないとき、本人の所得から引ける。配偶者の所得が線を超えても、配偶者特別控除で段階的に減る。",
        how: "配偶者控除等申告書を勤務先へ出すか、確定申告書に書く。",
        cautions: [
          "2026 年分から配偶者の所得の線が 58 万円から 62 万円に上がった（給与収入で 123 万円から 136 万円）",
          "本人の合計所得が 900 万円を超えると控除額は 26 万円・13 万円に減り、1,000 万円を超えると使えない",
          "配偶者特別控除が満額 38 万円なのは、配偶者の合計所得 95 万円以下まで",
          "内縁の関係は対象にならない"
        ],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1191.htm", "国税庁 No.1191 配偶者控除"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1195.htm", "国税庁 No.1195 配偶者特別控除"), NENCHO()]
      },
      {
        id: "fuyo_hitorioya_shogaisha", title: "扶養控除・ひとり親控除・障害者控除", short: "扶養・ひとり親など",
        who: ["family", "any"], office: "kaisha", cat: "koujo",
        amount: "扶養控除は 1 人 38 万円（19〜22 歳は 63 万円、70 歳以上は 48 万円、同居の老親は 58 万円）。ひとり親控除は 35 万円。障害者控除は 27 万円（特別障害者 40 万円、同居特別障害者 75 万円）",
        max: null, amountShort: "1 人 38 万円〜",
        cond: "扶養親族は 12 月 31 日に 16 歳以上で、合計所得 62 万円以下（給与だけなら年収 136 万円以下）。ひとり親は本人の合計所得 500 万円以下",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: NENCHO_NOTE, usual: "毎年 11〜12 月（年末調整）か 2〜3 月（確定申告）",
        summary: "養っている家族がいる人、ひとりで子を育てる人、本人や家族に障害がある人は、所得から決まった額を引ける。",
        how: "扶養控除等申告書を勤務先へ出すか、確定申告書に書く。",
        cautions: [
          "高校生年代（16〜18 歳）の扶養控除は 38 万円のまま（令和 8 年度改正の大綱に見直しの記述は無かった）",
          "2026 年分から扶養親族の所得の線が 58 万円から 62 万円に上がった（給与収入で 123 万円から 136 万円）",
          "ひとり親控除は 2027 年分から 38 万円に上がる。2026 年分は 35 万円",
          "16 歳未満の子は扶養控除が無いが、障害者控除は使える"
        ],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1180.htm", "国税庁 No.1180 扶養控除"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1171.htm", "国税庁 No.1171 ひとり親控除"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1160.htm", "国税庁 No.1160 障害者控除"), TAIKOU()]
      },
      {
        id: "iryohi_kojo", title: "医療費控除", short: "医療費控除",
        who: ["any"], office: "zeimu", cat: "koujo",
        amount: "（払った医療費 − 保険金などで補われた額）− 10 万円を所得から引く。最高 200 万円", max: 2000000, maxKind: "控除",
        cond: "本人か生計を一にする家族のために、2026 年 1〜12 月に払った医療費。総所得金額等が 200 万円未満の人は、10 万円の代わりにその 5%",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: KANPU_NOTE + "。対象は 2026-12-31 までに払った分", usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "1 年間に払った医療費が多いとき、所得から引ける。年末調整では引けない。",
        how: "医療費控除の明細書を付けた確定申告書を税務署へ出す。",
        cautions: ["未払いの医療費は、実際に払った年の分になる", "高額療養費・出産育児一時金・入院給付金などは差し引く", "領収書は出さなくてよいが、申告の期限から 5 年間は手元に残す", "セルフメディケーション税制とは、どちらか一方を選ぶ"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1120.htm", "国税庁 No.1120 医療費を支払ったとき（医療費控除）")]
      },
      {
        id: "self_medication", title: "セルフメディケーション税制（医療費控除の特例）", short: "セルフメディケーション",
        who: ["any"], office: "zeimu", cat: "koujo",
        amount: "対象の市販薬の購入額のうち 12,000 円を超えた分を所得から引く。最高 88,000 円", max: 88000, maxKind: "控除",
        cond: "その年に健康診断・予防接種・がん検診などを本人が受けていること。対象の表示がある医薬品を買ったこと",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: KANPU_NOTE + "。対象は 2026-12-31 までに買った分", usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "対象の市販薬を年 12,000 円より多く買った人が使える、医療費控除の特例。ふつうの医療費控除とどちらかを選ぶ。",
        how: "セルフメディケーション税制の明細書を付けた確定申告書を税務署へ出す。",
        cautions: [
          "令和 8 年度改正で、スイッチ OTC 医薬品の分は期限が無くなり、それ以外の医薬品の分は 5 年延長された（延長後の終わりの日は未確認）",
          "2027 年分（2027-01-01 以後の購入）から対象が変わる。消化器官用薬・一部の鎮咳去痰薬・OTC 検査薬などが加わり、痩身・美容目的に使われるおそれのある薬は外れる",
          "一度選ぶと、あとからふつうの医療費控除へ変えられない", "健診などの費用そのものは対象にならない"
        ],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1129.htm", "国税庁 No.1129 特定一般用医薬品等購入費を支払ったとき"), src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000124853.html", "厚生労働省 セルフメディケーション税制について"), TAIKOU()]
      },
      {
        id: "furusato_nozei", title: "ふるさと納税", short: "ふるさと納税",
        who: ["any"], office: "shiku", org: "寄附先の自治体（ワンストップ特例）か税務署（確定申告）", cat: "koujo",
        amount: "寄附額から 2,000 円を引いた額が、所得税と住民税から引かれる（全額が引かれる寄附の上限は所得と家族で決まる）", max: null, amountShort: "自己負担 2,000 円",
        cond: "住民税の所得割を納めている人。特例の控除は住民税所得割の 2 割まで。ワンストップ特例は、確定申告が要らない給与所得者などで寄附先が 5 団体以内",
        call: "2026 年分の寄附", deadline: "2026-12-31",
        deadlineNote: "2026 年分に入るのは 2026-12-31 までの寄附。ワンストップ特例の申請書は 2027-01-10 までに寄附先へ（必着かは寄附先に確かめる）。確定申告なら 2027-03-15 まで",
        usual: "寄附は 1 月 1 日〜12 月 31 日。ワンストップ特例の申請は翌年 1 月 10 日まで",
        summary: "自治体に寄附すると、2,000 円を除いた額が税金から引かれ、返礼品を受け取れる。",
        how: "ワンストップ特例の申請書を寄附先の自治体へ出すか、受領証明書を付けて確定申告する。",
        cautions: [
          "2025-10-01 から、寄附者にポイントなどを付ける事業者を通じた募集は禁止されている",
          "2027 年の寄附分（令和 10 年度分の住民税）から、特例控除額に 193 万円の上限ができる（給与収入 1 億円相当。総務省の改正案と大綱で確認）",
          "医療費控除などで確定申告をする人は、寄附の分も申告書に書く（ワンストップ特例は使えなくなる）",
          "返礼品の上限 3 割は変わらない"
        ],
        sources: [
          src("https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/furusato/mechanism/deduction.html", "総務省 ふるさと納税のしくみ（税金の控除）"),
          src("https://www.soumu.go.jp/main_sosiki/jichi_zeisei/czaisei/czaisei_seido/furusato/topics/20150401.html", "総務省 ふるさと納税ワンストップ特例制度"),
          src("https://www.soumu.go.jp/main_content/001047636.pdf", "総務省 令和 8 年度地方税制改正（案）について")
        ]
      },
      {
        id: "seimei_hoken_kojo", title: "生命保険料控除", short: "生命保険料控除",
        who: ["any", "family", "emp"], office: "kaisha", cat: "koujo",
        amount: "一般・介護医療・個人年金の保険料に応じて、それぞれ最高 4 万円（旧契約は 5 万円）、合わせて最高 12 万円を所得から引く。23 歳未満の扶養親族がいる人は、一般の分が最高 6 万円", max: 120000, maxKind: "控除",
        cond: "生命保険・介護医療保険・個人年金保険の保険料を払った人。子育ての拡充は 23 歳未満の扶養親族がいる人",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: NENCHO_NOTE + "。対象は 2026-12-31 までに払った保険料", usual: "毎年 11〜12 月（年末調整）か 2〜3 月（確定申告）",
        summary: "払った保険料に応じて所得から引ける。2026 年分と 2027 年分は、23 歳未満の扶養親族がいる人の一般生命保険料の枠が 4 万円から 6 万円に広がる。",
        how: "保険会社の控除証明書を付けて、保険料控除申告書を勤務先へ出すか、確定申告する。",
        cautions: ["子育ての拡充は 2026 年分と 2027 年分だけ（令和 8 年度改正で 1 年延長）", "子育ての拡充は、さらに 1 年延長の予定" + TAIKOU9_NOTE, "一般の分が 6 万円になっても、3 つを合わせた上限は 12 万円のまま", "新契約は 2012-01-01 以後の契約。旧契約は計算の表が違う"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1140.htm", "国税庁 No.1140 生命保険料控除"), NENCHO(), TAIKOU9()]
      },
      {
        id: "jishin_hoken_kojo", title: "地震保険料控除", short: "地震保険料控除",
        who: ["any", "home"], office: "kaisha", cat: "koujo",
        amount: "払った地震保険料の全額を所得から引く。最高 5 万円（旧長期損害保険料は最高 1 万 5 千円。合わせて最高 5 万円）", max: 50000, maxKind: "控除",
        cond: "自宅や家財の地震保険料を払った人",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: NENCHO_NOTE, usual: "毎年 11〜12 月（年末調整）か 2〜3 月（確定申告）",
        summary: "地震保険料を払うと、年 5 万円まで所得から引ける。",
        how: "保険会社の控除証明書を付けて、保険料控除申告書を勤務先へ出すか、確定申告する。",
        cautions: ["1 つの契約に地震保険料と旧長期損害保険料の両方があるときは、どちらか一方を選ぶ"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1145.htm", "国税庁 No.1145 地震保険料控除")]
      },
      {
        id: "shakai_hoken_kojo", title: "社会保険料控除（国民年金の前納・家族の分）", short: "社会保険料控除",
        who: ["any", "solo", "family"], office: "kaisha", cat: "koujo",
        amount: "その年に払った社会保険料の全額を所得から引く（上限なし）", max: null, amountShort: "払った全額",
        cond: "健康保険・国民年金・厚生年金・国民健康保険・介護保険・雇用保険・国民年金基金などの保険料。生計を一にする家族の分を本人が払ったときも対象",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: NENCHO_NOTE + "。対象は 2026-12-31 までに払った分", usual: "毎年 11〜12 月（年末調整）か 2〜3 月（確定申告）",
        summary: "払った社会保険料は全額が所得から引ける。子の国民年金などを親が払ったら、親の所得から引ける。",
        how: "国民年金は控除証明書を付けて、保険料控除申告書を勤務先へ出すか、確定申告する。",
        cautions: ["国民年金を 2 年前納したときは、払った年に全額を引くか、各年の分に分けて引くかを選べる"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1130.htm", "国税庁 No.1130 社会保険料控除"), src("https://www.nta.go.jp/users/gensen/nenkin_zennou/index.htm", "国税庁 2 年前納された国民年金保険料の社会保険料控除について")]
      },
      {
        id: "jutaku_loan_kojo", title: "住宅ローン控除（住宅借入金等特別控除）", short: "住宅ローン控除",
        who: ["home", "family"], office: "zeimu", cat: "koujo",
        amount: "年末のローン残高の 0.7% を、13 年間（その他の中古は 10 年間）所得税から引く。新築の認定住宅で子育て・若者夫婦世帯なら年 35 万円まで", max: 4550000, maxKind: "税額控除",
        cond: "合計所得 2,000 万円以下（床面積 40〜50 ㎡未満は 1,000 万円以下）。床面積 40 ㎡以上。10 年以上のローン。取得から 6 か月以内に入居",
        call: "2026 年入居", deadline: "2027-03-15",
        deadlineNote: "2026 年に入居した人の 1 年目の確定申告の期限（還付申告なら 2027-01-01 から）。制度は 2030-12-31 までの入居が対象", usual: "1 年目は 2〜3 月の確定申告。2 年目からは年末調整",
        summary: "ローンで家を買うと、年末残高の 0.7% が所得税から引かれる。令和 8 年度改正で入居の期限が 2030 年末まで 5 年延び、省エネ性能の高い中古住宅の枠と期間が広がった。",
        how: "1 年目は計算明細書と年末残高証明書などを付けて確定申告し、2 年目からは勤務先へ申告書を出す（年末調整）。",
        cautions: [
          "上限の 455 万円は、年 35 万円 × 13 年の計算（公式の表の値ではない）",
          "2026 年入居の新築の借入限度額は、認定長期優良・低炭素 4,500 万円、ZEH 水準 3,500 万円、省エネ基準 2,000 万円。子育て・若者夫婦世帯は、順に 5,000 万円・4,500 万円・3,000 万円",
          "省エネ基準に合わない新築は原則 0 円",
          "2026 年入居の中古は、認定・ZEH 水準 3,500 万円（子育て等 4,500 万円）、省エネ基準 2,000 万円（子育て等 3,000 万円）で 13 年。その他は 2,000 万円・10 年（ZEH 水準の中古の額は、国税庁のページと大綱の読み取りが食い違った。国税庁の方を採った）",
          "子育て・若者夫婦世帯とは、入居した年の 12 月 31 日に、本人か配偶者が 40 歳未満の夫婦、または 19 歳未満の扶養親族がいる人",
          "2028 年以降の入居では、災害レッドゾーン内の新築は対象外"
        ],
        sources: [
          src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1211-1.htm", "国税庁 No.1211-1 住宅の新築等をし、令和 4 年以降に居住の用に供した場合"),
          src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1211-3.htm", "国税庁 No.1211-3 中古住宅を取得し、令和 4 年以降に居住の用に供した場合"),
          src("https://www.mlit.go.jp/jutakukentiku/house/jutakukentiku_house_tk2_000017.html", "国土交通省 住宅ローン減税"), TAIKOU()
        ]
      },
      {
        id: "reform_zeigaku_kojo", title: "住宅リフォームの税額控除（耐震・省エネ・バリアフリー）", short: "リフォーム減税",
        who: ["home"], office: "zeimu", cat: "koujo",
        amount: "標準的な工事費用の 10%（限度額は耐震・省エネ 250 万円、バリアフリー 200 万円）と、限度額を超えた分などの 5% を、その年の所得税から引く", max: null, amountShort: "工事費用の 10%",
        cond: "自分が住む家の工事。合計所得 2,000 万円以下（床面積 40〜50 ㎡未満は 1,000 万円以下）。省エネ・バリアフリーは標準的な費用が 50 万円超。耐震は 1981-05-31 以前に建てた家",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15",
        deadlineNote: "2026 年に工事して住んだ分の確定申告の期限。制度は 2028-12-31 までの工事・入居が対象", usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "ローンを使わなくても、耐震・省エネ・バリアフリーなどの改修をした年の所得税から引ける。令和 8 年度改正で期限が 2028 年末まで 3 年延びた。",
        how: "増改築等工事証明書などを付けて確定申告する。",
        cautions: [
          "省エネ改修で太陽光発電設備も付けると、限度額は 350 万円", "5% の部分は、10% の対象額と合わせて 1,000 万円まで",
          "バリアフリー改修は、50 歳以上・要介護や要支援の認定・障害者、またはそうした親族や 65 歳以上の親族と同居する人が対象",
          "2027-01-01 以後の工事から、標準的な工事費用の額が見直される", "住宅ローン控除とは、どちらか 1 つを選ぶ"
        ],
        sources: [
          src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1222.htm", "国税庁 No.1222 耐震改修工事をした場合"),
          src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1219.htm", "国税庁 No.1219 省エネ改修工事をした場合"),
          src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1220.htm", "国税庁 No.1220 バリアフリー改修工事をした場合"), TAIKOU()
        ]
      },
      {
        id: "kifukin_kojo", title: "寄附金控除（認定 NPO・公益法人・国などへの寄附）", short: "寄附金控除",
        who: ["any"], office: "zeimu", cat: "koujo",
        amount: "（寄附額と総所得金額等の 40% の低いほう）− 2,000 円を所得から引く。認定 NPO などは、（寄附額 − 2,000 円）× 40% を税額から引く方法も選べる", max: null, amountShort: "寄附額 − 2,000 円",
        cond: "国・自治体・特定公益増進法人・認定 NPO 法人・政党などへの特定寄附金。税額控除は所得税額の 25% まで",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: KANPU_NOTE + "。対象は 2026-12-31 までの寄附", usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "公益のための寄附をすると、所得から引くか、一部の団体では税額から引ける。年末調整では引けない。",
        how: "寄附先の受領証を付けて確定申告する（税額控除は計算明細書も付ける）。",
        cautions: ["学校の入学に関する寄附、寄附した人に特別の利益がある寄附は対象外", "認定 NPO への寄附は、認定の有効期間内に出したものだけ", "所得控除と税額控除は、有利なほうを選べる"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1150.htm", "国税庁 No.1150 一定の寄附金を支払ったとき（寄附金控除）"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1263.htm", "国税庁 No.1263 認定 NPO 法人に寄附をしたとき")]
      },
      {
        id: "tokutei_shishutsu_kojo", title: "特定支出控除（給与所得者の経費）", short: "特定支出控除",
        who: ["emp", "learn"], office: "zeimu", cat: "koujo",
        amount: "仕事のための特定支出の合計が給与所得控除額の半分を超えたとき、超えた分を給与所得から引く", max: null, amountShort: "超えた分を引く",
        cond: "通勤費・職務上の旅費・転居費・研修費・資格取得費・帰宅旅費・勤務必要経費（図書・衣服・交際費。合わせて 65 万円まで）。勤務先などの証明が要る",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: KANPU_NOTE, usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "会社員が自腹で払った仕事の経費が多いとき、給与所得控除に上乗せして引ける。",
        how: "特定支出に関する明細書と勤務先の証明書を付けて確定申告する。",
        cautions: ["勤務先から補われて非課税になった分、教育訓練給付金が出る分は対象外"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1415.htm", "国税庁 No.1415 給与所得者の特定支出控除")]
      },
      {
        id: "zasson_saigai_genmen", title: "雑損控除・災害減免法による軽減", short: "雑損控除・災害減免",
        who: ["any"], office: "zeimu", cat: "koujo",
        amount: "雑損控除は、（損害額 ＋ 関連支出 − 保険金）− 総所得金額等の 10% と、（災害関連支出 − 保険金）− 5 万円の多いほうを所得から引く。災害減免は所得税の全額・半分・4 分の 1 を軽くする", max: null, amountShort: "損害に応じて",
        cond: "災害・盗難・横領で生活に要る資産に損害を受けた人（詐欺・恐喝は対象外）。災害減免は合計所得 1,000 万円以下で、住宅や家財の損害が価額の半分以上",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: KANPU_NOTE, usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "災害や盗難で家や家財に損害を受けたとき、雑損控除か災害減免法の軽減の、有利なほうを選べる。",
        how: "損害の額と関連支出の領収書をそろえて確定申告する。",
        cautions: ["雑損控除で引ききれない分は翌年から 3 年間繰り越せる（特定非常災害は 5 年間）", "災害減免は、合計所得 500 万円以下で全額、750 万円以下で半分、1,000 万円以下で 4 分の 1", "別荘や、1 個 30 万円を超える貴金属・書画・骨董は対象外"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1110.htm", "国税庁 No.1110 災害や盗難などで資産に損害を受けたとき（雑損控除）"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1902.htm", "国税庁 No.1902 災害減免法による所得税の軽減免除")]
      }
      ,
      // ── 貯める・増やす・贈る（非課税・掛金の控除・割引） ──
      {
        id: "nisa_tsumitate", title: "NISA つみたて投資枠", short: "NISA つみたて枠",
        who: ["invest", "any"], office: "kinyu", cat: "hikazei",
        amount: "年 120 万円までの積立で買った投資信託の利益と分配金に税金がかからない", max: 1200000, maxKind: "非課税枠",
        cond: "その年の 1 月 1 日に 18 歳以上で、NISA 口座を持っていること。対象は国の基準に合う投資信託の積立", ageMin: 18,
        call: "2026 年分の枠", deadline: "2026-12-25",
        deadlineNote: "2026 年の枠は、年内に受渡しが済んだ分だけ。買える最後の日は投資信託と証券会社ごとに違う。この日付は楽天証券の例（受渡しが 4 営業日目の投信は 12 月 25 日 15:30 まで。積立の設定は 12 月 22 日まで）で、公式の統一の日ではない",
        usual: "毎年 1 月に新しい枠。使い残しは翌年に持ち越せない",
        summary: "積立で買う投資信託の利益が、期限なしで非課税になる。成長投資枠と合わせて生涯 1,800 万円まで。",
        how: "証券会社や銀行で NISA 口座を開き、積立の設定をする。",
        cautions: ["2027 年 1 月から年齢の決まりがなくなり、0〜17 歳も年 60 万円の枠で使える（令和 8 年度改正）", "令和 8 年度改正で、対象の指数と、債券中心の投資信託が加わる（始まる日は未確認）", "決まった条件に合う上場投資信託を、対象に加える予定" + TAIKOU9_NOTE, "NISA の中の損失は、ほかの口座の利益と通算できない"],
        sources: [src("https://www.fsa.go.jp/policy/nisa2/know/index.html", "金融庁 NISA を知る"), src("https://www.fsa.go.jp/news/r7/sonota/20251226-2/01.pdf", "金融庁 令和 8 年度税制改正について"), src("https://www.rakuten-sec.co.jp/web/info/info20261001-01.html", "楽天証券 2026 年の NISA お取引スケジュール"), TAIKOU9()]
      },
      {
        id: "nisa_growth", title: "NISA 成長投資枠", short: "NISA 成長投資枠",
        who: ["invest", "any"], office: "kinyu", cat: "hikazei",
        amount: "年 240 万円までに買った上場株式・投資信託の利益と配当に税金がかからない。生涯 1,800 万円のうち成長投資枠は 1,200 万円まで", max: 2400000, maxKind: "非課税枠",
        cond: "その年の 1 月 1 日に 18 歳以上で、NISA 口座を持っていること", ageMin: 18,
        call: "2026 年分の枠", deadline: "2026-12-28",
        deadlineNote: "国内株式は 12 月 28 日（月）の約定が年内受渡しの最後（楽天証券の例。15:30 まで）。米国株は 12 月 25 日午前 7:00、投資信託は 12 月 18〜25 日とファンドごとに違う。証券会社ごとに違うことがある",
        usual: "毎年 1 月に新しい枠。使い残しは翌年に持ち越せない",
        summary: "株や投資信託の利益と配当が、期限なしで非課税になる。",
        how: "NISA 口座で、成長投資枠を選んで買う。",
        cautions: ["売った分の枠は、翌年に買った時の額で戻る", "0〜17 歳は成長投資枠を使えない（2027 年以後も）", "暗号資産（登録業者が扱うもの）やそのデリバティブで運用すると約款に書いた上場投資信託などは、成長投資枠の対象から外す予定" + TAIKOU9_NOTE],
        sources: [src("https://www.fsa.go.jp/policy/nisa2/know/index.html", "金融庁 NISA を知る"), src("https://www.rakuten-sec.co.jp/web/info/info20261001-01.html", "楽天証券 2026 年の NISA お取引スケジュール"), TAIKOU9()]
      },
      {
        id: "nisa_kodomo", title: "こども向けの NISA（0〜17 歳のつみたて投資枠）", short: "こどもの NISA",
        who: ["family", "invest"], office: "kinyu", cat: "hikazei",
        amount: "0〜17 歳の子の名義で、年 60 万円・合計 600 万円までの積立の利益に税金がかからない", max: 600000, maxKind: "非課税枠",
        cond: "0〜17 歳の子の名義の口座。使えるのはつみたて投資枠だけ。金融機関は変えられない",
        call: "2027 年（令和 9 年）から", opens: "2027-01-01", anytime: true,
        deadlineNote: "2027 年 1 月から。口座開設の受付の始まりは金融機関ごと", usual: "毎年 1 月に新しい枠",
        summary: "令和 8 年度改正で、つみたて投資枠の年齢の決まりがなくなる。18 歳になると大人の NISA（1,800 万円の枠）へ自動で移る。",
        how: "金融機関で子の名義の NISA 口座を開き、積立を設定する。",
        cautions: ["0〜17 歳の間は原則引き出せない（災害などを除く）", "12 歳以降は、子のための使い道で、子が同意した書面を添えて親権者などが申し出れば引き出せる", "子の口座に入れるお金は贈与になる"],
        sources: [src("https://www.fsa.go.jp/policy/nisa2/know/index.html", "金融庁 NISA を知る"), src("https://www.fsa.go.jp/news/r7/sonota/20251226-2/01.pdf", "金融庁 令和 8 年度税制改正について"), TAIKOU()]
      },
      {
        id: "ideco", title: "iDeCo（個人型確定拠出年金）", short: "iDeCo",
        who: ["emp", "solo", "invest"], office: "kinyu", cat: "hikazei",
        amount: "掛金の全額が所得から引かれる。上限は月額で、自営業など（第 1 号）7.5 万円（国民年金基金・付加保険料と合計）、会社員・公務員（第 2 号）6.2 万円（企業年金などと合計）、扶養される配偶者（第 3 号）2.3 万円",
        max: 900000, maxKind: "控除",
        cond: "国民年金の加入者など。70 歳未満。60 歳以上でも、iDeCo の加入者・運用指図者などで、老齢基礎年金や iDeCo の老齢給付金を受け取っていなければ入れる", ageMax: 69,
        call: "2026 年 12 月分の掛金（2027 年 1 月の引落し）から新しい上限", opens: "2026-12-01", anytime: true,
        deadlineNote: "上限と加入年齢の引き上げは 2026-12-01 施行。12 月分からの増額は e-iDeCo で 2026 年 12 月 1〜24 日に手続きできる", usual: "いつでも加入・掛金の変更ができる",
        summary: "自分で積み立てて運用する年金。掛金は全額が所得控除、運用の利益は非課税。2026 年 12 月から上限が上がった。",
        how: "運営管理機関（金融機関）で加入や掛金変更の手続きをする。",
        cautions: [
          "上限の 90 万円は第 1 号の年額（7.5 万円 × 12）。会社員は年 74.4 万円から企業年金などの分を引いた額",
          "2026 年 11 月分までの上限は、第 1 号 6.8 万円、企業年金のない会社員 2.3 万円、企業年金のある会社員 2.0 万円",
          "掛金を増やすには手続きが要る。自動では増えない", "原則 60 歳まで引き出せない。受け取りは 60〜75 歳の間に始める"
        ],
        sources: [src("https://www.mhlw.go.jp/content/12500000/001726959.pdf", "厚生労働省 iDeCo の拠出限度額と加入可能年齢が引き上げられます"), src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/nenkin/nenkin/kyoshutsu/2025kaisei.html", "厚生労働省 2025 年の制度改正"), src("https://www.ideco-koushiki.jp/start/", "iDeCo 公式 iDeCo をはじめよう")]
      },
      {
        id: "dc_matching", title: "企業型 DC のマッチング拠出", short: "マッチング拠出",
        who: ["emp"], office: "kaisha", cat: "hikazei",
        amount: "会社の掛金に上乗せして自分で出す掛金の全額が所得から引かれる。2026 年 12 月からは会社の掛金などと合わせて月 6.2 万円まで", max: 744000, maxKind: "控除",
        cond: "勤務先の企業型 DC にマッチング拠出の決まりがあること",
        call: "2026 年 4 月 1 日から制限なし", opens: "2026-04-01", anytime: true,
        deadlineNote: "「自分の掛金は会社の掛金以下」という制限は 2026-04-01 に撤廃済み。申込の時期は勤務先ごと", usual: "勤務先が決めた時期に申込・変更",
        summary: "会社の掛金が少ない人でも、枠の残りまで自分で上乗せできるようになった。",
        how: "勤務先の担当に、掛金の額を申し出る。",
        cautions: ["上限の 74.4 万円は、会社の掛金・企業年金の分を含む合計の年額。自分が出せる額はその残り", "企業型 DC の上限の引き上げ（月 6.2 万円）は 2026-12-01 施行"],
        sources: [src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/nenkin/nenkin/kyoshutsu/2025kaisei.html", "厚生労働省 2025 年の制度改正")]
      },
      {
        id: "shokibo_kyosai", title: "小規模企業共済", short: "小規模企業共済",
        who: ["solo", "corp"], office: "kyosai", cat: "hikazei",
        amount: "掛金（月 1,000〜70,000 円、500 円きざみ）の全額が所得から引かれる。月 7 万円なら年 84 万円", max: 840000, maxKind: "控除",
        cond: "小規模な企業の経営者・役員、個人事業主など。会社員の副業などは入れない",
        call: "2026 年分", anytime: true,
        deadlineNote: "年内の加入は、委託団体・金融機関の 12 月の最終営業日までの手続き。控除は口座から引き落とされた年の分になる", usual: "いつでも加入できる。年内分は 12 月の最終営業日まで",
        summary: "経営者や個人事業主の退職金の積立。掛金は全額が所得控除。",
        how: "中小機構の委託団体・金融機関の窓口かオンラインで申し込む。",
        cautions: ["年 84 万円は月 7 万円 × 12 の計算", "1 年以内の前納分は、払った年の控除にできる"],
        sources: [src("https://www.smrj.go.jp/kyosai/skyosai/features/index.html", "中小機構 小規模企業共済 制度の概要")]
      },
      {
        id: "kokunen_kikin_fuka", title: "国民年金基金・付加年金", short: "国民年金基金・付加",
        who: ["solo"], office: "nenkin", cat: "hikazei",
        amount: "国民年金基金の掛金は月 7.5 万円まで（iDeCo と合計）。付加保険料は月 400 円で、年金が「200 円 × 納めた月数」ふえる", max: 900000, maxKind: "控除",
        cond: "国民年金の第 1 号被保険者など。基金に入っている人と、免除・猶予を受けている人は、付加保険料を納められない",
        call: "2026 年 12 月分の掛金から新しい上限", opens: "2026-12-01", anytime: true,
        deadlineNote: "上限は 2026 年 12 月分（2027 年 2 月の引落し）から月 6.8 万円 → 7.5 万円", usual: "いつでも加入できる",
        summary: "自営業・フリーランスが国民年金に上乗せする年金。掛金は社会保険料控除として所得から引ける。",
        how: "基金は国民年金基金へ、付加保険料は市区町村か年金事務所へ申し込む。",
        cautions: ["上限の 90 万円は、基金と iDeCo の合計の年額（7.5 万円 × 12）", "加入できる年齢は未確認"],
        sources: [src("https://www.npfa.or.jp/kakekin/", "国民年金基金連合会 掛金上限額変更について"), src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/nenkin/nenkin/kyoshutsu/2025kaisei.html", "厚生労働省 2025 年の制度改正"), src("https://www.nenkin.go.jp/section/faq/kokunen/seido/hokenryo/seidosetsumei/20140414.html", "日本年金機構 付加保険料とは、どのようなものですか", true)]
      },
      {
        id: "kokunen_zenno", title: "国民年金保険料の前納の割引", short: "国民年金の前納",
        who: ["solo"], office: "nenkin", cat: "hikazei",
        amount: "まとめて前払いすると安くなる。令和 8 年度の 2 年前納は口座振替で 17,370 円、納付書・クレジットカードで 16,010 円の割引。1 年前納は 4,510 円・3,820 円", max: null, amountShort: "2 年前納で約 1.7 万円引き",
        cond: "国民年金保険料を自分で納める人（第 1 号被保険者など）",
        call: "令和 9 年度（2027 年 4 月開始）", deadline: "2027-02-28",
        deadlineNote: "口座振替で 4 月開始の 2 年前納の申出の期限（2 月末まで。検索の要約で確認。2027-02-28 は日曜）。納付書の 2 年前納は 2 月 1 日から受付", usual: "毎年 2 月末（口座振替の 4 月開始分）。年度の途中からの前納もできる",
        summary: "国民年金保険料を 6 か月・1 年・2 年分まとめて払うと割引になる。",
        how: "年金事務所へ口座振替かクレジットカード納付の申出書を出す。",
        cautions: ["割引の額は令和 8 年度のもの。令和 9 年度の額は未確認", "クレジットカードは納付書と同じ割引額で、口座振替より少ない", "2 年前納は毎回申込が要る"],
        sources: [src("https://www.nenkin.go.jp/service/kokunen/hokenryo/zenno.html", "日本年金機構 国民年金保険料の前納"), src("https://www.nenkin.go.jp/service/kokunen/hokenryo/ninenzenno.html", "日本年金機構 国民年金保険料の「2 年前納」制度")]
      },
      {
        id: "zaikei", title: "財形貯蓄（住宅・年金）", short: "財形貯蓄",
        who: ["emp", "home"], office: "kaisha", cat: "hikazei",
        amount: "財形住宅貯蓄と財形年金貯蓄を合わせて、元本 550 万円までの利子に税金がかからない（保険型の財形年金は払込 385 万円まで）", max: 5500000, maxKind: "非課税枠",
        cond: "勤務先に財形の制度があり、契約の時に満 55 歳未満の従業員。それぞれ 1 人 1 契約。積立は 5 年以上", ageMax: 54,
        call: "通年", anytime: true, deadlineNote: "申込の時期は勤務先ごと", usual: "勤務先が決めた募集の時期",
        summary: "給与から天引きで積み立て、住宅や年金のための貯蓄の利子が非課税になる。",
        how: "勤務先を通じて、金融機関と契約する。",
        cautions: ["550 万円は年あたりではなく、元本の合計の上限", "上限を 650 万円（保険型の財形年金は 455 万円）に上げる予定。始まる日は大綱に書かれていない" + TAIKOU9_NOTE, "目的のほかに引き出すと、預貯金型は 5 年さかのぼって利子に 20.315% がかかる", "財形年金の受け取りは満 60 歳以降に 5 年以上 20 年以内"],
        sources: [src("https://www.zaikei.taisyokukin.go.jp/service/save/house.php", "勤労者財産形成事業本部 財形住宅貯蓄"), src("https://www.zaikei.taisyokukin.go.jp/service/save/pension.php", "勤労者財産形成事業本部 財形年金貯蓄"), TAIKOU9()]
      },
      {
        id: "jutaku_shikin_zoyo", title: "住宅取得等資金の贈与の非課税", short: "住宅資金の贈与",
        who: ["home", "family"], office: "zeimu", cat: "hikazei",
        amount: "父母・祖父母から家を買う・建てる・直すお金をもらうと、省エネ等住宅は 1,000 万円、それ以外は 500 万円まで贈与税がかからない", max: 10000000, maxKind: "非課税枠",
        cond: "もらった年の 1 月 1 日に 18 歳以上で、その年の合計所得が 2,000 万円以下（床面積 40〜50 ㎡未満の家は 1,000 万円以下）", ageMin: 18,
        call: "2024-01-01〜2026-12-31 の贈与", deadline: "2026-12-31",
        deadlineNote: "制度の適用期限（贈与はこの日まで）。贈与税の申告は 2027 年 2 月 1 日〜3 月 15 日に必ず出す", usual: "申告は贈与の翌年 2 月 1 日〜3 月 15 日",
        summary: "親や祖父母からの住宅資金が、決まった額まで非課税になる。",
        how: "税務署へ、特例を使うと書いた贈与税の申告書と書類を出す。",
        cautions: ["2027-01-01 以後の贈与は、3 年延長と限度額の見直しの予定" + TAIKOU9_NOTE + "。「2027 年以後の案」のカードに分けて書いた", "2026 年中の贈与は、今の限度額（1,000 万円・500 万円）のまま", "申告しないと非課税にならない"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/sozoku/4508.htm", "国税庁 No.4508 直系尊属から住宅取得等資金の贈与を受けた場合の非課税"), TAIKOU9()]
      },
      {
        // #200（2026-12-25）: 大綱の p.53〜56 を読んだ。期限は「2026-12-31 を 3 年延長」から出した日付
        id: "jutaku_shikin_zoyo_2027", title: "住宅取得等資金の贈与の非課税（2027 年以後の案）", short: "住宅資金の贈与 2027〜",
        who: ["home", "family"], office: "zeimu", cat: "hikazei",
        amount: "若い夫婦・子育て世帯（条件の欄）が床面積 50 ㎡以上の家を買う・建てる・直すお金を父母・祖父母からもらうと、良質な新築は 1,500 万円、良質な中古・増改築は 1,200 万円、一般の住宅は 700 万円まで贈与税がかからない案", max: 15000000, maxKind: "非課税枠",
        cond: "上の額は、40 歳未満で配偶者がいる人、40 歳以上で 40 歳未満の配偶者がいる人、18 歳未満の同居の子がいる人だけ。良質な住宅は、耐震・省エネ・バリアフリーのどれかの性能を満たす家",
        call: "2027-01-01 以後の贈与", opens: "2027-01-01", deadline: "2029-12-31",
        deadlineNote: "制度の適用期限の案（今の期限 2026-12-31 を 3 年延長）。まだ決まっていない", usual: "申告は贈与の翌年 2 月 1 日〜3 月 15 日",
        summary: "親や祖父母からの住宅資金の非課税を 3 年延ばし、若い夫婦と子育て世帯の限度額を上げる、令和 9 年度の与党の大綱の案。",
        how: "税務署へ、特例を使うと書いた贈与税の申告書と書類を出す。",
        cautions: [
          "与党の大綱の段階で、2027 年の国会で法律が成立して決まる。決まる前に当てにして贈与しない",
          "上の条件に当たらない人の限度額は、見直しに書かれていない（今の 1,000 万円・500 万円のままと読める。未確認）",
          "2028-01-01 以後の贈与では、一般の新築は、2027-12-31 までに建築確認を受けたか 2028-06-30 までに建てられた家でないと使えなくなる",
          "2028-01-01 以後の贈与では、災害危険区域などの中の新築は、原則として使えなくなる"
        ],
        sources: [TAIKOU9()]
      },
      {
        id: "kekkon_kosodate_zoyo", title: "結婚・子育て資金の一括贈与の非課税", short: "結婚子育ての贈与",
        who: ["family"], office: "kinyu", cat: "hikazei",
        amount: "父母・祖父母から結婚・子育てのお金を一括でもらうと、1,000 万円まで（結婚の費用は 300 万円まで）贈与税がかからない", max: 10000000, maxKind: "非課税枠",
        cond: "もらう人が、契約の日に 18 歳以上 50 歳未満で、前の年の合計所得が 1,000 万円以下", ageMin: 18, ageMax: 49,
        call: "2027-03-31 までの拠出", deadline: "2027-03-31", deadlineNote: "制度の適用期限。この日までに金融機関へ預けた分が対象", usual: "期限つきの特例",
        summary: "金融機関に専用の口座を作り、結婚や子育ての費用に使った分が非課税になる。",
        how: "信託銀行などで結婚・子育て資金の管理契約を結び、非課税申告書を出す。",
        cautions: [
          "2027-03-31 の期限を延ばさずに終わる予定。この日までに預けた分は、そのあとも引き続き非課税" + TAIKOU9_NOTE,
          "教育資金の一括贈与の非課税（1,500 万円）は 2026-03-31 で終わった。同日までに預けた分は引き続き非課税"
        ],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/zoyo/4511.htm", "国税庁 No.4511 直系尊属から結婚・子育て資金の一括贈与を受けた場合の非課税"), TAIKOU9(), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/zoyo/4510.htm", "国税庁 No.4510 直系尊属から教育資金の一括贈与を受けた場合の非課税")]
      },
      {
        id: "zoyo_kiso_kojo", title: "贈与税の基礎控除 110 万円（暦年課税・相続時精算課税）", short: "贈与 110 万円",
        who: ["family", "any"], office: "zeimu", cat: "hikazei",
        amount: "1 年にもらった財産が 110 万円以下なら贈与税がかからない。相続時精算課税にも年 110 万円の基礎控除があり、別に特別控除 2,500 万円がある", max: 1100000, maxKind: "非課税枠",
        cond: "暦年課税はだれでも。相続時精算課税は、選ぶ届出が要る",
        call: "2026 年分の贈与", anytime: true,
        deadlineNote: "110 万円を超えた年は、翌年 2 月 1 日〜3 月 15 日に申告と納税。110 万円以下なら申告は要らない", usual: "毎年 1 月 1 日〜12 月 31 日の贈与で計算",
        summary: "毎年 110 万円までの贈与は税金がかからない。",
        how: "110 万円を超えたら、税務署へ贈与税の申告書を出す。",
        cautions: ["相続時精算課税の特別控除 2,500 万円は、期限内に申告した場合だけ使える"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/zoyo/4402.htm", "国税庁 No.4402 贈与税がかかる場合")]
      },
      // ── 投資・暗号資産の税の決まり ──
      {
        id: "crypto_zatsu_shotoku", title: "暗号資産の利益の税（今の決まり）", short: "暗号資産の税",
        who: ["crypto"], office: "zeimu", cat: "toushi",
        amount: "給与を 1 か所から受ける人は、給与以外の所得の合計が 20 万円以下なら所得税の確定申告が要らない", max: null, amountShort: "20 万円以下は申告不要",
        cond: "暗号資産の利益は原則として雑所得（総合課税）。売ったとき、物を買ったとき、ほかの暗号資産と交換したときに利益が出る",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: "2026 年分の確定申告の期限", usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "いまは給与などと合算して課税される。損失は給与などほかの所得から引けない。",
        how: "取引所の年間取引報告書をもとに所得を計算し、確定申告する。",
        cautions: [
          "所得税の申告が要らなくても、住民税の申告が要ることがある。市区町村に確かめる", "医療費控除などで確定申告をするときは、20 万円以下の所得も書く",
          "雑所得の損失は、ほかの所得と通算できない", "分離課税 20% はまだ始まっていない。2026 年分は今の決まり"
        ],
        sources: [src("https://www.nta.go.jp/publication/pamph/pdf/virtual_currency_faq_03.pdf", "国税庁 暗号資産等に関する税務上の取扱いについて（FAQ）"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1900.htm", "国税庁 No.1900 給与所得者で確定申告が必要な人")]
      },
      {
        id: "crypto_bunri_kazei", title: "暗号資産の申告分離課税（20%）と損失の 3 年繰越", short: "暗号資産の分離課税",
        who: ["crypto", "invest"], office: "zeimu", cat: "toushi",
        amount: "対象の暗号資産の利益は、ほかの所得と分けて 20%（所得税 15%・住民税 5%。復興特別所得税は別）で課税。損失は翌年から 3 年繰り越せる", max: null, amountShort: "税率 20%（予定）",
        cond: "登録された業者が扱う暗号資産を、その業者を通して売るなどした場合。そのデリバティブ取引と暗号資産の ETF も対象",
        call: "改正金融商品取引法の施行日の翌年 1 月 1 日以後の取引", pending: true,
        deadlineNote: "始まるのは「金融商品取引法の改正法の施行の日の属する年の翌年の 1 月 1 日」。改正法は 2026-07-15 成立で、施行は公布から 1 年以内の政令で定める日。施行が 2027 年なら 2028-01-01 から（見込み）",
        summary: "令和 8 年度税制改正の大綱で決まった見直し。2026 年分・2027 年分は今の総合課税のまま、という見込み。",
        how: "始まった後、確定申告で分離課税として申告する。",
        cautions: [
          "施行日を決める政令を確かめられなかったので、始まる日は未確認", "業者を通さない取引や、登録業者が扱わない暗号資産は総合課税のまま、という読み（細かい範囲は未確認）",
          "始まる前の年に出た損失を繰り越せるかは未確認", "税率などは大綱の記載。成立した税法の条文は読んでいない",
          "税理士事務所の解説（2026-12-19 付。検索で見つけた二次の情報）では、改正法の公布は 2026-07-23 で、令和 9 年度の大綱にも税率・課税の方式を変える項目は無い。施行の日を決める政令は、2026-12-25 の時点でも確かめられていない"
        ],
        sources: [TAIKOU(), src("https://www.fsa.go.jp/news/r7/sonota/20251226-2/01.pdf", "金融庁 令和 8 年度税制改正について"), src("https://www.fsa.go.jp/common/diet/221/index.html", "金融庁 第 221 回国会における金融庁関連法律案")]
      },
      {
        id: "crypto_hyoka_todokede", title: "暗号資産の取得価額の計算方法の届出と年間取引報告書", short: "暗号資産の計算方法",
        who: ["crypto"], office: "zeimu", cat: "toushi",
        amount: "総平均法か移動平均法を、暗号資産の種類ごとに選べる。届け出なければ総平均法になる", max: null, amountShort: "届出で選べる",
        cond: "初めて暗号資産を取得した年、または違う種類の暗号資産を取得した年に届け出る",
        call: "2026 年に初めて取得した人の届出", deadline: "2027-03-15",
        deadlineNote: "届出の期限（取得した年分の確定申告の期限）。方法を変えるときは、変えたい年の 3 月 15 日までに変更承認申請書を出す", usual: "毎年 3 月 15 日",
        summary: "売った暗号資産の原価の出し方を決める届出。取引所の年間取引報告書を国税庁の計算書に入れると計算できる。",
        how: "税務署へ「所得税の暗号資産の評価方法の届出書」を出す。",
        cautions: ["変更は、前の方法を使ってから原則 3 年たたないと却下されることがある", "年間取引報告書で計算するときは、総平均法用の計算書を使う"],
        sources: [src("https://www.nta.go.jp/publication/pamph/pdf/virtual_currency_faq_03.pdf", "国税庁 暗号資産等に関する税務上の取扱いについて（FAQ）"), src("https://www.nta.go.jp/publication/pamph/shotoku/kakuteishinkokukankei/kasoutuka/index.htm", "国税庁 暗号資産等に関する税務上の取扱い及び計算書について")]
      },
      {
        id: "kabu_sonshitsu_kurikoshi", title: "上場株式の損失の損益通算と 3 年の繰越控除", short: "株の損失の繰越",
        who: ["invest"], office: "zeimu", cat: "toushi",
        amount: "上場株式などの損失を、その年の配当など（申告分離課税を選んだもの）と相殺でき、残りは翌年から 3 年間、利益から引ける", max: null, amountShort: "損失を 3 年繰越",
        cond: "損失の年に確定申告し、その後も毎年続けて申告すること。売買のない年も申告が要る",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: "2026 年分の確定申告の期限", usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "株の損を、配当やあとの年の利益と相殺して税金を減らせる。",
        how: "確定申告書に付表と計算明細書を付けて出す。",
        cautions: ["NISA 口座の中の損失は対象外", "上場していない株の利益からは引けない"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1474.htm", "国税庁 No.1474 上場株式等に係る譲渡損失の損益通算及び繰越控除")]
      },
      {
        id: "haito_kojo", title: "配当控除・配当の課税の選び方", short: "配当控除",
        who: ["invest"], office: "zeimu", cat: "toushi",
        amount: "配当を総合課税で申告すると、配当の 10%（課税総所得が 1,000 万円を超える部分は 5%）が所得税から引かれる", max: null, amountShort: "配当の 10%",
        cond: "上場株式の配当は、申告不要・総合課税・申告分離課税から選べる。配当控除は総合課税を選んだ分だけ",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: "2026 年分の確定申告の期限", usual: "毎年 2 月 16 日〜3 月 15 日",
        summary: "配当は 20.315% が天引きされる。所得の低い人は総合課税で申告すると戻ることがある。",
        how: "確定申告で、配当の課税の方式を選ぶ。",
        cautions: ["投資法人（REIT）・外国法人の配当、申告不要や申告分離を選んだ配当は配当控除の対象外", "発行済株式の 3% 以上を持つ大口株主は総合課税だけ"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1330.htm", "国税庁 No.1330 配当金を受け取ったとき"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1250.htm", "国税庁 No.1250 配当所得があるとき（配当控除）")]
      }
      ,
      // ── もらえるお金（給付金・手当） ──
      {
        id: "jido_teate", title: "児童手当", short: "児童手当",
        who: ["family"], office: "shiku", cat: "kyufu",
        amount: "3 歳未満は月 15,000 円、3 歳から高校生年代までは月 10,000 円。第 3 子以降は月 30,000 円", max: 30000, maxKind: "給付",
        cond: "0 歳から 18 歳になった後の最初の 3 月 31 日までの子を育てている人",
        call: "通年", anytime: true, deadlineNote: "生まれた日・転入した日の翌日から 15 日以内に申請する", usual: "偶数月（2・4・6・8・10・12 月）に前月までの 2 か月分を支給",
        summary: "子を育てている人に、高校生年代まで毎月の手当を出す制度。",
        how: "住んでいる市区町村に申請する。",
        cautions: ["上限の 3 万円は、第 3 子以降の 1 人あたりの月額", "申請が遅れると、遅れた月の分は受け取れないことがある"],
        sources: [src("https://www.cfa.go.jp/policies/kokoseido/jidouteate/annai", "こども家庭庁 児童手当制度のご案内")]
      },
      {
        id: "shussan_ichijikin", title: "出産育児一時金", short: "出産育児一時金",
        who: ["family"], office: "kenpo", cat: "kyufu",
        amount: "1 児につき 50 万円。産科医療補償制度に未加入の医療機関等での出産は 48.8 万円", max: 500000, maxKind: "給付",
        cond: "公的医療保険に加入していて、妊娠 4 か月（85 日）以上で出産したこと",
        call: "通年", anytime: true, deadlineNote: "出産のつど。退職後は資格喪失後 6 か月以内の出産が条件", usual: "出産のつど",
        summary: "出産の費用にあてるお金が健康保険から出る。直接支払制度を使うと、窓口で払うのは差額だけになる。",
        how: "出産する医療機関で直接支払制度の契約を結ぶ。使わないときは出産後に加入先の健康保険へ申請する。",
        cautions: ["申請の時効は未確認"],
        sources: [src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryouhoken/shussan/index.html", "厚生労働省 出産育児一時金等について"), src("https://www.kyoukaikenpo.or.jp/faq/benefit/006/index.html", "協会けんぽ 子どもが生まれたとき")]
      },
      {
        id: "ikukyu_kyufu", title: "育児休業給付金・出生時育児休業給付金・出生後休業支援給付金", short: "育休の給付金",
        who: ["emp", "family"], office: "kaisha", org: "勤務先を通してハローワーク", cat: "kyufu",
        amount: "休業開始時賃金日額 × 日数 × 67%（育休 181 日目からは 50%）。条件を満たすと最大 28 日分は 13% を上乗せし、合わせて 80%。30 日あたりの上限は 67% で 332,454 円、50% で 248,100 円", max: 332454, maxKind: "給付",
        cond: "雇用保険の被保険者で、休業開始前 2 年間に賃金支払基礎日数 11 日以上の月が 12 か月以上あること。上乗せは本人が通算 14 日以上休み、配偶者も 14 日以上休むなどの場合",
        call: "令和 8 年 8 月 1 日〜令和 9 年 7 月 31 日の額", anytime: true,
        deadlineNote: "休業のつど。出生時育児休業給付金は、申請できる日から 2 か月を経過する日の属する月の末日まで", usual: "上限額は毎年 8 月 1 日に改定",
        summary: "育休中に賃金の 67%（半年後は 50%）が出る。両親とも 14 日以上休むと 28 日分は手取り 10 割相当になる。",
        how: "勤務先を通して、事業所を管轄するハローワークへ支給申請書を出す。",
        cautions: ["上限の額は、育児休業給付金（67%）の 30 日あたりの上限", "休業中に賃金が 80% 以上支払われると支給されない", "産後パパ育休は子の出生後 8 週間以内に 4 週間まで（2 回に分割可）。上限は 28 日で 310,290 円"],
        sources: [src("https://www.mhlw.go.jp/content/11600000/001461102.pdf", "厚生労働省 育児休業等給付の内容と支給申請手続"), src("https://www.mhlw.go.jp/content/001728499.pdf", "厚生労働省 令和 8 年 8 月 1 日から支給限度額が変更になります")]
      },
      {
        id: "ikuji_jitan_kyufu", title: "育児時短就業給付金", short: "育児時短給付",
        who: ["emp", "family"], office: "kaisha", org: "勤務先を通してハローワーク", cat: "kyufu",
        amount: "時短で働いた月に支払われた賃金 × 10%。賃金と給付の合計が時短開始時の賃金を超えないよう率を調整する", max: null, amountShort: "賃金の 10%",
        cond: "2 歳未満の子を育てるために週の所定労働時間を短くして働く雇用保険の被保険者。育休給付の対象の育休から続けて時短を始めたか、開始前 2 年間に被保険者期間が 12 か月あること",
        call: "令和 8 年 8 月 1 日〜令和 9 年 7 月 31 日の額", anytime: true, deadlineNote: "支給は子が 2 歳になる日の前日の属する月まで。申請の期限は未確認", usual: "限度額は毎年 8 月 1 日に改定",
        summary: "2 歳未満の子のために時短で働くと、その月の賃金の 10% が上乗せされる。",
        how: "勤務先を通して、事業所を管轄するハローワークへ申請する。",
        cautions: ["その月の賃金が 484,121 円以上のとき、または算定額が 2,562 円以下のときは支給されない", "短縮後の週の所定労働時間が 20 時間未満になると、原則として対象外"],
        sources: [src("https://www.mhlw.go.jp/content/11600000/001395102.pdf", "厚生労働省 育児時短就業給付の内容と支給申請手続"), src("https://www.mhlw.go.jp/content/001728499.pdf", "厚生労働省 令和 8 年 8 月 1 日から支給限度額が変更になります")]
      },
      {
        id: "kaigo_kyugyo_kyufu", title: "介護休業給付金", short: "介護休業給付金",
        who: ["emp"], office: "kaisha", org: "勤務先を通してハローワーク", cat: "kyufu",
        amount: "休業開始時賃金日額 × 支給日数 × 67%。1 支給単位期間（1 か月）の上限は 366,222 円", max: 366222, maxKind: "給付",
        cond: "雇用保険の被保険者が、2 週間以上常に介護が必要な家族（配偶者・父母・子・配偶者の父母・祖父母・兄弟姉妹・孫）のために介護休業をとること。休業開始前 2 年間に被保険者期間が 12 か月以上",
        call: "令和 8 年 8 月 1 日からの額", anytime: true, deadlineNote: "休業のつど。同じ家族について 93 日を限度に 3 回まで。申請の期限は未確認", usual: "上限額は毎年 8 月 1 日に改定",
        summary: "家族の介護で仕事を休むと、賃金の 67% が最大 93 日分出る。",
        how: "勤務先を通して、事業所を管轄するハローワークへ申請する。",
        cautions: ["上限は令和 8 年 8 月 1 日に 356,574 円から 366,222 円に上がった", "休業中に賃金が 80% 以上支払われると支給されない"],
        sources: [src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/0000158665.html", "厚生労働省 介護休業給付について"), src("https://www.mhlw.go.jp/content/001728499.pdf", "厚生労働省 令和 8 年 8 月 1 日から支給限度額が変更になります")]
      },
      {
        id: "kogaku_ryoyohi", title: "高額療養費", short: "高額療養費",
        who: ["any"], office: "kenpo", cat: "kyufu",
        amount: "月の自己負担が上限を超えた分が戻る。70 歳未満の上限（令和 8 年 8 月〜令和 9 年 7 月）: 年収約 370 万〜770 万円は 85,800 円＋（医療費−286,000 円）×1%、〜約 370 万円は 61,500 円、住民税非課税は 36,900 円、年収約 770 万〜1,160 万円は 179,100 円＋1%、約 1,160 万円〜は 270,300 円＋1%",
        max: null, amountShort: "上限を超えた分",
        cond: "公的医療保険の加入者で、同じ月の自己負担が所得区分ごとの上限を超えたこと",
        call: "令和 8 年 8 月〜令和 9 年 7 月診療分", anytime: true, deadlineNote: "診療のつど。申請の時効は未確認", usual: "年間上限の 1 年は 8 月から翌年 7 月まで",
        summary: "医療費の自己負担に月ごとの上限があり、超えた分は保険から出る。令和 8 年 8 月から年単位の上限もできた。",
        how: "マイナ保険証か限度額適用認定証を窓口で見せる。後から戻してもらうときは加入先の健康保険へ申請する。",
        cautions: [
          "令和 8 年 8 月に月の上限が上がった（例: 年収約 370 万〜770 万円は 80,100 円＋1% から 85,800 円＋1% へ）",
          "多数回該当（直近 12 か月で 4 回目から）は据え置きで、上の区分から順に 140,100 円・93,000 円・44,400 円・44,400 円・24,600 円",
          "年単位の上限は、同じ順に 168 万円・111 万円・53 万円・53 万円・29 万円",
          "令和 9 年 8 月に所得区分が細かくなる（例: 年収約 650 万〜770 万円は 110,400 円＋1%、約 260 万〜370 万円は 69,600 円）"
        ],
        sources: [src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/iryouhoken/juuyou/kougakuiryou/index.html", "厚生労働省 高額療養費制度を利用される皆さまへ"), src("https://www.mhlw.go.jp/content/001729632.pdf", "厚生労働省 高額療養費制度に関する参考資料")]
      },
      {
        id: "shobyo_teatekin", title: "傷病手当金", short: "傷病手当金",
        who: ["emp"], office: "kenpo", cat: "kyufu",
        amount: "1 日あたり、支給開始前 12 か月の標準報酬月額の平均 ÷ 30 × 2/3", max: null, amountShort: "給与の約 2/3",
        cond: "業務外の病気やけがの療養で働けず、連続する 3 日間を含めて 4 日以上休み、その間の給与が出ないこと",
        call: "通年", anytime: true, deadlineNote: "休んだ期間ごとに申請。支給は開始日から通算 1 年 6 か月。申請の時効は未確認", usual: "休んだ期間ごとに申請",
        summary: "病気やけがで仕事を休み給与が出ないとき、健康保険からおよそ給与の 3 分の 2 が出る。",
        how: "健康保険傷病手当金支給申請書を、加入している協会けんぽ支部（または健康保険組合）へ出す。",
        cautions: ["最初の 3 日間は待期で支給されない", "給与が出ても傷病手当金より少なければ差額が出る", "国民健康保険には、ふつうこの手当が無い"],
        sources: [src("https://www.kyoukaikenpo.or.jp/g3/sb3040/r139/", "協会けんぽ 病気やケガで会社を休んだとき")]
      },
      {
        id: "kyoiku_kunren_kyufu", title: "教育訓練給付金（一般・特定一般・専門実践）", short: "教育訓練給付金",
        who: ["emp", "learn"], office: "hello", cat: "kyufu",
        amount: "一般は経費の 20%（上限 10 万円）。特定一般は 40%（上限 20 万円）、資格取得と就職で 50%（上限 25 万円）。専門実践は 50%（年上限 40 万円）、資格取得と就職で 70%（年上限 56 万円）、賃金が 5% 以上上がると 80%（年上限 64 万円）", max: 1920000, maxKind: "給付",
        cond: "雇用保険の加入期間が 3 年以上。初めてのときは一般・特定一般が 1 年以上、専門実践が 2 年以上。厚生労働大臣の指定講座を修了すること",
        call: "通年", anytime: true, deadlineNote: "修了日の翌日から 1 か月以内に申請。専門実践は 6 か月ごとの期間の末日から 1 か月以内", usual: "講座の開講に合わせて",
        summary: "指定の講座を自分で払って修了すると、受講費用の 20〜80% が戻る。",
        how: "住所を管轄するハローワークへ支給申請書を出す。",
        cautions: ["上限の 192 万円は、専門実践の最大 3 年間の合計", "特定一般と専門実践は、訓練前キャリアコンサルティングを受け、受講開始日の 2 週間前までに受給資格確認が要る", "70%・80% と特定一般の 50% は、令和 6 年 10 月以降に開講した講座が対象"],
        sources: [src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/jinzaikaihatsu/kyouiku.html", "厚生労働省 教育訓練給付制度"), src("https://www.hellowork.mhlw.go.jp/insurance/insurance_education.html", "ハローワーク 教育訓練給付制度")]
      },
      {
        id: "kyoiku_kunren_kyuka_kyufu", title: "教育訓練休暇給付金", short: "訓練休暇給付金",
        who: ["emp", "learn"], office: "hello", cat: "kyufu",
        amount: "休暇開始前 6 か月の賃金日額から、失業給付と同じ方法で決めた日額。日数は加入 5 年以上 10 年未満で 90 日、10 年以上 20 年未満で 120 日、20 年以上で 150 日", max: null, amountShort: "失業給付と同じ日額",
        cond: "雇用保険の一般被保険者で、加入期間が 5 年以上。就業規則などの制度に基づき、事業主の承認を得て、教育訓練のための無給の休暇を連続 30 日以上とること",
        call: "通年", anytime: true, deadlineNote: "休暇をとるつど。受給できるのは休暇開始日から 1 年間。開始後は 30 日ごとに認定申告書を出す", usual: "休暇をとるつど",
        summary: "会社を辞めずに学ぶための無給の休暇をとると、失業給付にあたる額が出る。",
        how: "事業主が賃金月額証明書をハローワークへ出し、本人は支給申請書を住所を管轄するハローワークへ出す。",
        cautions: ["受給すると、それまでの被保険者期間がリセットされ、しばらく失業給付などを受けられない", "会社の就業規則などに休暇制度が無いと使えない", "業務命令で受ける訓練は対象外"],
        sources: [src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/koyou/koyouhoken/kyukakyufukin.html", "厚生労働省 教育訓練休暇給付金"), src("https://www.mhlw.go.jp/content/001543278.pdf", "厚生労働省 教育訓練休暇給付金のご案内")]
      },
      {
        id: "kihon_teate_saishushoku", title: "失業給付（基本手当）と再就職手当", short: "失業給付",
        who: ["emp", "learn"], office: "hello", cat: "kyufu",
        amount: "基本手当は 1 日あたり賃金日額のおよそ 50〜80%（60〜64 歳は 45〜80%）。日額の上限（令和 8 年 8 月 1 日現在）は 30 歳未満 7,450 円、30〜44 歳 8,270 円、45〜59 歳 9,110 円、60〜64 歳 7,830 円。再就職手当は、支給残日数 × 基本手当日額 × 70% か 60%",
        max: null, amountShort: "賃金の 50〜80%",
        cond: "雇用保険に入っていた 65 歳未満の人が離職し、働く意思と能力があって求職していること。再就職手当は、安定した職業に就き、支給残日数が所定給付日数の 3 分の 1 以上あること", ageMax: 64,
        call: "令和 8 年 8 月 1 日からの額", anytime: true, deadlineNote: "離職のつど。受給期間は原則、離職の翌日から 1 年間（病気や出産などで延長でき、最長 3 年）", usual: "上限額は毎年 8 月 1 日に改定",
        summary: "離職した人に求職中の生活費が 90〜360 日分出る。早く再就職すると残りの 60〜70% がまとめて出る。",
        how: "離職票を持って、住所を管轄するハローワークで求職の申込みをする。",
        cautions: ["自己都合の退職の給付制限の期間は未確認", "再就職後の賃金が離職前より低いときは、6 か月働くと就業促進定着手当が出る"],
        sources: [src("https://www.hellowork.mhlw.go.jp/insurance/insurance_basicbenefit.html", "ハローワーク 基本手当について"), src("https://www.hellowork.mhlw.go.jp/insurance/insurance_stepup.html", "ハローワーク 就職促進給付")]
      },
      {
        id: "kyushokusha_shien", title: "求職者支援制度（職業訓練受講給付金）", short: "求職者支援",
        who: ["learn", "solo"], office: "hello", cat: "kyufu",
        amount: "職業訓練受講手当が月 10 万円。通所手当は定期代など（月の上限 42,500 円）、寄宿手当は月 10,700 円", max: 100000, maxKind: "給付",
        cond: "本人の収入が月 8 万円以下、世帯の収入が月 30 万円以下、世帯の金融資産が 300 万円以下。いまの住まい以外に土地・建物を持たず、訓練の全日に出席すること",
        call: "通年", anytime: true, deadlineNote: "訓練コースの開講に合わせて。1 か月ごとに支給申請する", usual: "訓練コースの開講に合わせて",
        summary: "雇用保険を受けられない人が、無料の職業訓練を受けながら月 10 万円の給付を受けられる制度。",
        how: "ハローワークで職業相談を受けてから、支給申請をする。",
        cautions: ["上限の 10 万円は、職業訓練受講手当の月額", "やむを得ない理由の欠席は証明が要り、その場合も 8 割以上の出席が必要"],
        sources: [src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/koyou/kyushokusha_shien/index.html", "厚生労働省 求職者支援制度のご案内")]
      },
      {
        id: "jukyo_kakuho_kyufukin", title: "住居確保給付金（家賃補助）", short: "住居確保給付金",
        who: ["any", "solo"], office: "shiku", cat: "kyufu",
        amount: "実際の家賃の額。上限は市区町村ごとの額（生活保護の住宅扶助額）", max: null, amountShort: "家賃の額（上限あり）",
        cond: "主に生計を支える人が離職・廃業から 2 年以内、または本人の都合によらず収入が同じ程度まで減ったこと。世帯の収入と預貯金が基準以下で、求職活動をすること",
        call: "通年", anytime: true, deadlineNote: "いつでも相談できる。原則 3 か月。延長は 2 回までで、最大 9 か月", usual: "いつでも相談できる",
        summary: "離職などで家賃を払えなくなりそうな人に、家賃にあたる額を一定の期間出す制度。",
        how: "住んでいる市区町村の申請・相談窓口へ申請する。",
        cautions: ["金額と資産の基準は市区町村と世帯の人数で変わる"],
        sources: [src("https://corona-support.mhlw.go.jp/jukyokakuhokyufukin/index.html", "厚生労働省 住居確保給付金")]
      },
      {
        id: "koko_shugaku_shienkin", title: "高等学校等就学支援金（新制度）", short: "高校就学支援金",
        who: ["family"], office: "gakko", cat: "kyufu",
        amount: "授業料にあてる支援。年の上限は私立（全日制等）45 万 7,200 円、私立（通信制）33 万 7,200 円、公立（全日制等）11 万 8,800 円", max: 457200, maxKind: "給付",
        cond: "高校などに在学し、国内に住所がある生徒（国籍・在留資格の要件あり）。所得の上限なし",
        call: "令和 8 年度（2026 年度）", deadline: null, deadlineNote: "締切は学校・都道府県が案内する", usual: "入学時の 4 月ごろ。在校生は学校の案内の時期",
        summary: "令和 8 年度から所得制限がなくなり、世帯年収に関わらず高校の授業料の支援を受けられる。",
        how: "学校から配られる ID で、オンライン（e-Shien）から申請する。",
        cautions: ["申請しないと受けられない", "支給が決まるまで授業料をいったん払い、後で戻る学校がある", "令和 8 年度に私立の上限が 39 万 6,000 円から 45 万 7,200 円に上がった"],
        sources: [src("https://www.mext.go.jp/content/000439495.pdf", "文部科学省 令和 8 年度版 高校生の「授業料支援制度」が新しくなります"), src("https://www.mext.go.jp/a_menu/shotou/mushouka/index.htm", "文部科学省 高校生等への修学支援")]
      },
      {
        id: "tashi_daigaku_mushoka", title: "高等教育の修学支援新制度（多子世帯の授業料等の無償化）", short: "多子の大学無償",
        who: ["family"], office: "gakko", cat: "kyufu",
        amount: "私立大学は授業料を年 70 万円まで、入学金を 26 万円まで減免。現金ではなく、学校の授業料が減る", max: 700000, maxKind: "給付",
        cond: "子を 3 人以上同時に扶養している世帯の学生。所得制限なし。対象は要件を満たす大学・短大・高専（4・5 年）・専門学校",
        call: "令和 8 年度", deadline: null, deadlineNote: "締切は学校ごと", usual: "予約採用は高校 3 年の 4 月下旬から。在学採用は春が 4 月から、秋が 9 月から",
        summary: "扶養する子が 3 人以上の世帯は、所得に関わらず大学などの授業料と入学金が国の決めた額まで減免される。",
        how: "在学する学校を通して、日本学生支援機構へ申し込む。",
        cautions: ["上限の 70 万円は、私立大学の授業料の年の上限。国公立・短大・専門学校は額が違う", "扶養する子が 2 人になると多子世帯の支援は終わる", "採用後は学修意欲と成果を毎年確かめる"],
        sources: [src("https://www.mext.go.jp/a_menu/koutou/hutankeigen/index.htm", "文部科学省 高等教育の修学支援新制度"), src("https://www.mext.go.jp/content/20260904-mxt_gakushi01-100001505_6.pdf", "文部科学省 多子世帯への授業料等無償化に係る FAQ")]
      },
      // ── 補助金（家・車・省エネ） ──
      {
        id: "mirai_eco_shinchiku", title: "みらいエコ住宅 2026 事業（新築）", short: "みらいエコ新築",
        who: ["home", "family"], office: "jimu", cat: "hojo",
        amount: "1 戸あたり、GX 志向型住宅は 110 万円（寒い地域は 125 万円）、長期優良住宅は 75 万円（同 80 万円）、ZEH 水準住宅は 35 万円（同 40 万円）。長期優良住宅は古家の除却で 20 万円を加算", max: 1250000, maxKind: "補助",
        cond: "GX 志向型は世帯を問わない。長期優良・ZEH 水準は子育て世帯か若者夫婦世帯。2025-11-28 以降に基礎工事に着手した、床面積 50〜240 ㎡の住宅",
        call: "2026 年（令和 7 年度補正予算）", opens: "2026-03-31", deadline: "2026-12-31",
        deadlineNote: "交付申請の受付の終わり。予算の上限に達するとその時点で終わる（2026-12-24 0 時の時点で、GX 志向型は予算の 82%、長期優良・ZEH 水準は 62%）。長期優良住宅の注文住宅などは、2027-01-01 以降の追加受付がある（注意点）", usual: "例年、3 月下旬に受付が始まり 12 月末まで",
        summary: "省エネ性能の高い家を新築・購入すると、1 戸あたり最大 125 万円の補助が出る。",
        how: "登録された建築事業者・販売事業者が申請する。自分では申請できない。",
        cautions: ["注文住宅の ZEH 水準は 2026-09-30 で交付申請を終了", "子育て世帯は 18 歳未満の子がいる世帯、若者夫婦世帯は夫婦のどちらかが 39 歳以下の世帯",
          "追加受付（2027-01-01 以降。同じ 2026 事業の中）: 注文住宅は長期優良住宅だけで、遅くとも 2027-03-31 まで。新築分譲・賃貸の欄もある。GX 志向型・注文住宅の ZEH 水準・リフォームは対象外。細かい条件は公式のページで確かめる",
          "2027 年の後継の事業の発表は、2026-12-25 の時点で見つからなかった"],
        sources: [src("https://mirai-eco2026.mlit.go.jp/", "みらいエコ住宅 2026 事業（公式）", false, D2), src("https://mirai-eco2026.mlit.go.jp/additional/new-house/", "みらいエコ住宅 2026 事業 新築の追加受付", false, D2), src("https://mirai-eco2026.mlit.go.jp/about/", "みらいエコ住宅 2026 事業 事業概要")]
      },
      {
        id: "mirai_eco_reform", title: "みらいエコ住宅 2026 事業（リフォーム）", short: "みらいエコ改修",
        who: ["home"], office: "jimu", cat: "hojo",
        amount: "1 戸あたりの上限は、平成 3 年以前の新築で 100 万円または 50 万円、平成 4〜28 年の新築で 80 万円または 40 万円（改修後の省エネ水準による）", max: 1000000, maxKind: "補助",
        cond: "平成 28 年 12 月 31 日以前に新築された住宅の省エネ改修で、2025-11-28 以降に着手したもの。1 回の申請の合計が 5 万円以上",
        call: "2026 年（令和 7 年度補正予算）", deadline: "2026-12-31",
        deadlineNote: "交付申請の受付の終わり。予算の上限に達するとその時点で終わる（2026-12-24 0 時の時点で予算の 26%）", usual: "例年、3 月下旬に受付が始まり 12 月末まで",
        summary: "古い家を断熱などで省エネ改修すると、家の古さと改修後の性能に応じて最大 100 万円の補助が出る。",
        how: "登録された工事施工業者が申請する。自分では申請できない。",
        cautions: ["世帯を問わない", "年末が期限なので、工事と申請が間に合うか施工業者に確かめる", "2027-01-01 以降の追加受付は新築だけで、リフォームは対象外", "2027 年の後継の事業の発表は、2026-12-25 の時点で見つからなかった"],
        sources: [src("https://mirai-eco2026.mlit.go.jp/", "みらいエコ住宅 2026 事業（公式）", false, D2), src("https://mirai-eco2026.mlit.go.jp/about/", "みらいエコ住宅 2026 事業 事業概要")]
      },
      {
        id: "mado_renove_2026", title: "先進的窓リノベ 2026 事業", short: "窓リノベ 2026",
        who: ["home"], office: "jimu", cat: "hojo",
        amount: "製品の性能・大きさと住宅の建て方ごとに決まった定額の合計。住宅 1 戸あたりの上限は 100 万円", max: 1000000, maxKind: "補助",
        cond: "ガラス交換・内窓設置・外窓交換の工事（ドア交換は窓と同じ契約のときだけ）。2025-11-28 以降に着手し、1 申請の補助額の合計が 5 万円以上",
        call: "2026 年（令和 7 年度補正予算）", opens: "2026-03-31", deadline: "2026-12-31",
        deadlineNote: "交付申請の受付の終わり。予算の上限に達するとその時点で終わる（2026-12-24 0 時の時点で予算の 51%）", usual: "例年、3 月下旬に受付が始まり 12 月末まで",
        summary: "窓を断熱性能の高いものに替える工事に、1 戸あたり最大 100 万円の補助が出る。",
        how: "登録された施工業者が申請する。自分では申請できない。",
        cautions: ["年末が期限なので、工事と申請が間に合うか施工業者に確かめる", "2027 年の後継の事業の発表は、2026-12-25 の時点で見つからなかった"],
        sources: [src("https://window-renovation2026.env.go.jp/", "先進的窓リノベ 2026 事業（公式）", false, D2), src("https://window-renovation2026.env.go.jp/about/", "先進的窓リノベ 2026 事業 事業概要")]
      },
      {
        id: "kyuto_shoene_2026", title: "給湯省エネ 2026 事業", short: "給湯省エネ 2026",
        who: ["home"], office: "jimu", cat: "hojo",
        amount: "1 台あたり、エコキュートは基本 7 万円＋性能加算 3 万円、ハイブリッド給湯機は基本 10 万円＋性能加算 2 万円、エネファームは 17 万円。古い電気蓄熱暖房機・電気温水器の撤去に加算", max: 170000, maxKind: "補助",
        cond: "対象の高効率給湯器を、2025-11-28 以降に着工して設置すること。エコキュートは戸建で 2 台まで、共同住宅などで 1 台まで",
        call: "2026 年（令和 7 年度補正予算）", opens: "2026-03-31", deadline: "2026-12-31",
        deadlineNote: "交付申請の受付の終わり。予算の上限に達するとその時点で終わる（2026-12-24 0 時の時点で予算の 72%）", usual: "例年、3 月下旬に受付が始まり 12 月末まで",
        summary: "エコキュートなどの高効率給湯器を入れると、1 台あたり 7 万〜17 万円の補助が出る。",
        how: "登録された販売・施工業者が申請する。自分では申請できない。",
        cautions: ["上限の 17 万円は 1 台あたりの最大（エネファーム）で、撤去の加算は含まない", "エコキュートの額は、公式の概要ページの読み（7 万円＋3 万円）と、メーカーの案内（基本 6 万円・最大 12 万円。検索の要約）が違う。機種ごとの額は販売店に確かめる", "2027 年の後継の事業の発表は、2026-12-25 の時点で見つからなかった"],
        sources: [src("https://kyutou-shoene2026.meti.go.jp/", "給湯省エネ 2026 事業（公式）", false, D2), src("https://kyutou-shoene2026.meti.go.jp/about/", "給湯省エネ 2026 事業 事業概要")]
      },
      {
        id: "cev_hojokin", title: "CEV 補助金（クリーンエネルギー自動車導入促進補助金・車両）", short: "CEV 補助金",
        who: ["home"], office: "jimu", org: "次世代自動車振興センター", cat: "hojo",
        amount: "車種ごとに決まった額（上限の額は公式のページで読めず未確認）", max: null, amountShort: "車種ごとの額",
        cond: "対象の電気自動車・プラグインハイブリッド車・燃料電池車を新車で買う（リースを含む）個人・法人など。中古車は対象外。原則 4 年または 3 年の保有義務",
        call: "令和 7 年度補正予算", deadline: "2026-11-20",
        deadlineNote: "受付は終了済み。予算の残りが少なくなり、2026-11-20 到着分で終わった", usual: "予算が尽きると年度の途中で終わる",
        summary: "電気自動車などの新車の購入に国が出す補助金。今年度分は 2026-11-20 で受付を終えた。",
        how: "車両の登録と代金の支払いを済ませてから、次世代自動車振興センターへ申請する（オンラインか郵送）。",
        cautions: ["令和 9 年度の対応に「決定している事項はない」と、センターが書いている（2026-12-25 確認）", "検索の要約では、EV 125 万円＋加算、軽 EV 55 万円＋加算、PHEV 80 万円＋加算、FCV 145 万円＋加算（公式のページでは未確認）"],
        sources: [src("https://www.cev-pc.or.jp/", "次世代自動車振興センター"), src("https://www.cev-pc.or.jp/notice/pdf/cev/R7hosei_CEVshinsei-uketsukeshuryo_oshirase_20261120.pdf", "次世代自動車振興センター CEV 補助金（車両）申請受付終了について", false, D2)]
      },
      // ── 事業者の節税・助成金 ──
      {
        id: "aoiro_tokubetsu_kojo", title: "青色申告特別控除", short: "青色申告特別控除",
        who: ["solo"], office: "zeimu", cat: "jigyo",
        amount: "2026 年分は、所得から 65 万円・55 万円・10 万円のいずれかを引ける。2027 年分からは 75 万円・65 万円・10 万円になる", max: 650000, maxKind: "控除",
        cond: "55 万円は、事業所得か事業的規模の不動産所得があり、複式簿記で記帳し、貸借対照表と損益計算書を付けて期限内に申告する人。65 万円は、それに加えて e-Tax で申告するか、優良な電子帳簿で保存する人。どちらにも当たらない青色申告者は 10 万円",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: "2026 年分の確定申告の期限。55 万円・65 万円はこの日までの申告が条件", usual: "毎年 2 月 16 日〜3 月 15 日の確定申告",
        summary: "青色申告をする人が、帳簿の付け方と申告の仕方に応じて所得から決まった額を引ける。",
        how: "確定申告書に青色申告決算書（貸借対照表・損益計算書）を付けて出す。",
        cautions: [
          "2027 年分から、複式簿記と e-Tax で 65 万円、さらに優良な電子帳簿で最大 75 万円になる（令和 8 年度改正）",
          "2027 年分から、簡易簿記の人で 2 年前の事業・不動産の収入が 1,000 万円を超えると 10 万円の控除も受けられない",
          "現金主義の特例を選んでいる人は 55 万円・65 万円を使えない"
        ],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2072.htm", "国税庁 No.2072 青色申告特別控除"), src("https://www.nta.go.jp/taxes/shiraberu/shinkoku/kojin_jigyo/0026004-012.pdf", "国税庁 簡易簿記による 10 万円の青色申告特別控除を適用している皆様へ")]
      },
      {
        id: "aoiro_shonin_kaigyo", title: "青色申告の承認申請と開業届", short: "青色の申請・開業届",
        who: ["solo"], office: "zeimu", cat: "jigyo",
        amount: "お金が出る制度ではない。期限までに出すと、その年分から青色申告の特典を使える", max: null, amountShort: "青色の特典の入口",
        cond: "事業所得・不動産所得・山林所得のある人",
        call: "2027 年分から青色にする場合", deadline: "2027-03-15",
        deadlineNote: "届出の期限。青色にしたい年の 3 月 15 日まで。その年の 1 月 16 日以後に開業した人は、開業の日から 2 か月以内", usual: "毎年 3 月 15 日まで（新しく開業した人は開業から 2 か月以内）",
        summary: "青色申告をするには、先に「所得税の青色申告承認申請書」を税務署へ出しておく。",
        how: "青色申告承認申請書と個人事業の開業・廃業等届出書を、納税地の税務署へ出す（e-Tax でも出せる）。",
        cautions: ["期限を過ぎると、その年分は白色申告になる", "開業届の期限は、開業した年分の確定申告の期限まで"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2070.htm", "国税庁 No.2070 青色申告制度"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2090.htm", "国税庁 No.2090 新たに事業を始めたときの届出など")]
      },
      {
        id: "aoiro_senjusha_sonshitsu", title: "青色事業専従者給与と純損失の繰越し", short: "専従者給与・繰越",
        who: ["solo"], office: "zeimu", cat: "jigyo",
        amount: "家族に払う給与を、届け出た額の範囲で必要経費にできる。赤字（純損失）は翌年から 3 年間繰り越して所得から引ける", max: null, amountShort: "家族の給与を経費に",
        cond: "青色申告者であること。専従者は、生計を一にする配偶者や親族で、15 歳以上、その事業に専ら従事する人。給与は労務の対価として適正な額",
        call: "毎年分", anytime: true, deadlineNote: "専従者給与は先に届出書を出す（届出書の期限は未確認）", usual: "確定申告の時期（2 月 16 日〜3 月 15 日）",
        summary: "青色申告の特典。家族への給与を経費にでき、赤字を翌年以後 3 年間の黒字と相殺できる。",
        how: "専従者給与は届出書を税務署へ出し、純損失は確定申告書で繰り越す。",
        cautions: ["専従者給与をもらう人は、配偶者控除・扶養控除の対象になれない", "前年も青色申告なら、繰越しに代えて前年分へ繰り戻して所得税の還付を受けられる"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/2070.htm", "国税庁 No.2070 青色申告制度")]
      },
      {
        id: "kanai_rodosha_tokurei", title: "家内労働者等の必要経費の特例", short: "家内労働者の特例",
        who: ["solo"], office: "zeimu", cat: "jigyo",
        amount: "実際の経費が少なくても、必要経費として 69 万円まで引ける（2026 年分）", max: 690000, maxKind: "控除",
        cond: "家内労働者、外交員、集金人、電力量計の検針人のほか、特定の相手に続けて人的役務を提供する人",
        call: "2026 年分〔令和 8 年分〕", deadline: "2027-03-15", deadlineNote: "2026 年分の確定申告の期限", usual: "毎年 2 月 16 日〜3 月 15 日の確定申告",
        summary: "内職や、特定の相手に続けて役務を出す人は、経費が少なくても決まった額まで必要経費にできる。",
        how: "確定申告書に、この特例の計算書を付ける。",
        cautions: ["額は、令和 2〜6 年分が 55 万円、令和 7 年分が 65 万円、令和 8 年分が 69 万円（改正で上がった）", "給与の収入もある人は、引ける額が減る"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shotoku/1810.htm", "国税庁 No.1810 家内労働者等の必要経費の特例"), src("https://www.nta.go.jp/publication/pamph/gensen/2026kaisei.pdf", "国税庁 源泉所得税の改正のあらまし（令和 8 年 4 月）")]
      },
      {
        id: "kojin_jigyozei_jigyonushi_kojo", title: "個人事業税の事業主控除", short: "事業主控除 290 万",
        who: ["solo"], office: "shiku", org: "都道府県税事務所", cat: "jigyo",
        amount: "個人事業税を計算するとき、所得から年 290 万円を引ける", max: 2900000, maxKind: "控除",
        cond: "個人事業税がかかる業種（法定の 70 業種）の個人事業主。営業が 1 年未満なら月割",
        call: "毎年", anytime: true, deadlineNote: "手続きは要らない。納期限は原則 8 月 31 日と 11 月 30 日", usual: "8 月に納税通知書が届き、8 月と 11 月に納める",
        summary: "事業の所得が年 290 万円以下なら、個人事業税はかからない。",
        how: "所得税の確定申告か住民税の申告をしていれば、個人事業税の申告は要らない。",
        cautions: ["税率は業種により 3%〜5%", "個人事業税には青色申告特別控除が無く、その額を所得に足し戻して計算する", "東京都主税局のページで確かめた（納期などは都の書き方）"],
        sources: [src("https://www.tax.metro.tokyo.lg.jp/kazei/work/kojin_ji", "東京都主税局 個人事業税")]
      },
      {
        id: "shogaku_genka_shokyaku", title: "中小企業者等の少額減価償却資産の特例", short: "少額償却の特例",
        who: ["solo", "corp"], office: "zeimu", cat: "jigyo",
        amount: "取得価額 40 万円未満の資産を、買って使い始めた年度に全額損金にできる。年 300 万円まで", max: 3000000, maxKind: "控除",
        cond: "青色申告をする中小企業者など。常時使用する従業員が 400 人以下",
        call: "2026-04-01 以後に取得した資産は 40 万円未満（それより前は 30 万円未満）", opens: "2026-04-01", deadline: "2029-03-31",
        deadlineNote: "制度の適用期限。この日までに取得して事業に使ったものが対象", usual: "決算・確定申告のとき",
        summary: "40 万円未満の備品などを、何年にも分けずに一度に経費にできる。",
        how: "申告書に明細書を付けて申告する。",
        cautions: ["令和 8 年度改正で、基準が 30 万円未満から 40 万円未満に上がり、従業員数の基準が 500 人以下から 400 人以下に下がった", "法人税のページで確かめた。個人事業主の同じ特例は未確認", "この特例とは別の、だれでも使える決まりも上がる予定: 全額を損金にできる資産は 10 万円未満 → 13 万円未満、3 年で均等に償却する一括償却資産は 20 万円未満 → 26 万円未満。始まる日は、読んだ所には書かれていない" + TAIKOU9_NOTE],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/hojin/5408.htm", "国税庁 No.5408 中小企業者等の少額減価償却資産の取得価額の損金算入の特例"), TAIKOU9()]
      },
      {
        id: "keiei_safety_kyosai", title: "経営セーフティ共済（中小企業倒産防止共済）", short: "セーフティ共済",
        who: ["solo", "corp"], office: "kyosai", cat: "jigyo",
        amount: "掛金（月 5,000 円〜20 万円）を、法人は損金、個人事業主は必要経費にできる。積み立ては総額 800 万円まで", max: 8000000, maxKind: "控除",
        cond: "中小企業者（法人・個人事業主）",
        call: "通年", anytime: true, deadlineNote: "いつでも加入できる", usual: "いつでも加入できる",
        summary: "取引先が倒産したときに、掛金総額の 10 倍（最高 8,000 万円）まで借りられる共済。掛金は経費になる。",
        how: "中小機構の代理店や金融機関の窓口で加入を申し込む。",
        cautions: ["2024-10-01 以後に解約して再加入すると、解約の日から 2 年間に払う掛金は損金・必要経費にできない", "解約手当金は、40 か月以上で全額が戻る。12 か月未満は掛け捨て", "総額 800 万円は検索の要約で確かめた"],
        sources: [src("https://www.smrj.go.jp/kyosai/tkyosai/about/features/index.html", "中小機構 経営セーフティ共済 制度の概要")]
      },
      {
        id: "keiei_kyoka_toshi_sokushin", title: "中小企業経営強化税制・中小企業投資促進税制", short: "設備投資の税制",
        who: ["solo", "corp"], office: "zeimu", cat: "jigyo",
        amount: "経営強化税制は、即時償却か税額控除 7%（特定中小企業者等は 10%）。投資促進税制は、特別償却 30% か税額控除 7%。税額控除は法人税額の 20% まで", max: null, amountShort: "即時償却か 7〜10%",
        cond: "青色申告をする中小企業者など。経営強化税制は、認定を受けた経営力向上計画に載せた設備。機械装置は 1 台 160 万円以上など",
        call: "2027-03-31 までに取得して事業に使った設備", deadline: "2027-03-31", deadlineNote: "制度の適用期限（どちらも同じ日）。経営強化税制は 3 年、投資促進税制は 2 年延長の予定" + TAIKOU9_NOTE, usual: "決算・確定申告のとき",
        summary: "新しい設備を買ったとき、買った年に多く償却するか、税額から引くかを選べる。",
        how: "経営強化税制は先に経営力向上計画の認定を受け、申告書に明細書を付けて申告する。",
        cautions: ["投資促進税制の税額控除は、資本金 3,000 万円以下の法人などだけ", "法人税のページで確かめた。個人事業主の扱いは未確認",
          "経営強化税制は、延長のときに、労働生産性を上げる投資計画の設備（賃上げが 3% 以上の目標など）を加え、IoT 自販機・GPU サーバー・両替機（主な事業に使うものを除く）を外す予定。新しく加わる設備は、マイニング業に使うものも対象外" + TAIKOU9_NOTE],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/hojin/5434.htm", "国税庁 No.5434 中小企業経営強化税制"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/hojin/5433.htm", "国税庁 No.5433 中小企業投資促進税制"), TAIKOU9()]
      },
      {
        id: "invoice_tokurei", title: "インボイスの 2 割特例・3 割特例と、免税事業者からの仕入れの経過措置", short: "インボイスの特例",
        who: ["solo", "corp"], office: "zeimu", cat: "jigyo",
        amount: "2 割特例は、消費税の納税額を売上の税額の 2 割にできる。3 割特例は、個人事業者が 2027 年分・2028 年分に 3 割にできる。免税事業者からの仕入れは、2026 年 10 月から税額の 70% を控除できる", max: null, amountShort: "納税が売上税額の 2〜3 割",
        cond: "2 割特例・3 割特例は、免税事業者からインボイス発行事業者になった人で、基準期間の課税売上高が 1,000 万円以下。3 割特例は個人事業者だけ",
        call: "2 割特例は 2026-09-30 を含む課税期間まで（個人は 2026 年分まで）。3 割特例は 2027・2028 年分", deadline: "2028-12-31",
        deadlineNote: "制度の適用期限（3 割特例が使える 2028 年分の終わり）。仕入れの経過措置は 2031-09-30 まで", usual: "消費税の確定申告のとき",
        summary: "インボイスを機に課税事業者になった小さな事業者の納税を軽くする特例と、免税事業者から仕入れた側の控除の経過措置。",
        how: "2 割特例は、消費税の確定申告書で選ぶ（事前の届出は要らない）。",
        cautions: [
          "令和 8 年度改正で 3 割特例ができた。法人は使えない",
          "仕入れの経過措置は、2026-09-30 まで 80%、2026-10-01 から 2 年間 70%、2028-10-01 から 2 年間 50%、2030-10-01 から 1 年間 30%",
          "同じ免税事業者からの仕入れが年 1 億円を超える部分は、経過措置を使えない"
        ],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/invoice-review/index.htm", "国税庁 令和 8 年度税制改正特集（インボイス制度）"), src("https://www.nta.go.jp/taxes/shiraberu/zeimokubetsu/shohi/keigenzeiritsu/invoice_2tokurei.htm", "国税庁 2 割特例")]
      },
      {
        id: "kani_kazei_todokede", title: "消費税の簡易課税制度の選択届出", short: "簡易課税の届出",
        who: ["solo", "corp"], office: "zeimu", cat: "jigyo",
        amount: "仕入れの税額を、売上の税額に業種ごとのみなし仕入率（40%〜90%）を掛けて計算できる", max: null, amountShort: "みなし仕入率 40〜90%",
        cond: "基準期間（個人は前々年、法人は前々事業年度）の課税売上高が 5,000 万円以下の課税事業者",
        call: "2027 年分から使う個人事業者の場合", deadline: "2026-12-31",
        deadlineNote: "届出の期限。使いたい課税期間の初日の前日まで（法人は事業年度の初日の前日）", usual: "個人は毎年 12 月 31 日まで",
        summary: "届出を出すと、仕入れの税額を実額ではなく業種ごとの率で計算できる。",
        how: "消費税簡易課税制度選択届出書を、納税地の税務署へ出す。",
        cautions: ["一度選ぶと、事業をやめる場合を除き 2 年間はやめられない", "みなし仕入率は、卸売 90%、小売 80%、製造・建設 70%、その他 60%、サービス 50%、不動産 40%", "2 割特例・3 割特例を使った人は、その翌課税期間の確定申告の期限までに届出書を出せば、翌課税期間から使える"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/shohi/6505.htm", "国税庁 No.6505 簡易課税制度")]
      },
      {
        id: "chinage_sokushin_zeisei", title: "中小企業向け賃上げ促進税制", short: "賃上げ促進税制",
        who: ["corp"], office: "zeimu", cat: "jigyo",
        amount: "給与の総額が前年度より 1.5% 以上増えたら増えた額の 15%、2.5% 以上なら 30% を法人税額から引ける（上乗せあり）", max: null, amountShort: "増えた額の 15〜30%",
        cond: "青色申告をする中小企業者など。控除は法人税額の 20% まで",
        call: "2027-03-31 までに開始する事業年度", deadline: "2027-03-31", deadlineNote: "制度の適用期限（この日までに開始する事業年度が対象）。2027-04-01〜2030-03-31 に開始する事業年度は、率と条件を変えて続く予定" + TAIKOU9_NOTE, usual: "決算・法人税の申告のとき",
        summary: "従業員の給与を増やした中小企業が、増やした額の一部を税額から引ける。",
        how: "法人税の申告書に明細書を付けて申告する。",
        cautions: ["控除しきれない額は 5 年間繰り越せる", "令和 8 年度改正で、教育訓練費の上乗せは 2026-04-01 以後に開始する事業年度では使えなくなった",
          "2027-04-01 以後に開始する事業年度の案: 条件は、前の期から続けて雇う人の給与が 3% 以上増えること。率は 15%（6% 以上増えたら 25%）で、国内の設備投資が償却費の 90% 以上なら 20%（同 35%）。くるみん・えるぼしなどの認定で +5%。控除しきれない額の繰り越しは 1 年に縮む" + TAIKOU9_NOTE],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/hojin/5927-2.htm", "国税庁 No.5927-2 中小企業者等の給与等の支給額が増加した場合の法人税額の特別控除"), src("https://www.mof.go.jp/public_relations/finance/202604/202604c.html", "財務省 特集 令和 8 年度税制改正（国税）等について"), TAIKOU9()]
      },
      {
        id: "chusho_hojin_keigen_zeiritsu", title: "中小法人の軽減税率", short: "法人税の軽減税率",
        who: ["corp"], office: "zeimu", cat: "jigyo",
        amount: "所得のうち年 800 万円以下の部分の法人税率が 15% になる（本則は 19%）", max: null, amountShort: "800 万円まで 15%",
        cond: "資本金 1 億円以下の法人など。資本金 5 億円以上の大法人の完全子会社などは除く",
        call: "2027-03-31 までに開始する事業年度", deadline: "2027-03-31", deadlineNote: "制度の適用期限（日付は検索の要約で確認）。2 年延長の予定" + TAIKOU9_NOTE, usual: "決算・法人税の申告のとき",
        summary: "中小法人は、所得 800 万円までの部分に低い税率がかかる。",
        how: "手続きは要らない。法人税の申告で自動で当てはまる。",
        cautions: ["所得が年 10 億円を超える年度は 15% ではなく 17% になる", "延長のときに、所得が年 1 億円を超える事業年度を対象から外す予定" + TAIKOU9_NOTE],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/hojin/5759.htm", "国税庁 No.5759 法人税の税率"), src("https://www.chusho.meti.go.jp/zaimu/zeisei/pamphlet/zeisei_r8.pdf", "中小企業庁 中小企業税制パンフレット（令和 8 年度版）", true), TAIKOU9()]
      },
      {
        id: "kosaihi_tokurei", title: "交際費の損金算入（1 人 1 万円以下の飲食費・中小法人の年 800 万円）", short: "交際費の特例",
        who: ["corp"], office: "zeimu", cat: "jigyo",
        amount: "1 人当たり 1 万円以下の飲食費は交際費から外れて損金になる。中小法人は交際費を年 800 万円まで損金にできる", max: 8000000, maxKind: "控除",
        cond: "年 800 万円の枠は、期末の資本金が 1 億円以下の法人など。1 万円以下の飲食費は、日付・参加者・人数・金額・店を書いた書類を残すこと",
        call: "2027-03-31 までに開始する事業年度", deadline: "2027-03-31", deadlineNote: "制度の適用期限（日付は検索の要約で確認）。3 年延長の予定" + TAIKOU9_NOTE, usual: "決算・法人税の申告のとき",
        summary: "法人の交際費は原則として損金にならないが、中小法人には年 800 万円までの枠がある。",
        how: "法人税の申告書に交際費の明細書を付ける。",
        cautions: ["中小法人は、年 800 万円の枠と、接待飲食費の 50% の損金算入の、どちらかを選ぶ", "社内の役員・従業員だけの飲食は対象外", "延長のときに、飲食費の基準を 1 人 1 万 2,000 円以下に、中小法人の枠を年 1,000 万円に上げる予定" + TAIKOU9_NOTE],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/hojin/5265.htm", "国税庁 No.5265 交際費等の範囲と損金不算入額の計算"), TAIKOU9()]
      },
      {
        id: "shokuji_tsukin_hikazei", title: "食事の支給と通勤手当の非課税", short: "食事・通勤の非課税",
        who: ["corp", "emp"], office: "kaisha", cat: "jigyo",
        amount: "会社が出す食事は月 7,500 円（税抜）まで非課税。通勤手当は電車・バスで月 15 万円まで非課税", max: 7500, maxKind: "非課税枠",
        cond: "食事は、本人が食事の値段の半分以上を払い、会社の負担が月 7,500 円以下であること。通勤手当は、最も経済的で合理的な経路の額であること",
        call: "2026-04-01 以後に支給する食事・通勤手当", opens: "2026-04-01", anytime: true, deadlineNote: "会社が決まりを作れば、いつからでも", usual: "通年",
        summary: "会社が従業員に出す食事と通勤手当は、決まった額まで給与として課税されない。",
        how: "会社が社内の決まりを作って支給する（従業員の手続きは要らない）。",
        cautions: ["食事の非課税の枠は、2026-04-01 以後に支給する食事から月 3,500 円が 7,500 円に上がった（改正）", "深夜勤務の夜食の代わりに出すお金は、1 回 650 円以下まで非課税", "食事代を現金で補助すると、原則として全額が給与として課税される", "上限の 7,500 円は食事の月の枠"],
        sources: [src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/gensen/2594.htm", "国税庁 No.2594 食事を支給したとき"), src("https://www.nta.go.jp/publication/pamph/gensen/2026kaisei.pdf", "国税庁 源泉所得税の改正のあらまし（令和 8 年 4 月）"), src("https://www.nta.go.jp/taxes/shiraberu/taxanswer/gensen/2582.htm", "国税庁 No.2582 電車・バス通勤者の通勤手当")]
      },
      {
        id: "career_up_seishainka", title: "キャリアアップ助成金（正社員化コース）", short: "キャリアアップ",
        who: ["corp"], office: "hello", cat: "jigyo",
        amount: "有期雇用の人を正社員にすると、中小企業は 1 人 80 万円（重点支援対象者。40 万円 × 2 期）、それ以外は 40 万円。無期雇用からは 40 万円・20 万円", max: 800000, maxKind: "給付",
        cond: "転換の前日までにキャリアアップ計画を出していること。転換の制度を就業規則に定めていること。転換後 6 か月の賃金を、転換前 6 か月より 3% 以上増やすこと",
        call: "令和 8 年度", anytime: true, deadlineNote: "支給申請は、転換後 6 か月分の賃金を払った日の翌日から 2 か月以内", usual: "通年",
        summary: "有期・短時間・派遣などの人を正社員にした事業主に、1 人当たりの額が出る。",
        how: "キャリアアップ計画を労働局・ハローワークへ出し、転換して 6 か月分の賃金を払ったあとに支給申請する。",
        cautions: ["重点支援対象者は、雇入れから 3 年以上の有期雇用の人、派遣労働者、母子家庭の母などの条件に当たる人", "正社員は、賞与か退職金の制度と、昇給がある人に限る"],
        sources: [src("https://www.mhlw.go.jp/content/11910500/001687990.pdf", "厚生労働省 キャリアアップ助成金（正社員化コース）のご案内"), src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/part_haken/jigyounushi/career.html", "厚生労働省 キャリアアップ助成金")]
      },
      {
        id: "gyomu_kaizen_joseikin", title: "業務改善助成金", short: "業務改善助成金",
        who: ["corp"], office: "hello", org: "都道府県労働局", cat: "jigyo",
        amount: "事業場でいちばん低い賃金を 50 円以上上げ、設備投資などをすると、その費用の 4/5 か 3/4 が出る。上限は 30 万円〜600 万円", max: 6000000, maxKind: "給付",
        cond: "中小企業・小規模事業者。事業場内最低賃金が地域別最低賃金より低いこと。解雇や賃金の引き下げなどが無いこと",
        call: "令和 8 年度", opens: "2026-09-01", deadline: "2026-11-30",
        deadlineNote: "申請の期限。令和 8 年度の受付は終わっている（厚生労働省のページの知らせ）", usual: "令和 8 年度は 9 月 1 日〜11 月 30 日。次の年度の時期は未確認",
        summary: "最低賃金を上げる小さな事業場が、生産性を上げる設備などを入れた費用の一部を受け取れる。",
        how: "交付申請書と事業実施計画書を、都道府県労働局の雇用環境・均等部（室）へ出す。",
        cautions: ["助成率は、事業場内最低賃金が 1,050 円未満で 4/5、1,050 円以上で 3/4", "交付決定の前に設備を入れると対象にならない", "予算の範囲で交付するので、期間の中でも募集が終わることがある"],
        sources: [src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/roudoukijun/zigyonushi/shienjigyou/03.html", "厚生労働省 業務改善助成金"), src("https://www.mhlw.go.jp/content/11200000/001693416.pdf", "厚生労働省 令和 8 年度業務改善助成金のご案内")]
      },
      {
        id: "jinzai_kaihatsu_reskilling", title: "人材開発支援助成金（事業展開等リスキリング支援コース）", short: "人材開発助成金",
        who: ["corp"], office: "hello", org: "都道府県労働局", cat: "jigyo",
        amount: "中小企業は、訓練の経費の 75% と、訓練中の賃金 1 人 1 時間 1,000 円が出る（大企業は 60%・500 円）。1 事業所 1 年度 1 億円まで", max: 100000000, maxKind: "給付",
        cond: "雇用保険の被保険者に、新しい事業やデジタル化などに要る知識・技能の訓練（OFF-JT・10 時間以上）を、計画に沿って受けさせる事業主。訓練中の賃金を払うこと",
        call: "令和 8 年度", anytime: true, deadlineNote: "計画届は、訓練を始める日の 6 か月前から 1 か月前までに出す", usual: "通年",
        summary: "新しい分野へ進むために従業員を学び直させる事業主に、訓練の費用と賃金の一部が出る。",
        how: "職業訓練実施計画届を労働局へ出し、訓練のあとに支給申請する（電子申請できる）。",
        cautions: ["経費助成の上限は 1 人当たり、中小企業で 30 万円（100 時間未満）・40 万円（200 時間未満）・50 万円（200 時間以上）", "e ラーニング・通信制は賃金助成が出ない", "制度が令和 8 年度末までの時限かどうかは未確認"],
        sources: [src("https://www.mhlw.go.jp/content/11800000/001731981.pdf", "厚生労働省 人材開発支援助成金（事業展開等リスキリング支援コース）支給要領"), src("https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/koyou/kyufukin/d01-1.html", "厚生労働省 人材開発支援助成金")]
      },
      {
        id: "ryoritsu_shien_joseikin", title: "両立支援等助成金", short: "両立支援助成金",
        who: ["corp"], office: "hello", org: "都道府県労働局", cat: "jigyo",
        amount: "男性の育休は 1 人目 20 万円（2・3 人目は 10 万円）。育休の取得時 30 万円・職場復帰時 30 万円。介護休業は 40 万円。育休中の代わりの人への手当は、その 3/4（最大 240 万円）", max: null, amountShort: "コースごとに 10〜240 万円",
        cond: "育休・介護休業などを取りやすくする取り組み（方針の周知、面談、支援プランなど）をして、労働者が実際に休業や制度を使った事業主",
        call: "令和 8 年度", anytime: true, deadlineNote: "コースごとの申請の期間は未確認", usual: "通年",
        summary: "仕事と育児・介護を両立できる職場づくりをした事業主に、コースごとの額が出る。",
        how: "本社のある都道府県の労働局へ支給申請する（電子申請できる）。",
        cautions: ["コースは 6 つ: 出生時両立支援、介護離職防止支援、育児休業等支援、育休中等業務代替支援、柔軟な働き方選択制度等支援、不妊治療及び女性の健康課題対応両立支援", "子の看護等休暇・介護休暇の有給化で 30 万円（令和 8 年度に新設）"],
        sources: [src("https://www.mhlw.go.jp/content/001716053.pdf", "厚生労働省 2026（令和 8）年度 両立支援等助成金のご案内")]
      }
    ]
  };
})(window);
