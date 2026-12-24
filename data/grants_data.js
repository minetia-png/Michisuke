// app「研究費ルート」のデータ（Issue #126）。手で足す（外から自動で取り込まない。通信しない）。
// 補助金・研究費・助成（まとめて「制度」）を、申請できる人 → 出し手 → 制度 の道筋で持つ。
// 2026-12-08 に Web 検索と各制度の公式のページで調べた。ページを開いて金額と期限を読んだものと、
// 検索の要約でしか確かめていないもの（sources の checked: "search"）がある。画面にもそう出す。
// 代表的な制度を選んだもので、全部ではない。公募の回が変わったら、期限（deadline）・回（call）・retrieved を直す。
//
// 形:
//   asof: 調べた日。origin: 画面の注意の帯に出す、値の出どころの一言
//   nodes: { <id>: { name, short（地図の箱に出す短い名前。無ければ name）, kind } }   kind: who（申請できる人）| funder（出し手）
//   grants: [{
//     id, title（制度の名前）, short（地図の箱とカードの道筋に出す短い名前。無ければ title）,
//     who: [<who の id>, …]（1〜3 個）, funder: <funder の id>, org: 出し手の具体の名前（funder がまとめた箱のとき。無くてよい）,
//     cat: kokka（国の研究費・フェローシップ）| zaidan（民間の財団の助成）| hojo（事業者向けの補助金・助成）| chain（ブロックチェーンの助成）,
//     amount: 金額の公式の書き方に沿った文, max: 1 件あたりの上限の総額（円の数。公式に総額の上限があるときだけ。無ければ null）,
//     amountShort: max が null のときにカードの頭に出す短い金額（無くてよい）,
//     period: 期間, field: 分野（どの分野でもよい制度は "全分野"）, cond: 年齢などの条件（どれも無くてよい）,
//     area: その都道府県の人・事業者だけが申請できるときの都道府県の名前（"東京都"。書かなければ全国）,
//     ageMax: 申請できるいちばん上の歳（「45 歳以下」は 45、「45 歳未満」は 44。枠で違うときはいちばん上の歳。
//             年齢の条件が無い・学位からの年数でも申請できるときは書かない）。画面の「年齢」の選別に使う。基準の日は cond に書く,
//     ※ タグはここに書かない。src/grants.js が題・概要・分野・条件・金額・期間・注意点の文から抜き出す（TAGS）。
//     call: いちばん新しい公募の回・年度, opens: 公募（受付）の開始日 "YYYY-MM-DD"（無くてよい）,
//     deadline: 提出期限 "YYYY-MM-DD"（日本の日付。配分機関の締切。分からなければ null）, time: 期限の時刻の書き方（無くてよい）,
//     anytime: true（随時受付。deadline は書かない）, deadlineNote: 期限の補足（無くてよい）,
//     usual: 例年の公募の時期（公式に読めたときだけ）,
//     summary: 概要, cautions: [注意点の文],
//     sources: [{ url（公式のページ。https）, title, retrieved: "YYYY-MM-DD", checked: "search"（検索の要約で確かめた。ページを開いて読んだなら書かない） }]
//   }]
//   cases（採択事例。Issue #139、2026-12-09 に公式のページ・公的なデータベース〔KAKEN など〕と Web 検索で調べた）:
//     { <制度の id>: { stat?: { text（公式に出ている応募・採択の数）, url, retrieved, checked? }, trend?: 採択の傾向の 1 文,
//                     cases: [{ year, title（公式の一覧の課題名・事業名のまま）, org?（大学・研究機関・法人・プロジェクトの名前）,
//                               who（採択者の種類）, kind（src/grants.js の CASE_KINDS の id）, summary（やさしい 1〜2 文）, url, retrieved, checked? }] } }
//     ※ 人の名前（研究者・学生・経営者・個人事業主・個人のハンドル）は書かない。屋号に人の名前が入る個人事業主は org を書かない。
//     ※ retrieved は書かなければ下の終わりで CASE_DAY を入れる。採択の回が新しくなったら手で足す（外から自動で取り込まない）。
//   ※ URL を書くなら sources の url: の値だけにする（コメントにも書かない）。リンクとして持つだけで、通信しない。
(function (window) {
  const D = "2026-12-08";
  const D2 = "2026-12-11";   // 実証・防災・機器開発の制度を足した日（Issue #163）
  const D3 = "2026-12-18";   // 三菱財団 人文科学研究助成の応募要領を読んで直した日（Issue #172）
  const D4 = "2026-12-25";   // 12/8 のあとに締切が来た制度・次の回が出た制度を開き直した日（Issue #200。全部ではない）
  window.CRYPTO_LAB_GRANTS = {
    asof: D,
    origin: "2026-12-08 に各制度の公式のページと Web 検索で調べたもの（実証・防災・機器開発の制度は 2026-12-11 に足し、2026-12-25 に、締切が来た制度と次の回が出た制度だけを見直した。ページを開かず、検索の要約だけで確かめた制度は、カードのリンクの横にそう書いてあります）",
    nodes: {
      grad: { name: "大学院生（博士課程）", short: "大学院生", kind: "who" },
      young: { name: "若手研究者（年齢などの条件あり）", short: "若手研究者", kind: "who" },
      res: { name: "研究者（大学・研究機関）", short: "研究者", kind: "who" },
      sme: { name: "中小企業・個人事業主", short: "中小企業・個人", kind: "who" },
      startup: { name: "スタートアップ・起業する人", short: "スタートアップ", kind: "who" },
      dev: { name: "開発者・チーム（個人も可）", short: "開発者・チーム", kind: "who" },
      jsps: { name: "JSPS（日本学術振興会）", short: "JSPS", kind: "funder" },
      mext: { name: "文部科学省", kind: "funder" },
      jst: { name: "JST（科学技術振興機構）", short: "JST", kind: "funder" },
      amed: { name: "AMED（日本医療研究開発機構）", short: "AMED", kind: "funder" },
      ipa: { name: "IPA（情報処理推進機構）", short: "IPA", kind: "funder" },
      soumu: { name: "総務省", kind: "funder" },
      nedo: { name: "NEDO（新エネルギー・産業技術総合開発機構）", short: "NEDO", kind: "funder" },
      chusho: { name: "中小企業庁・中小機構", kind: "funder" },
      meti: { name: "経済産業省", kind: "funder" },
      fdma: { name: "消防庁", kind: "funder" },
      mlit: { name: "国土交通省", kind: "funder" },
      env: { name: "環境省", kind: "funder" },
      tokyo: { name: "東京都（東京都中小企業振興公社）", short: "東京都（公社）", kind: "funder" },
      zaidan: { name: "民間の財団", kind: "funder" },
      chainf: { name: "ブロックチェーンの財団・DAO", short: "財団・DAO", kind: "funder" }
    },
    grants: [
      // ── 国の研究費・フェローシップ ──
      {
        id: "kakenhi_s", title: "科研費 基盤研究（S）", short: "科研費 基盤（S）",
        who: ["res"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "5,000 万円以上 2 億円以下", max: 200000000, period: "原則 5 年間",
        call: "令和 9（2027）年度", opens: "2026-04-10", deadline: "2026-06-16", time: "16:30",
        summary: "一人か、比較的少ない人数の研究者が行う、独創的・先駆的な研究を格段に発展させる種目。",
        cautions: ["所属する研究機関を通して電子申請する。機関の中の締切はこれより早い"],
        sources: [{ url: "https://www.jsps.go.jp/j-grantsinaid/02_koubo/toku_s.html", title: "科研費 特別推進研究・基盤研究（S）の公募", retrieved: D }]
      },
      {
        id: "kakenhi_a", title: "科研費 基盤研究（A）", short: "科研費 基盤（A）",
        who: ["res"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "2,000 万円以上 5,000 万円以下", max: 50000000, period: "3〜5 年",
        call: "令和 9（2027）年度", opens: "2026-07-14", deadline: "2026-09-17", time: "16:30",
        summary: "一人か複数の研究者が共同して行う、独創的・先駆的な研究。",
        cautions: ["所属する研究機関を通して電子申請する。機関の中の締切はこれより早い", "ほかの種目と重ねて応募できるかは、公募要領の重複制限の表で確かめる"],
        sources: [{ url: "https://www.jsps.go.jp/j-grantsinaid/02_koubo/kiban.html", title: "科研費 基盤研究（A・B・C）・若手研究・挑戦的研究の公募", retrieved: D }]
      },
      {
        id: "kakenhi_b", title: "科研費 基盤研究（B）", short: "科研費 基盤（B）",
        who: ["res"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "500 万円以上 2,000 万円以下", max: 20000000, period: "3〜5 年",
        call: "令和 9（2027）年度", opens: "2026-07-14", deadline: "2026-09-17", time: "16:30",
        summary: "一人か複数の研究者が共同して行う、独創的・先駆的な研究。",
        cautions: ["所属する研究機関を通して電子申請する。機関の中の締切はこれより早い", "ほかの種目と重ねて応募できるかは、公募要領の重複制限の表で確かめる"],
        sources: [{ url: "https://www.jsps.go.jp/j-grantsinaid/02_koubo/kiban.html", title: "科研費 基盤研究（A・B・C）・若手研究・挑戦的研究の公募", retrieved: D }]
      },
      {
        id: "kakenhi_c", title: "科研費 基盤研究（C）", short: "科研費 基盤（C）",
        who: ["res"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "500 万円以下", max: 5000000, period: "3〜5 年",
        call: "令和 9（2027）年度", opens: "2026-07-14", deadline: "2026-09-17", time: "16:30",
        summary: "一人か複数の研究者が共同して行う、独創的・先駆的な研究。",
        cautions: ["所属する研究機関を通して電子申請する。機関の中の締切はこれより早い", "ほかの種目と重ねて応募できるかは、公募要領の重複制限の表で確かめる"],
        sources: [{ url: "https://www.jsps.go.jp/j-grantsinaid/02_koubo/kiban.html", title: "科研費 基盤研究（A・B・C）・若手研究・挑戦的研究の公募", retrieved: D }]
      },
      {
        id: "kakenhi_wakate", title: "科研費 若手研究", short: "科研費 若手研究",
        who: ["young"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "500 万円以下", max: 5000000, period: "2〜5 年", cond: "博士の学位を取ってから 8 年未満の研究者が、一人で行う研究",
        call: "令和 9（2027）年度", opens: "2026-07-14", deadline: "2026-09-17", time: "16:30",
        summary: "博士の学位を取ってから間もない研究者が、一人で行う研究。",
        cautions: ["所属する研究機関を通して電子申請する。機関の中の締切はこれより早い", "学位を取ってからの年数の数え方には注記がある。公募要領で確かめる"],
        sources: [{ url: "https://www.jsps.go.jp/j-grantsinaid/02_koubo/kiban.html", title: "科研費 基盤研究（A・B・C）・若手研究・挑戦的研究の公募", retrieved: D }]
      },
      {
        id: "kakenhi_chosen", title: "科研費 挑戦的研究（開拓・萌芽）", short: "科研費 挑戦的研究",
        who: ["res"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "開拓は 500 万円以上 2,000 万円以下、萌芽は 500 万円以下", max: 20000000, period: "開拓は 3〜6 年、萌芽は 2〜3 年",
        call: "令和 9（2027）年度", opens: "2026-07-14", deadline: "2026-09-17", time: "16:30",
        summary: "これまでの学術の体系や方向を大きく変える、挑戦的な研究。萌芽は、探索的な・芽生えの時期の研究も対象。",
        cautions: ["所属する研究機関を通して電子申請する。機関の中の締切はこれより早い"],
        sources: [{ url: "https://www.jsps.go.jp/j-grantsinaid/02_koubo/kiban.html", title: "科研費 基盤研究（A・B・C）・若手研究・挑戦的研究の公募", retrieved: D }]
      },
      {
        id: "kakenhi_start", title: "科研費 研究活動スタート支援", short: "科研費 スタート支援",
        who: ["young"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "300 万円以下（研究の期間が 1 年なら 150 万円以下）", max: 3000000, period: "1〜2 年",
        cond: "研究機関に採用されたばかりの研究者、育児休業などから戻った研究者など（一人で行う研究）",
        call: "令和 8（2026）年度", opens: "2026-03-01", deadline: "2026-05-08", time: "16:30",
        summary: "採用されてすぐ・復帰してすぐの研究者の、研究の立ち上げを支える種目。",
        cautions: ["令和 9 年度の公募はまだ載っていない", "所属する研究機関を通して応募する"],
        sources: [{ url: "https://www.jsps.go.jp/j-grantsinaid/22_startup_support/download.html", title: "科研費 研究活動スタート支援", retrieved: D }]
      },
      {
        id: "kakenhi_henkaku", title: "科研費 学術変革領域研究（A）・（B）（領域の提案）", short: "学術変革領域研究",
        who: ["res"], funder: "mext", cat: "kokka", field: "全分野",
        amount: "（A）は 1 領域・単年度 5,000 万円以上 3 億円まで、（B）は 1 領域・単年度 5,000 万円以下", max: null, amountShort: "年 3 億円まで（A）", period: "（A）は 5 年間、（B）は 3 年間",
        cond: "（A）は多様な研究者の共創による研究領域。（B）は次の世代の担い手になる研究者の、少数・小規模のグループ（3〜4 グループほど）",
        call: "令和 9（2027）年度", deadline: "2026-06-16", time: "16:30",
        summary: "新しい研究領域を作るグループの研究。公募と審査は文部科学省、交付は JSPS。",
        cautions: ["（A）の「公募研究」は別の公募で、期限が違う"],
        sources: [{ url: "https://www.mext.go.jp/a_menu/shinkou/hojyo/boshu/1394559_00016.htm", title: "学術変革領域研究の公募", retrieved: D }]
      },
      {
        id: "kakenhi_kokusai", title: "科研費 国際共同研究加速基金（国際共同研究強化）", short: "国際共同研究強化",
        who: ["res"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "1,200 万円以下", max: 12000000, period: "半年〜1 年ほど",
        cond: "科研費（基盤研究・若手研究・特別研究員奨励費）に採択されていて、行っている計画を国際共同研究で発展させる人",
        call: "令和 8（2026）年度", opens: "2026-07-14", deadline: "2026-09-17", time: "16:30",
        summary: "海外の大学・研究機関に渡って行う国際共同研究を支える。",
        cautions: ["同じ基金に国際先導研究（5 億円以下）・帰国発展研究（5,000 万円以下）もある（期限は確かめていない）"],
        sources: [{ url: "https://www.jsps.go.jp/j-grantsinaid/35_kokusai/01_kyoka/koubo.html", title: "国際共同研究強化の公募", retrieved: D }]
      },
      {
        id: "jsps_dc", title: "JSPS 特別研究員 DC1・DC2", short: "特別研究員 DC",
        who: ["grad"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "研究奨励金 月額 20 万〜23 万円（予定の額）＋特別研究員奨励費（研究費）", max: null, amountShort: "月額 20〜23 万円", period: "DC1 は 3 年間、DC2 は 2 年間",
        cond: "DC1 は採用の年度の 4 月 1 日に博士後期課程の 1 年次にあたる人（進学の予定を含む）、DC2 は 2 年次より上にあたる人",
        call: "令和 9（2027）年度採用分", opens: "2026-04-01", deadline: "2026-06-03", time: "17:00",
        summary: "博士課程の学生に、研究奨励金と研究費を出すフェローシップ。",
        cautions: ["申請機関（大学）を通して応募する。期限は大学から JSPS への提出の期限で、大学の中の締切はこれより早い", "前に特別研究員に採用された人は応募できない"],
        sources: [{ url: "https://www.jsps.go.jp/j-pd/pd_sin.html", title: "特別研究員の申請", retrieved: D }]
      },
      {
        id: "jsps_pd", title: "JSPS 特別研究員 PD", short: "特別研究員 PD",
        who: ["young"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "研究奨励金 月額 36 万 2,000 円（予定の額）＋特別研究員奨励費（研究費）", max: null, amountShort: "月額 36.2 万円", period: "3 年間",
        cond: "採用の年度の 4 月 1 日に博士の学位を取ってから 5 年未満。日本国籍か永住者。出身の機関のほかを受入機関にする",
        call: "令和 9（2027）年度採用分", opens: "2026-04-01", deadline: "2026-06-03", time: "17:00",
        summary: "博士を取ったあとの若手が、受入機関で研究に専念するためのフェローシップ。",
        cautions: ["申請機関を通して応募する。機関の中の締切はこれより早い"],
        sources: [{ url: "https://www.jsps.go.jp/j-pd/pd_sin.html", title: "特別研究員の申請", retrieved: D }]
      },
      {
        id: "jsps_kaigai", title: "JSPS 海外特別研究員", short: "海外特別研究員",
        who: ["young"], funder: "jsps", cat: "kokka", field: "全分野",
        amount: "往復の航空券＋滞在費・研究活動費 年額 約 520 万〜800 万円（派遣先による）", max: null, amountShort: "年 約 520〜800 万円", period: "派遣の開始から 2 年間",
        cond: "2027-04-01 に博士の学位を取ってから 5 年未満（見込みも可）。日本国籍か永住者",
        call: "令和 9（2027）年度採用分", deadline: "2026-05-11",
        summary: "海外の大学・研究機関で長い期間研究する若手を支える。",
        cautions: ["前に採用された人は応募できない", "博士課程に在籍する人向けの「採用予約」の枠が別にある"],
        sources: [{ url: "https://www.jsps.go.jp/j-ab/ab_nittei.html", title: "海外特別研究員の日程", retrieved: D }]
      },
      {
        id: "jst_presto", title: "JST 戦略的創造研究推進事業 さきがけ", short: "JST さきがけ",
        who: ["young"], funder: "jst", cat: "kokka",
        amount: "総額 3,000 万〜4,000 万円程度／課題", max: null, amountShort: "3,000〜4,000 万円程度", period: "3 年 6 か月以内",
        call: "2026 年度", opens: "2026-04-07", deadline: "2026-05-26", time: "12:00", deadlineNote: "領域によっては 2026-06-02 12:00",
        summary: "国の戦略目標のもとで、研究総括が選ぶ個人型の研究。",
        cautions: ["応募できる人の細かい条件は募集要項で確かめる。次の募集の予告はまだ無い"],
        sources: [{ url: "https://www.jst.go.jp/kisoken/boshuu/teian.html", title: "JST 戦略的創造研究推進事業の募集", retrieved: D }]
      },
      {
        id: "jst_actx", title: "JST 戦略的創造研究推進事業 ACT-X", short: "JST ACT-X",
        who: ["young", "grad"], funder: "jst", cat: "kokka",
        amount: "450 万〜600 万円程度／課題（加速フェーズは 1 年間の追加で最大 1,000 万円）", max: null, amountShort: "450〜600 万円程度", period: "2 年 6 か月以内",
        cond: "博士の学位を取ってから 8 年未満（取っていなければ学士を取ってから 13 年未満）。大学院生を含む",
        call: "2026 年度", opens: "2026-04-07", deadline: "2026-05-26", time: "12:00",
        summary: "若手の個人の研究の立ち上げを支える。",
        cautions: [],
        sources: [{ url: "https://www.jst.go.jp/kisoken/boshuu/teian.html", title: "JST 戦略的創造研究推進事業の募集", retrieved: D }]
      },
      {
        id: "jst_crest", title: "JST 戦略的創造研究推進事業 CREST", short: "JST CREST",
        who: ["res"], funder: "jst", cat: "kokka",
        amount: "1 チーム 総額 1.5 億〜5 億円程度", max: null, amountShort: "1.5〜5 億円程度", period: "5 年 6 か月以内",
        call: "2026 年度", opens: "2026-04-07", deadline: "2026-06-02", time: "12:00",
        summary: "戦略目標の達成に向けた、研究代表者が率いるチーム型の研究。",
        cautions: ["応募できる人の細かい条件は募集要項で確かめる"],
        sources: [{ url: "https://www.jst.go.jp/kisoken/boshuu/teian.html", title: "JST 戦略的創造研究推進事業の募集", retrieved: D }]
      },
      {
        id: "jst_souhatsu", title: "JST 創発的研究支援事業", short: "JST 創発",
        who: ["young"], funder: "jst", cat: "kokka",
        amount: "直接経費 原則 7 年間で総額 5,000 万円まで（うち初めの 3 年間は 2,000 万円まで）", max: 50000000, period: "原則 7 年間（最大 10 年間）",
        cond: "独立した・独立が見込まれる研究者。2027-04-01 の時点で博士号を取ってから 15 年以下（2012-04-02 以後に取った人）。臨床研修を終えた人は 17 年以下、出産・育児をした人は 20 年以下などの延長がある。公募の研究費を研究代表者として受けた経験と、研究倫理教育の修了も要る",
        call: "第 8 期（2027 年度）", opens: "2026-12-17", deadline: "2027-01-28", time: "12:00（正午厳守）",
        summary: "自由で挑戦的な研究を、長い期間支える。採択は 250 件程度の予定。",
        cautions: ["1 人 1 件（2 件以上出すと全部が受理されない）", "さきがけ・PRIME・科研費の挑戦的研究などとの重複の制限がある。募集要項で確かめる", "応募は e-Rad。間接経費（直接経費の 30% まで）は別に出る", "面接は 2027 年 4 月中旬〜5 月下旬、発表は 6 月下旬以降、研究の開始は 2027-09-01 の予定"],
        sources: [{ url: "https://www.jst.go.jp/souhatsu/call/index.html", title: "創発的研究支援事業の公募", retrieved: D4 }]
      },
      {
        id: "jst_spring", title: "JST 次世代研究者挑戦的研究プログラム（SPRING）", short: "JST SPRING",
        who: ["grad"], funder: "jst", cat: "kokka",
        amount: "研究奨励費（生活費にあたる額）年 180 万〜240 万円＋研究費", max: null, amountShort: "年 180〜240 万円＋研究費",
        cond: "採択された大学の、博士後期課程の学生（大学が選ぶ）",
        call: "令和 9 年度", deadline: null, deadlineNote: "学生は大学ごとの募集に応募する（時期は大学ごと）。大学から JST への応募は 2026-04-17 に締め切られた",
        summary: "博士後期課程の学生に、生活費にあたる額と研究費を出す大学の取り組みを支える。",
        cautions: ["学生が JST に直接応募することはできない。自分の大学が採択されているかと、大学の中の募集を確かめる", "金額は検索の要約で確かめた"],
        sources: [{ url: "https://www.jst.go.jp/jisedai/spring/call/index.html", title: "SPRING の公募", retrieved: D }]
      },
      {
        id: "amed_gan_wakate", title: "AMED 革新的がん医療実用化研究事業（若手育成枠）", short: "AMED がん 若手枠",
        who: ["young"], funder: "amed", cat: "kokka", field: "医学（がん）",
        amount: "1 課題 年間 1,000 万円まで（間接経費を含まない）", max: null, amountShort: "年 1,000 万円まで", period: "令和 9 年 4 月（予定）〜令和 11 年度末",
        cond: "研究開発代表者が、開始の年度の 4 月 1 日に満 43 歳未満か、博士号を取ってから 10 年未満",
        call: "令和 9 年度", opens: "2026-10-28", deadline: "2026-11-25", time: "12:00",
        summary: "がんの研究開発の公募の中にある、若手の枠。採択の予定は 0〜5 課題ほど。",
        cautions: ["AMED の若手の枠は事業ごとにあり、時期が違う。ほかの事業は AMED の公募の一覧で確かめる"],
        sources: [{ url: "https://www.amed.go.jp/koubo/03005/02/B_00024.html", title: "AMED 革新的がん医療実用化研究事業の公募", retrieved: D }]
      },
      {
        id: "nedo_wakasapo", title: "NEDO 官民による若手研究者発掘支援事業（若サポ）共同研究組成型", short: "NEDO 若サポ",
        who: ["young"], funder: "nedo", cat: "kokka",
        amount: "マッチングサポートフェーズは 1 テーマ 1,000 万円以内。共同研究フェーズは NEDO の補助が年 3,000 万円以内（企業の共同研究費まで）", max: 10000000,
        period: "マッチングサポートフェーズは最大 2 年、共同研究フェーズは最大 3 年", cond: "大学などの若手研究者（2026-04-01 に博士号を持ち 45 歳未満。検索の要約）",
        call: "2026 年度（第 9 回公募）", opens: "2026-03-31", deadline: "2026-05-11", time: "12:00",
        summary: "企業との共同研究につながる、若手研究者の研究の種を見つけて支える。",
        cautions: ["e-Rad で出す。年齢の条件は公募要領で確かめる"],
        sources: [{ url: "https://www.nedo.go.jp/koubo/SM2_100001_00119.html", title: "NEDO 若サポの公募", retrieved: D }]
      },
      {
        id: "ipa_mitou", title: "IPA 未踏 IT 人材発掘・育成事業", short: "IPA 未踏 IT",
        who: ["dev"], funder: "ipa", cat: "kokka", field: "IT（ソフトウェア）",
        amount: "最大 302 万 4,000 円", max: 3024000, period: "約 9 か月", cond: "2027-04-01 に 25 歳未満の個人かグループ（法人は不可）", ageMax: 24,
        call: "2027 年度", opens: "2026-11-09", deadline: "2027-03-11", time: "16:59", deadlineNote: "事前の申請は 2027-03-08 11:59 まで",
        summary: "突出した若い IT の人材を、プロジェクトマネージャーの指導のもとで育てる。",
        cautions: ["2024 年度より後に採択された人は、原則として対象にならない", "未踏アドバンスト・未踏ターゲットと期間が重なる採択はできない（審査中の併願はできる）"],
        sources: [{ url: "https://www.ipa.go.jp/jinzai/mitou/it/2027/koubo.html", title: "2027 年度 未踏 IT の公募", retrieved: D }]
      },
      {
        id: "ipa_mitou_adv", title: "IPA 未踏アドバンスト事業", short: "IPA 未踏アドバンスト",
        who: ["dev", "startup"], funder: "ipa", cat: "kokka", field: "IT（事業の立ち上げ）",
        amount: "最大 1,600 万円", max: 16000000, cond: "年齢の制限の無い個人かチーム（法人は不可）",
        call: "2027 年度 上期", opens: "2026-12-15", deadline: "2027-03-24", time: "13:00", deadlineNote: "先に事前エントリー（2027-03-23 13:00 まで）が要る。説明会は 2027-01-14",
        usual: "2025 年度から上期・下期の 2 回",
        summary: "IT を使った革新的な事業の立ち上げを目指す人材を支える。",
        cautions: ["事前エントリーをしないと申請できない", "前に未踏アドバンストに採択された人は応募できない"],
        sources: [{ url: "https://www.ipa.go.jp/jinzai/mitou/advanced/2027first/koubo.html", title: "2027 年度 上期 未踏アドバンストの公募", retrieved: D4 }]
      },
      // 実証・防災・機器開発（#163。2026-12-11 に調べた）
      {
        id: "fdma_bosai", title: "消防庁 消防防災科学技術研究推進制度", short: "消防防災 科学技術研究",
        who: ["res", "sme"], funder: "fdma", cat: "kokka", field: "消防・防災（AI・ロボットとドローン・IoT・災害への備え など）",
        amount: "総額の申請上限（間接経費・消費税を含む）は、フェーズ 1（要素技術）390 万円・1 年、フェーズ 2（実機の開発と検証）1,000 万円・1〜2 年、フェーズ 3（社会実装の検証）1,500 万円・1 年", max: null, amountShort: "390〜1,500 万円",
        period: "1〜2 年", cond: "消防機関・大学・民間企業・研究機関・自治体・NPO などに所属する研究者",
        call: "令和 9 年度", opens: "2026-11-16", deadline: "2027-01-15", time: "12:00（厳守）",
        summary: "消防庁が重点とする消防・防災の技術の研究開発を委託する。要素の研究から、実機の開発、現場での社会実装の検証まで 3 段階で応募できる。",
        cautions: ["応募は e-Rad だけ。機関と研究者の登録に 2 週間ほどかかることがある", "消防機関などに所属する人を 1 人以上入れる（契約まででよい）", "フェーズ 2 の 1,000 万円が期間の総額か年ごとかは、公募要領で確かめる"],
        sources: [{ url: "https://www.fdma.go.jp/mission/develop/develop001.html", title: "消防防災科学技術研究推進制度", retrieved: D2 }]
      },
      {
        id: "mlit_kasen_sabo", title: "国土交通省 河川砂防技術研究開発公募", short: "河川砂防 技術研究開発",
        who: ["res", "sme"], funder: "mlit", cat: "kokka", field: "河川・砂防・海岸（防災）",
        amount: "河川技術・流域管理の指定型は期間の合計 2,000 万円（各年度 1,000 万円）・2 年以内、提案型は合計 600 万円か 400 万円・最長 2 年。砂防の地域課題は合計 600 万円・3 年以内", max: 20000000, period: "2〜3 年以内",
        cond: "大学・公的な研究機関・研究を主とする法人・民間企業の研究者か、その共同研究体。河川技術と海岸（提案型）は、研究代表者が 2027-03-31 に 50 歳未満",
        call: "令和 9 年度", opens: "2026-10-23", deadline: "2026-12-04", time: "17:00（必着）",
        usual: "例年 10〜12 月",
        summary: "川・砂防・海岸の技術の課題を、国土交通省の地方整備局と一緒に研究開発する委託の公募。",
        cautions: ["応募は e-Rad", "提案型（流域課題）は地方整備局と前もって調整する", "河川生態・海岸の金額は確かめていない"],
        sources: [{ url: "https://www.mlit.go.jp/river/gijutsu/download/r8/00.pdf", title: "河川砂防技術研究開発 公募要領", retrieved: D2 }]
      },
      {
        id: "jst_astep", title: "JST 研究成果最適展開支援プログラム（A-STEP）産学共同", short: "JST A-STEP",
        who: ["res", "sme"], funder: "jst", cat: "kokka",
        amount: "ステージⅠ（育成）は年額の上限 1,500 万円・最長 2.5 年。ステージⅡ（本格）は年額の上限 2,500 万円・最長 4.5 年（企業も資金を出すマッチングファンド）。間接経費を含む", max: null, amountShort: "年 1,500〜2,500 万円まで",
        period: "最長 2.5〜4.5 年", cond: "ステージⅠは大学などの研究者。ステージⅡは大学などの研究者と企業が組む",
        call: "2026 年度", opens: "2026-02-25", deadline: "2026-04-21", time: "11:59",
        usual: "2026 年度は 2〜4 月（2027 年度の予定は確かめていない）",
        summary: "大学の研究成果を、企業との共同研究で実用化に近づける。実用化の手前の検証・実証の段階を受け持つ。",
        cautions: ["応募は e-Rad。研究の開始は 10 月 1 日", "採択の見込みはステージⅡが 15 課題程度、ステージⅠが 60 課題程度"],
        sources: [{ url: "https://www.jst.go.jp/a-step/koubo/2026_honkaku.html", title: "A-STEP 2026 年度 本格フェーズの公募", retrieved: D2 }, { url: "https://www.jst.go.jp/a-step/koubo/2026_ikusei.html", title: "A-STEP 2026 年度 育成フェーズの公募", retrieved: D2 }]
      },
      {
        id: "amed_kiki_jissen", title: "AMED 医療機器等研究成果展開事業（開発実践タイプ）", short: "AMED 医療機器 開発実践",
        who: ["res"], funder: "amed", cat: "kokka", field: "医療機器（クラスⅡ〜Ⅳ）",
        amount: "1〜2 年度目は 1 課題 年間 2,000 万円まで。3 年度目はクラスⅡ 2,690 万円・クラスⅢ 5,000 万円・クラスⅣ 6,000 万円まで。採択は 0〜12 課題程度", max: null, amountShort: "年 2,000〜6,000 万円まで", period: "3 年以内",
        call: "令和 8 年度", opens: "2025-12-26", deadline: "2026-01-28", time: "12:00（厳守）",
        usual: "前の回は 12 月末〜1 月末（令和 9 年度は確かめていない）",
        summary: "大学などで生まれた医療機器の種を、試作と評価で製品の仕様が決まるところまで進める。",
        cautions: ["2 年度目の判定までに、医療機器を事業化した経験のある企業の人をサブリーダーに置く", "治験は対象外", "e-Rad で出し、所属機関の承認が要る"],
        sources: [{ url: "https://www.amed.go.jp/koubo/03002/01/B_00006.html", title: "AMED 医療機器等研究成果展開事業 開発実践タイプの公募", retrieved: D2 }]
      },
      {
        id: "amed_kiki_challenge", title: "AMED 医療機器等研究成果展開事業（チャレンジタイプ【若手・女性研究者】）", short: "AMED 医療機器 チャレンジ",
        who: ["young", "res"], funder: "amed", cat: "kokka", field: "医療機器（クラスⅡ〜Ⅳ）",
        amount: "コアテクノロジー開発・試作開発とも 年間 1,000 万円まで（間接経費を除く。間接経費は直接経費の 30% まで足せる）。期間 1 年", max: 10000000, period: "1 年",
        cond: "国内の学術機関の若手・女性の研究者（その分野の論文の筆頭か責任著者、または特許の発明者）。若手の年齢の条件は公募要領で確かめる",
        call: "令和 8 年度", opens: "2025-12-26", deadline: "2026-02-02", time: "12:00（厳守）",
        summary: "若手と女性の研究者が、試作できる企業と組んで、医療機器の要素の技術や試作機を 1 年で作る。",
        cautions: ["大学と企業の連携が要り、双方に実用化の担当者を置く", "e-Rad で出し、所属機関の承認が要る", "令和 9 年度の公募は確かめていない"],
        sources: [{ url: "https://www.amed.go.jp/koubo/03002/01/B_00005.html", title: "AMED 医療機器等研究成果展開事業 チャレンジタイプの公募", retrieved: D2 }]
      },
      {
        id: "amed_healthtech", title: "AMED 医療機器開発推進研究事業（ヘルステック・チャレンジ）", short: "AMED ヘルステック",
        who: ["startup", "res"], funder: "amed", cat: "kokka", field: "医療機器・プログラム医療機器（AI など）",
        amount: "1 課題あたり 令和 8 年度 380 万円・令和 9 年度 380 万円・令和 10 年度 760 万円まで（間接経費を含まない）", max: null, amountShort: "3 年で計 1,520 万円まで", period: "3 年度",
        cond: "スタートアップと、起業する気のある大学などの研究者",
        call: "令和 8 年度", opens: "2026-10-08", deadline: "2026-11-04", time: "12:00（厳守）",
        summary: "起業を目指す人が医療機器やプログラム医療機器を開発するための、小さめの枠。",
        cautions: ["同じ事業の本体の公募（治験を含む臨床に近い開発）は、令和 8 年度は 2025-11-26 に締め切った", "e-Rad で出す。所属機関の e-Rad の登録に 2 週間以上見ておく"],
        sources: [{ url: "https://www.amed.go.jp/koubo/03002/01/B_00020.html", title: "AMED ヘルステック・チャレンジの公募", retrieved: D2 }]
      },

      // ── 民間の財団の助成 ──
      {
        id: "mitsubishi_natural", title: "三菱財団 自然科学研究助成（一般助成・若手助成）", short: "三菱財団 自然科学",
        who: ["res", "young"], funder: "zaidan", org: "公益財団法人 三菱財団", cat: "zaidan", field: "自然科学（全分野）",
        amount: "一般助成 1 件 2,000 万円以内、若手助成 1 件 400 万円（一律）", max: 20000000,
        cond: "国内に住み研究の拠点を持つ研究者。若手助成は 2027-04-01 現在 40 歳未満（博士の取得者は取得後 10 年未満）",
        call: "第 58 回（2027 年度）", opens: "2026-12-01", deadline: "2027-02-01", time: "12:00",
        summary: "自然科学のすべての分野の独創的・先駆的な研究への助成。若手助成は、独立して研究を始める人などの挑戦的な研究が対象。",
        cautions: ["一般助成と若手助成の両方には応募できない", "営利企業の関係者は応募できない。若手助成を受けられるのは 1 度だけ", "助成の期間は応募要領で確かめる（読めていない）"],
        sources: [{ url: "https://www.mitsubishi-zaidan.jp/support/", title: "三菱財団 助成の案内", retrieved: D }]
      },
      {
        id: "mitsubishi_humanities", title: "三菱財団 人文科学研究助成", short: "三菱財団 人文科学",
        who: ["res"], funder: "zaidan", org: "公益財団法人 三菱財団", cat: "zaidan", field: "人文科学と、それに関連する分野からなる人文社会系研究の全般",
        amount: "一般助成は 1 件の上限 500 万円、大型連携研究助成は 1 件の上限 1,000 万円。合わせて総額約 9,500 万円・採択は合計 44 件ほどを予定（うち大型連携研究助成は 1〜2 件ほど。採択の無いこともある）", max: 10000000,
        period: "1 年が原則（事情により 2 年も可。大型連携研究助成は 3 年まで認めることがある）。開始は 2027 年 10 月が原則で、2028 年 4 月までで選べる",
        cond: "個人（少人数のグループを含む）か法人・団体。代表研究者が日本に住み、国内に続けて使える研究の拠点がある（国籍は問わない）。大型連携研究助成は、異なる専門の研究者（実践者）のチーム",
        call: "第 56 回（2027 年度）", opens: "2026-12-01", deadline: "2027-01-08", time: "12:00（正午。厳守）",
        // 要領の「実証研究」の語は書かない（タグの「実証」〔PoC・社会実装〕が付いてしまう。#172）
        summary: "人文社会系の基礎的で着実な研究への助成。一般助成のほかに、異なる専門の研究者がチームを作って社会的な課題に挑む大型連携研究助成がある。",
        cautions: ["営利企業とその関係者は応募できない（協同研究者にもなれない）", "同じ年度の財団のほかの助成（自然科学・社会福祉・文化財保存修復を含む）と重ねて応募できない。協同研究者の兼務も不可", "代表研究者・協同研究者への謝金と、所属の組織の間接経費・一般管理費は対象にならない", "財団のサイトの WEB システムで出す。「最重要論文」を出し、所属機関のある個人は所属機関の長の承諾書も出す"],
        sources: [{ url: "https://www.mitsubishi-zaidan.jp/support/data/2027humanities-app-gui.pdf", title: "第 56 回（2027 年度）三菱財団 人文科学研究助成 応募要領", retrieved: D3 }, { url: "https://www.mitsubishi-zaidan.jp/support/humanities.html", title: "三菱財団 人文科学研究助成", retrieved: D }]
      },
      {
        id: "daiichisankyo_pi", title: "第一三共生命科学研究振興財団 PI セットアップ研究助成", short: "第一三共 PI 助成",
        who: ["young"], funder: "zaidan", org: "公益財団法人 第一三共生命科学研究振興財団", cat: "zaidan", field: "医学・生命科学",
        amount: "1 件あたり 400 万円", max: 4000000, period: "2 年間", cond: "募集の年度の 4 月 1 日現在 45 歳以下の研究者", ageMax: 45,
        call: "2027 年度", opens: "2026-12-01", deadline: "2027-01-31",
        summary: "疾病の予防と治療に関する基礎研究と臨床応用研究への助成。研究室を立ち上げる PI が対象。",
        cautions: ["PI（研究室の立ち上げ）についての細かい条件と、推薦が要るかは応募要領で確かめる"],
        sources: [{ url: "https://www.ds-fdn.or.jp/support/pi.html", title: "PI セットアップ研究助成", retrieved: D }]
      },
      {
        id: "fujimori", title: "藤森科学技術振興財団 研究助成", short: "藤森財団 研究助成",
        who: ["res"], funder: "zaidan", org: "公益財団法人 藤森科学技術振興財団", cat: "zaidan", field: "工学・自然科学（環境・ウェルネス。社会科学も可）",
        amount: "1 件 100 万円", max: 1000000, period: "1 年（2027-04-01〜2028-03-31）",
        call: "2027 年度", opens: "2026-11-01", deadline: "2026-12-31",
        summary: "環境の問題の解決とウェルネスの分野に役立つ、物質・材料・機構・設計・生産・社会システムの萌芽的な研究への助成。",
        cautions: ["所属機関の長の推薦が要る"],
        sources: [{ url: "https://www.fujimori-f.or.jp/subsidy/requirements.html", title: "研究助成 募集要項", retrieved: D }]
      },
      {
        id: "sapporo_bio", title: "サッポロ生物科学振興財団 助成公募", short: "サッポロ財団 助成",
        who: ["young"], funder: "zaidan", org: "公益財団法人 サッポロ生物科学振興財団", cat: "zaidan", field: "食品科学・生命",
        amount: "1 件 100 万円", max: 1000000, period: "1 年", cond: "国内の大学・研究機関に勤める研究者（学生・大学院生は除く）。2027-04-01 時点で 45 歳未満", ageMax: 44,
        call: "2027 年度", opens: "2026-11-24", deadline: "2027-01-13",
        summary: "消費者の嗜好、食品の機能、おいしさ、北海道の食産業に関する調査・研究への助成。",
        cautions: ["大学の教授か、所属機関の長にあたる人の推薦が要る", "動物実験を使う研究は対象にならない"],
        sources: [{ url: "https://www.sapporobreweries.com/foundation/publicoffering/", title: "助成公募の案内", retrieved: D }]
      },
      {
        id: "toyota_research", title: "トヨタ財団 研究助成プログラム", short: "トヨタ財団 研究助成",
        who: ["young"], funder: "zaidan", org: "公益財団法人 トヨタ財団", cat: "zaidan", field: "分野横断（人文・社会を含む）",
        amount: "上限 800 万円／2 年間", max: 8000000, period: "2 年間（2026-11-01〜2028-10-31）", cond: "代表者は助成の開始時に 45 歳以下", ageMax: 45,
        call: "2026 年度", opens: "2026-04-01", deadline: "2026-06-05", time: "15:00",
        summary: "若い世代の研究者による共同研究のプロジェクトへの助成。",
        cautions: ["テーマと応募の形は募集要項で確かめる（要項は読めていない）"],
        sources: [{ url: "https://www.toyotafound.or.jp/grant/research/", title: "研究助成プログラム", retrieved: D }]
      },
      {
        id: "inamori", title: "稲盛財団 稲盛研究助成（はぐくむコース）", short: "稲盛研究助成",
        who: ["young"], funder: "zaidan", org: "公益財団法人 稲盛財団", cat: "zaidan", field: "自然科学（理工系・生物系）、人文・社会",
        amount: "1 件 200 万円（ほかに管理的経費 20 万円まで）", max: 2000000, period: "2027 年 4 月から 2 年",
        cond: "2026-04-01 時点で理工系・生物系は 40 歳以下、人文・社会系は 50 歳以下。助教にあたる職より上の常勤（ポスドクは不可）", ageMax: 50,
        call: "2027 年度", opens: "2026-06-17", deadline: "2026-07-22", time: "17:00",
        summary: "あらゆる分野の、独創的な考えにもとづく先駆的な研究（探索・萌芽の時期を含む）を 50 名に助成する。",
        cautions: ["所属機関か部局の長の推薦と公印が要る", "募集の案内が送られた大学・機関に所属する人に限る", "たかめるコースと重ねて申請できない"],
        sources: [{ url: "https://www.inamori-f.or.jp/recipient/apply/", title: "稲盛研究助成 申請の入口", retrieved: D }]
      },
      {
        id: "sumitomo_kiso", title: "住友財団 基礎科学研究助成", short: "住友財団 基礎科学",
        who: ["young"], funder: "zaidan", org: "公益財団法人 住友財団", cat: "zaidan", field: "自然科学（基礎科学）",
        amount: "1 件あたり上限 500 万円", max: 5000000, cond: "2026-04-01 現在 45 歳以下の若手研究者", ageMax: 45,
        call: "2026 年度", opens: "2026-04-15", deadline: "2026-06-30", time: "17:00",
        summary: "基礎科学の萌芽的な研究を行う若手研究者への助成。",
        cautions: ["所属機関の長（大学は学科長・学部長・病院長など）の承諾が要る", "助成の期間は募集要項で確かめる（読めていない）"],
        sources: [{ url: "https://www.sumitomo.or.jp/html/kiso/kisokagaku.htm", title: "基礎科学研究助成", retrieved: D }]
      },
      {
        id: "asahi_glass", title: "旭硝子財団 研究助成（若手継続グラント・研究奨励 など）", short: "旭硝子財団 研究助成",
        who: ["res", "young"], funder: "zaidan", org: "公益財団法人 旭硝子財団", cat: "zaidan", field: "自然科学・工学（化学・生命、物理・情報 など）",
        amount: "若手継続グラントは 1 件あたり 800 万円以内。研究奨励の金額は未確認", max: 8000000, period: "若手継続グラントは 2027 年 4 月から 3 年間",
        cond: "国内の大学・高専などの、原則として常勤の研究者。若手継続グラントは 1980-01-01 以降の生まれで、過去 3 年間に「研究奨励」を終えた人",
        call: "2027 年度（2026 年度の募集）", opens: "2026-08-01", deadline: "2026-08-28",
        summary: "次の世代の社会の基盤になる独創的な研究への助成。研究奨励は、若手の基礎的・萌芽的な研究が対象。",
        cautions: ["所属長の承認と、申込書への捺印が要る", "同じ年度に複数のプログラムへは応募できない", "研究奨励の金額は要項で確かめる（期限は大学の一覧で見ただけ）"],
        sources: [{ url: "https://www.af-info.or.jp/research/", title: "旭硝子財団 研究助成", retrieved: D }]
      },
      {
        id: "secom_challenge", title: "セコム科学技術振興財団 挑戦的研究助成", short: "セコム 挑戦的研究",
        who: ["young"], funder: "zaidan", org: "公益財団法人 セコム科学技術振興財団", cat: "zaidan", field: "財団が示すテーマ（医療データ、生命の基本原理、先端科学の ELSI、環境発電デバイス）",
        amount: "原則 1 年あたり最大 500 万円、3 年間で総額 1,500 万円以内（テーマによっては年 300 万円・総額 900 万円以内）", max: 15000000, period: "原則 3 年（2 年も可）",
        cond: "国内の大学（大学共同利用機関・国立研究開発法人を含む）に所属し、令和 9 年 4 月 1 日時点で 39 歳以下", ageMax: 39,
        call: "令和 8 年度", opens: "2026-10-05", deadline: "2026-10-28", time: "12:00",
        summary: "財団が示すテーマでの、若手の挑戦的な研究への助成。",
        cautions: [],
        sources: [{ url: "https://www.secomzaidan.jp/challenge.html", title: "挑戦的研究助成", retrieved: D }]
      },
      {
        id: "uehara", title: "上原記念生命科学財団 研究助成金・研究奨励金", short: "上原財団 研究助成",
        who: ["res", "young"], funder: "zaidan", org: "公益財団法人 上原記念生命科学財団", cat: "zaidan", field: "医学・生命科学",
        amount: "研究助成金 1 件 800 万円、研究奨励金 1 件 400 万円", max: 8000000,
        cond: "研究助成金は日本に住み、その年の 3 月 31 日時点で 60 歳未満。研究奨励金は 37 歳未満（6 年制の学部の卒業者は 39 歳未満）", ageMax: 59,
        call: "2026 年度", opens: "2026-06-04", deadline: "2026-09-03",
        summary: "生命科学、とくに健康の増進と、疾病の予防・治療に関する研究への助成。",
        cautions: ["推薦が要るかは募集要項で確かめる（公式のページからは読めなかった）"],
        sources: [{ url: "https://www.ueharazaidan.or.jp/grant/varius_grants_detail.html", title: "各種助成の案内", retrieved: D }]
      },
      {
        id: "takeda", title: "武田科学振興財団 医学系研究助成 など", short: "武田財団 研究助成",
        who: ["young"], funder: "zaidan", org: "公益財団法人 武田科学振興財団", cat: "zaidan", field: "医学・薬学・生命科学",
        amount: "医学系・薬学系・ライフサイエンス・ビジョナリーリサーチ（スタート）とも 1 件 200 万円", max: 2000000,
        cond: "医学系は、国内の大学の医学部・医学系の研究機関などに所属する満 45 歳未満の研究者", ageMax: 44,
        call: "2026 年度（募集は終わった）", deadline: null, deadlineNote: "2027 年度の募集はまだ発表されていない。締切日はプログラムごとに違う",
        usual: "2026 年度は 2025-12-16 に募集の内容を発表し、2026-01-06 に受付を始めた",
        summary: "医学・生命科学の独創的な研究への公募の助成。2026 年度は 9 つのプログラムがあった。",
        cautions: ["武田報彰医学研究助成は推薦制で、公募ではない", "プログラムごとの締切日と、推薦が要るかは募集要項で確かめる"],
        sources: [{ url: "https://www.takeda-sci.or.jp/research/assist/", title: "研究助成の案内", retrieved: D }]
      },
      {
        id: "casio", title: "カシオ科学振興財団 研究助成", short: "カシオ財団 研究助成",
        who: ["res"], funder: "zaidan", org: "公益財団法人 カシオ科学振興財団", cat: "zaidan", field: "工学・理工学、ライフサイエンス、人文・社会",
        amount: "基本助成 1 は 200 万円／件、基本助成 2 は 500 万円／件", max: 5000000, cond: "財団が推薦を頼んだ大学に所属する研究者（若手の萌芽的な研究を重く見る）",
        call: "第 44 回（令和 8 年度）", opens: "2026-04-03", deadline: "2026-05-29",
        summary: "電気電子・機械・環境、健康・医用工学、教育・社会文化の 3 つの系での、先駆的・独創的な研究への助成。",
        cautions: ["財団が推薦を頼んだ大学からの推薦による申請で、自由には応募できない"],
        sources: [{ url: "https://casiozaidan.org/naiyou/index.html", title: "研究助成の内容", retrieved: D }]
      },
      {
        id: "taf", title: "電気通信普及財団 研究調査助成", short: "電気通信普及財団",
        who: ["res", "grad"], funder: "zaidan", org: "公益財団法人 電気通信普及財団", cat: "zaidan", field: "情報通信（人文・社会科学、技術、学際）",
        amount: "1 件あたり年間 300 万円まで（博士後期課程の学生は年間 100 万円まで）", max: null, amountShort: "年 300 万円まで", period: "原則 1 年（必要なら 2〜3 年）",
        cond: "日本の大学・研究機関に所属する研究者か、博士後期課程の大学院生（若手を重く見る）",
        call: "2026 年度", opens: "2026-09-01", deadline: "2026-11-30",
        summary: "情報通信に関する、人文・社会科学、技術、学際の各分野の研究調査への助成。",
        cautions: ["所属機関の長（学長・学部長・研究科長など）の推薦書が要る"],
        sources: [{ url: "https://www.taf.or.jp/grant-a/", title: "研究調査助成", retrieved: D }]
      },
      {
        id: "kddi_foundation", title: "KDDI 財団 学術調査研究助成", short: "KDDI 財団 助成",
        who: ["res"], funder: "zaidan", org: "公益財団法人 KDDI 財団", cat: "zaidan", field: "情報通信（技術・産業・制度・経済・社会・文化・医療 など）",
        amount: "1 件 300 万円まで", max: 3000000, period: "2027 年 4 月〜2030 年 3 月末",
        call: "2027 年度", opens: "2026-07-01", deadline: "2026-07-10", time: "17:00",
        summary: "「ICT が拓く豊かな未来社会」をテーマにした、幅広い分野の調査・研究への助成。",
        cautions: ["出す資料に推薦書の様式がある。応募できる人の条件は募集要項で確かめる"],
        sources: [{ url: "https://www.kddi-foundation.or.jp/grant/program.html", title: "助成プログラム", retrieved: D }]
      },
      {
        id: "nomura_social", title: "野村財団 社会科学助成（研究助成）", short: "野村財団 社会科学",
        who: ["res"], funder: "zaidan", org: "公益財団法人 野村財団", cat: "zaidan", field: "社会科学（法学・政治学・経済学が中心）",
        amount: "1 件 100 万円まで", max: 1000000, period: "最長 3 年", cond: "国内の大学などで常勤の職にある社会科学の研究者（個人か、その人を代表者とするグループ）",
        call: "2027 年度", opens: "2026-11-02", deadline: "2026-11-30", time: "17:00",
        usual: "研究助成は 11 月ごろ（次は 2027 年 11 月の予定）。金融・資本市場の研究助成などは 5 月ごろ",
        summary: "社会科学の分野の研究プロジェクトへの助成。",
        cautions: ["「金融・資本市場のフロンティアを拓く研究助成」は別の枠で、時期が違う"],
        sources: [{ url: "https://www.nomurafoundation.or.jp/social/research.html", title: "社会科学助成 研究助成", retrieved: D }]
      },
      {
        id: "jssf", title: "日本証券奨学財団 研究調査助成", short: "日本証券奨学財団",
        who: ["res"], funder: "zaidan", org: "公益財団法人 日本証券奨学財団", cat: "zaidan", field: "社会科学の各分野",
        amount: "1 件あたり 100 万円程度（給付の合計は 800 万円を予定）", max: null, amountShort: "100 万円程度", period: "原則 10 月から次の年の 9 月",
        cond: "日本の大学・研究機関に所属する、その年の 4 月 1 日現在 55 歳以下の研究者", ageMax: 55,
        call: "2026 年度", opens: "2026-04-01", deadline: "2026-06-30", time: "必着",
        usual: "募集要項の掲載は毎年 3 月、決定は 9〜10 月",
        summary: "社会科学の各分野の研究調査への助成。",
        cautions: ["所属機関の長の推薦書と、同じ分野の研究者の推薦書の 2 通が要る"],
        sources: [{ url: "https://jssf.or.jp/researchgrant.html", title: "研究調査助成", retrieved: D }]
      },
      // 防災・機器開発（#163。2026-12-11 に調べた）
      {
        id: "kasen_kikin", title: "河川財団 河川基金 助成（研究者・研究機関部門）", short: "河川基金 助成",
        who: ["res", "young", "grad"], funder: "zaidan", org: "公益財団法人 河川財団", cat: "zaidan", field: "河川・流域（防災・減災、治水・利水・環境）",
        amount: "研究機関は 1 年 200 万円まで・2 年 300 万円まで。一般研究者は 1 年 100 万円まで・2 年 150 万円まで。若手研究者は 60 万円まで。緊急災害調査は上限 300 万円", max: 3000000, period: "1〜2 年",
        cond: "大学・高専・自治体・法人・NPO などの研究者と研究機関。一般研究者は 2027-03-31 に 60 歳未満、若手研究者は 35 歳以下。学生は博士後期課程だけ",
        call: "2027 年度", opens: "2026-09-01", deadline: "2026-09-30", time: "17:00（厳守）",
        usual: "例年 9 月に募集し、結果は 4 月初めに知らされる",
        summary: "防災・減災や川の流域の視点から、治水・利水・環境の調査と研究を助成する。水害の研究がテーマの中心の 1 つで、文系の研究も対象。",
        cautions: ["研究機関として出す区分は、申請代表者が研究機関の長", "博士課程の学生は指導教員の了承の証明が要る", "財団の Web の申請システムで出す。大学などの間接経費は対象外", "緊急災害調査は、災害が起きたときに随時受け付ける"],
        sources: [{ url: "https://www.kasen.or.jp/kikin/tabid290.html", title: "河川基金 助成事業の募集", retrieved: D2 }]
      },
      {
        id: "secom_tokutei", title: "セコム科学技術振興財団 特定領域研究助成（危機対応科学）", short: "セコム 特定領域（防災）",
        who: ["res"], funder: "zaidan", org: "公益財団法人 セコム科学技術振興財団", cat: "zaidan", field: "防災（危機対応科学。情報科学・社会科学をまたぐ提案も可）",
        amount: "1 件あたり最大 1,500 万円／年。採択は数件程度", max: null, amountShort: "年 1,500 万円まで", period: "3 年を基本（2 年も可）",
        cond: "国内の大学・大学共同利用機関法人・国立研究開発法人の研究者（民間企業の研究者は共同研究者としてだけ）",
        call: "令和 8 年度", opens: "2026-09-07", deadline: "2026-10-05", time: "12:00（期日厳守）",
        summary: "大きな災害などの危機で、多くの組織がつながって社会全体で対応する力を研究する、大型の研究助成。",
        cautions: ["所属機関の上長の推薦・了承が要る", "メールで出す（e-Rad ではない）", "二次選考の面接に出られなければ不採択"],
        sources: [{ url: "https://www.secomzaidan.jp/tokutei.html", title: "特定領域研究助成", retrieved: D2 }]
      },
      {
        id: "nakatani", title: "中谷財団 研究助成（特別研究・開発研究・奨励研究）", short: "中谷財団 研究助成",
        who: ["res", "young"], funder: "zaidan", org: "公益財団法人 中谷財団", cat: "zaidan", field: "医工計測（生命科学と理工学の境界）",
        amount: "特別研究は 2 年で最大 3,000 万円（1 件）、開発研究は 2 年で最大 600 万円（20 件前後）、奨励研究は 2 年で最大 300 万円（30 件前後）", max: 30000000, period: "2027 年 4 月から 2 年",
        cond: "2027 年 3 月末に国内の大学などの研究機関に所属する人。奨励研究は 2027 年 3 月末に 40 歳未満",
        call: "2027 年度", opens: "2026-06-01", deadline: "2026-07-07", time: "24:00",
        usual: "例年 6 月 1 日〜7 月 7 日",
        summary: "医療や生命科学のための計測の技術と機器の開発研究を助成する。",
        cautions: ["区分ごとの金額は、公式の要項でもう一度確かめる（前の回の開発研究は 1 件最大 500 万円と紹介されていた）", "開発研究は所属機関長の承諾書、特別研究は推薦書が要る", "財団のマイページから出す"],
        sources: [{ url: "https://www.nakatani-foundation.jp/grant_tech/grant_tech_02/requirements/", title: "中谷財団 研究助成の募集要項", retrieved: D2 }]
      },
      {
        id: "amada", title: "天田財団 研究開発助成（塑性加工・レーザプロセッシング）", short: "天田財団 研究開発",
        who: ["res", "young"], funder: "zaidan", org: "公益財団法人 天田財団", cat: "zaidan", field: "金属・樹脂などの加工とレーザ加工（加工の装置・計測・AI を含む）",
        amount: "重点研究開発助成は 800 万〜1,000 万円／件、一般研究開発助成は 200 万〜300 万円／件、奨励研究助成（若手）は 180 万〜200 万円／件", max: 10000000, period: "2 年か 3 年（奨励は 2 年）",
        cond: "国内の大学・高専・公的な研究機関の研究者（ポスドクを含む。学生は不可）。奨励研究助成は 2027-03-31 に 39 歳以下",
        call: "2026 年度", opens: "2026-06-02", deadline: "2026-07-31", time: "24:00",
        usual: "例年 6〜7 月",
        summary: "ものの加工の技術・装置・計測の研究開発を助成する。若手の枠がある。",
        cautions: ["申請のときに所属長の名前を書く。採択のあと公印のある書類を出す", "助成の期間中に定年になる人は申請を控えるよう求められている"],
        sources: [{ url: "https://www.amada-f.or.jp/prog", title: "天田財団 助成プログラム", retrieved: D2 }]
      },

      // ── 事業者向けの補助金・助成 ──
      {
        id: "shinjigyo_monodukuri", title: "新事業進出・ものづくり商業サービス補助金", short: "新事業・ものづくり補助金",
        who: ["sme"], funder: "chusho", cat: "hojo",
        amount: "革新的新製品・サービス枠は上限 750 万〜2,500 万円（従業員の数による）、新事業進出枠・グローバル枠は上限 2,500 万〜7,000 万円。賃上げの特例で最大 9,000 万円。補助率 1/2〜2/3", max: 90000000,
        call: "第 2 回公募", opens: "2026-11-30", deadline: "2026-12-25", time: "15:00（厳守）",
        summary: "ものづくり補助金と新事業進出補助金を引き継いだ制度。新製品・サービスの開発、新しい事業への進出、海外展開の設備投資などを補助する。",
        cautions: ["前の「ものづくり補助金」（第 23 次まで）と「中小企業新事業進出補助金」（第 4 回まで）は公募を終え、新しい受付はこの制度に移った", "枠ごとの下限・補助率・要件は公募要領で確かめる。第 3 回の予定は、2026-12-25 の時点で公式のページにまだ無い", "採択の発表は 2027 年 3 月下旬の予定"],
        sources: [{ url: "https://shinjigyou-monodukuri.smrj.go.jp/", title: "新事業進出・ものづくり商業サービス補助金", retrieved: D4 }]
      },
      {
        id: "shoryokuka_ippan", title: "中小企業省力化投資補助金（一般型）", short: "省力化補助金 一般型",
        who: ["sme"], funder: "chusho", cat: "hojo",
        amount: "従業員の数により上限 750 万〜8,000 万円（大幅な賃上げの特例で 1,000 万〜1 億円）。補助率は中小 1/2、小規模・再生 2/3", max: 100000000,
        call: "第 9 回公募", opens: "2026-12-01", deadline: "2026-12-24", time: "17:00",
        usual: "2〜3 か月おきに 1 回（2026 年の締切は 2/27・5/15・7/31・10/16・12/24）",
        summary: "人手の足りない中小企業が、現場に合わせた省力化の設備やシステムを入れる投資を補助する。",
        cautions: ["第 9 回は 2026-12-24 で締め切った。第 10 回の予定は、2026-12-25 の時点で公式のページにまだ無い", "第 9 回の採択の発表は 2027 年 3 月下旬の予定"],
        sources: [{ url: "https://shoryokuka.smrj.go.jp/ippan/", title: "省力化投資補助金 一般型", retrieved: D4 }]
      },
      {
        id: "shoryokuka_catalog", title: "中小企業省力化投資補助金（カタログ注文型）", short: "省力化補助金 カタログ型",
        who: ["sme"], funder: "chusho", cat: "hojo",
        amount: "従業員の数により上限 1,000 万円まで（賃上げの要件を満たすと 1,500 万円まで）。補助率 1/2 以下", max: 15000000,
        call: "随時の公募", anytime: true,
        summary: "カタログに登録された省力化の製品を選んで入れるときの費用を補助する。",
        cautions: ["従業員の数ごとの上限の表は改定されている。今の表は公式のページで確かめる（2026-12-03 にも改定があった）"],
        sources: [{ url: "https://shoryokuka.smrj.go.jp/catalog/", title: "省力化投資補助金 カタログ注文型", retrieved: D }]
      },
      {
        id: "jizokuka", title: "小規模事業者持続化補助金（一般型 通常枠）", short: "持続化補助金",
        who: ["sme"], funder: "chusho", cat: "hojo",
        amount: "上限 50 万円（インボイスの特例で +50 万円、賃金引上げの特例で +150 万円、両方で +200 万円）。補助率 2/3 以内", max: 2500000,
        cond: "小規模事業者（商業・サービス業は従業員 5 人以下、宿泊・娯楽・製造そのほかは 20 人以下）。個人事業主も可",
        call: "第 20 回公募", opens: "2026-11-05", deadline: "2026-12-15", time: "17:00",
        summary: "小規模事業者が経営計画を作って行う販路の開拓と、あわせて行う業務の効率化の経費を補助する。",
        cautions: ["第 20 回は 2026-12-15 で締め切った。第 21 回の予定は、2026-12-25 の時点で公式のページにまだ無い", "締切より前に、商工会・商工会議所に事業支援計画書（様式 4）の発行を頼む必要がある（第 20 回は締切の 11 日前まで）", "賃金引上げの特例は、第 20 回から要件が変わった。満たせないと補助金が出ない", "G ビズ ID プライムが要る。電子申請だけ。後払い", "第 20 回の採択の発表は 2027 年 3 月ごろの予定"],
        sources: [{ url: "https://r6.jizokukahojokin.info/", title: "小規模事業者持続化補助金 一般型", retrieved: D4 }]
      },
      {
        id: "digital_ai", title: "デジタル化・AI 導入補助金 2026（前の IT 導入補助金）", short: "デジタル化・AI 補助金",
        who: ["sme"], funder: "chusho", cat: "hojo",
        amount: "通常枠は 5 万円以上 150 万円未満（1 プロセス以上）か、150 万円以上 450 万円以下（4 プロセス以上）。補助率 1/2 以内（条件により 2/3 以内）", max: 4500000,
        call: "通常枠ほか 1 次〜8 次締切分", opens: "2026-03-30", deadline: "2027-01-07", time: "17:00",
        summary: "登録された IT のツールや AI のツールを入れる費用を補助する。",
        cautions: ["通常枠の 2027-01-07（8 次）より後の締切は、2026-12-25 の時点で公式のスケジュールに日付が無い。これが最後の回かどうかは確かめられていない", "8 次の交付決定は 2027-02-17 の予定", "通常枠のほかの枠（インボイス枠・セキュリティ対策推進枠・複数者連携枠）の上限は確かめていない"],
        sources: [{ url: "https://it-shien.smrj.go.jp/", title: "デジタル化・AI 導入補助金 2026", retrieved: D4 }]
      },
      {
        id: "gotech", title: "成長型中小企業等研究開発支援事業（Go-Tech 事業）", short: "Go-Tech 事業",
        who: ["sme"], funder: "chusho", cat: "hojo",
        amount: "通常枠は単年度 4,500 万円・3 年度の合計 9,750 万円。大型研究開発枠は単年度 1 億円・3 年度の合計 3 億円。補助率は中小企業者等 2/3 以内", max: 300000000, period: "最大 3 年",
        cond: "中小企業者等を中心に、大学・公設試などと組んだ共同体",
        call: "令和 8 年度公募", opens: "2026-02-16", deadline: "2026-04-17", time: "17:00",
        usual: "年 1 回、2〜4 月ごろ",
        summary: "中小企業が研究機関と組んで行う、事業化を見すえた研究開発・試作を、最大 3 年間補助する。",
        cautions: ["公募の期間は検索の要約で確かめただけ（中小企業庁のページは開けなかった）。金額は公式のチラシで読んだ", "申請は e-Rad。事業が終わったあと 5 年間、事業化の状況の報告がある"],
        sources: [{ url: "https://www.chusho.meti.go.jp/koukai/hojyokin/kobo/2026/260114001.html", title: "中小企業庁 Go-Tech 事業の公募", retrieved: D, checked: "search" }]
      },
      {
        id: "shoukei_ma", title: "事業承継・M&A 補助金", short: "事業承継・M&A 補助金",
        who: ["sme"], funder: "chusho", cat: "hojo",
        amount: "事業承継促進枠 800 万〜1,000 万円、専門家活用枠 最大 600 万円（条件により最大 2,000 万円）、PMI 推進枠 最大 150 万円か 800 万〜1,000 万円、廃業・再チャレンジ枠 300 万円", max: 20000000,
        call: "16 次公募", opens: "2026-10-02", deadline: "2026-11-06", time: "17:00",
        summary: "事業承継のときの設備投資、M&A の専門家の費用、統合のあとの取り組み、廃業の費用を補助する。",
        cautions: ["補助率は確かめられていない。次の回（17 次）の予定は、2026-12-25 の時点で公式のページにまだ無い", "16 次の採択の発表は、2026 年 12 月下旬〜2027 年 1 月上旬に変わった", "金額は中小機構の記事で読んだ（期限は公式のページ）"],
        sources: [{ url: "https://shoukei-mahojokin.go.jp/r7h/", title: "事業承継・M&A 補助金", retrieved: D4 }]
      },
      {
        id: "daikibo", title: "中堅・中小・スタートアップ企業の賃上げに向けた省力化等の大規模成長投資補助金", short: "大規模成長投資補助金",
        who: ["sme", "startup"], funder: "meti", cat: "hojo",
        amount: "上限 50 億円・補助率 1/3 以下", max: 5000000000, cond: "常時使用する従業員が 2,000 人以下の中堅・中小企業（最大 10 社のコンソーシアムも可）",
        call: "6 次公募（採択の結果は 2026 年 11 月に公表）", deadline: null, deadlineNote: "6 次の公募の期間と、次の回の予定は確かめられていない",
        summary: "人手不足に対応する工場・物流の拠点などの、大規模な設備投資を補助する。",
        cautions: ["金額は 3 次・4 次公募の案内で読んだ。5 次・6 次のページは開けなかった"],
        sources: [{ url: "https://seichotoushi-hojo.jp/", title: "大規模成長投資補助金", retrieved: D }]
      },
      {
        id: "nedo_dtsu", title: "NEDO ディープテック・スタートアップ支援事業（DTSU）", short: "NEDO DTSU",
        who: ["startup"], funder: "nedo", cat: "hojo",
        amount: "STS は 3 億円か 5 億円以内、PCA は 5 億円か 10 億円以内、DMP は 25 億円以内。NEDO の負担は 2/3 以内。1 件あたりの上限は 30 億円", max: 3000000000, period: "最長 6 年",
        cond: "ディープテックの分野のスタートアップ（STS だけは法人の設立の準備中でも可）",
        call: "第 10 回公募", opens: "2026-09-03", deadline: "2026-09-08", time: "正午",
        usual: "通年の公募で、提案を受け付ける期間が年に 4 回ほど",
        summary: "長い研究開発と大きな資金が要るスタートアップの、実用化の研究開発と量産化の実証を、VC などとの協調を前提に助成する。",
        cautions: ["第 10 回より後の回が出ているかは確かめていない"],
        sources: [{ url: "https://www.nedo.go.jp/koubo/CA2_100521.html", title: "NEDO DTSU の公募", retrieved: D }]
      },
      {
        id: "nedo_nep", title: "NEDO ディープテック分野での人材発掘・起業家育成事業（NEP）躍進コース", short: "NEDO NEP 躍進",
        who: ["startup"], funder: "nedo", cat: "hojo",
        amount: "躍進 500 は補助の対象の費用 500 万円未満、躍進 3000 は 3,000 万円以内。補助率 1/1", max: 30000000, period: "12 か月以内",
        cond: "躍進 500・3000 は法人。カーブアウト A は個人・チーム",
        call: "2026 年度", opens: "2026-03-09", deadline: "2026-04-17", time: "正午",
        summary: "技術の種を持つ研究開発型のスタートアップの、事業化の見込みの調査・研究開発・試作を支える。",
        cautions: ["個人向けの開拓コースは調べていない"],
        sources: [{ url: "https://www.nedo.go.jp/koubo/CA2_100514.html", title: "NEDO NEP 躍進コースの公募", retrieved: D }]
      },
      {
        id: "ict_startup_league", title: "総務省 ICT スタートアップリーグ（スタートアップ創出型萌芽的研究開発支援事業）", short: "ICT スタートアップリーグ",
        who: ["startup"], funder: "soumu", cat: "hojo", field: "ICT",
        amount: "フェーズ 1 は最大 500 万円、フェーズ 2 は最大 3,000 万円（補助率 10/10）", max: 30000000,
        cond: "起業や事業の拡大を目指す、ICT の分野のスタートアップなど",
        call: "令和 8 年度", opens: "2026-02-03", deadline: "2026-03-24", time: "18:00",
        summary: "ICT の分野の研究開発費の支援と、官民一体の伴走の支援。",
        cautions: ["金額は検索の要約で確かめただけで、別の数字（最大 300 万円・2,000 万円）を書いた紹介もある。公募要領で確かめる（期限は総務省の発表で読んだ）"],
        sources: [{ url: "https://www.soumu.go.jp/menu_news/s-news/01tsushin03_02000443.html", title: "総務省 ICT スタートアップリーグの公募の発表", retrieved: D }]
      },
      {
        id: "tokyo_shinseihin", title: "東京都 新製品・新技術開発助成事業", short: "都 新製品・新技術",
        who: ["sme", "startup"], funder: "tokyo", cat: "hojo", area: "東京都",
        amount: "助成の限度額 2,500 万円。助成率 1/2 以内（賃金引上げの計画で 3/4 以内、小規模企業者は 4/5 以内）", max: 25000000,
        cond: "都内で実質的に事業をしている中小企業者（会社・個人事業者）と、都内での創業を具体的に計画している個人",
        call: "令和 8 年度", opens: "2026-03-27", deadline: "2026-04-17", time: "17:00",
        summary: "実用化の見込みがある新製品・新技術の研究開発の経費を助成する。",
        cautions: ["令和 9 年度の募集の時期は確かめられていない"],
        sources: [{ url: "https://www.tokyo-kosha.or.jp/support/josei/jigyo/shinseihin.html", title: "新製品・新技術開発助成事業", retrieved: D }]
      },
      {
        id: "tokyo_sogyo", title: "東京都 創業助成事業", short: "都 創業助成",
        who: ["startup"], funder: "tokyo", cat: "hojo", area: "東京都",
        amount: "上限 400 万円・下限 100 万円。助成率 2/3 以内", max: 4000000,
        cond: "都内での創業を具体的に計画している個人か、創業して 5 年未満の中小企業者等で、決まった要件を満たす人",
        call: "令和 8 年度 第 2 回", opens: "2026-09-29", deadline: "2026-10-08", time: "23:59",
        usual: "年 2 回（第 1 回・第 2 回）",
        summary: "都内で創業する人の、賃借料・広告費・人件費などの初めの経費を助成する。",
        cautions: ["指定の創業支援の事業を使っていることが要件", "J グランツで申請し、G ビズ ID プライムが要る（検索の要約）"],
        sources: [{ url: "https://startup-station.jp/m2/services/sogyokassei/", title: "TOKYO 創業ステーション 創業助成事業", retrieved: D }]
      },
      // 実証・防災（#163。2026-12-11 に調べた）
      {
        id: "mlit_sbir_kensetsu", title: "国土交通省 SBIR 建設技術研究開発助成制度", short: "国交省 建設技術 助成",
        who: ["sme", "startup", "res"], funder: "mlit", cat: "hojo", field: "建設技術（防災・減災、維持管理、i-Construction など）",
        amount: "一般タイプは 4,000 万円（総額。年度の上限 2,000 万円）・2 年。中小・スタートアップ企業タイプは 1 年目 700 万円、2〜3 年目の総額 4,000 万円（年度の上限 2,000 万円）・3 年", max: 47000000, period: "2〜3 年",
        cond: "一般タイプは民間企業・大学など（共同研究も可）。中小・スタートアップ企業タイプは中小企業・スタートアップ（大学などとの共同研究も可）",
        call: "R9 年度", opens: "2026-12-23", deadline: "2027-02-19", time: "17:00", usual: "12 月下旬〜2 月下旬",
        deadlineNote: "一般タイプと中小・スタートアップ企業タイプで同じ締切",
        summary: "国土交通省が示すテーマに沿った建設技術の研究開発を助成する。防災・減災はテーマの 1 つ。中小企業・スタートアップ向けのタイプがある。",
        cautions: ["応募は e-Rad", "鉄道・港湾・空港など運輸の分野は対象外", "金額は R8 年度の公募で読んだもの。R9 年度に変わったかは確かめていないので、公募要領で確かめる"],
        sources: [{ url: "https://www.mlit.go.jp/tec/tec_tk_000121.html", title: "建設技術研究開発助成制度", retrieved: D4 }, { url: "https://www.mlit.go.jp/report/press/kanbo08_hh_001278.html", title: "国土交通省 報道発表（R9 年度の公募）", retrieved: D4 }]
      },
      {
        id: "env_cn_startup", title: "環境省 カーボンニュートラル技術開発・実証事業（スタートアップ企業への事業促進支援）", short: "環境省 CN 実証 SU 枠",
        who: ["startup", "sme"], funder: "env", cat: "hojo", field: "脱炭素（環境・エネルギー）",
        amount: "定額の補助。概念実証（PoC）・実現可能性調査（FS）は上限 1,000 万円、小規模研究開発は上限 5,000 万円（年あたり）", max: null, amountShort: "1,000〜5,000 万円まで（定額）",
        period: "原則単年度（小規模研究開発は 2 年も可）",
        cond: "おおむね 15 年以内に創業した中小企業者など、個人・個人事業主など",
        call: "令和 8 年度", opens: "2026-06-08", deadline: "2026-06-30", time: "17:00（必着）",
        summary: "脱炭素の技術を持つ若い会社や個人の、概念実証・実現可能性調査・小さな研究開発を定額で補助する。",
        cautions: ["単年度の事業は 2 月末までに終える", "申請の窓口は環境省が選んだ執行団体。出し方は執行団体のページで確かめる", "次の回は確かめられていない"],
        sources: [{ url: "https://www.env.go.jp/press/press_05090.html", title: "環境省 スタートアップ企業に対する事業促進支援事業の公募", retrieved: D2 }]
      },
      {
        id: "env_cn_rd", title: "環境省 地域共創・セクター横断型カーボンニュートラル技術開発・実証事業", short: "環境省 CN 技術実証",
        who: ["sme", "res"], funder: "env", cat: "hojo", field: "脱炭素（交通・住宅と建築物・バイオマスと循環資源・再生可能エネルギー・社会システム）",
        amount: "委託は単年度の上限 5 億円、補助は単年度の上限 2.5 億円（補助率は最大 1/2）", max: null, amountShort: "年 5 億円まで", period: "原則 3 年度以内",
        cond: "民間企業・大学・団体など",
        call: "令和 8 年度", opens: "2026-03-30", deadline: "2026-04-30", time: "15:00（必着）",
        usual: "例年 1 月ごろに 1 次公募、4 月ごろに 2 次公募（公式の説明。令和 8 年度は春にまとめて行った）",
        summary: "脱炭素の技術の開発と実証を、委託か補助で大きく支える。テーマ枠とボトムアップ型がある。",
        cautions: ["事業が終わってから 2〜3 年で世に出す計画が要る", "令和 9 年度の公募の予定は確かめられていない"],
        sources: [{ url: "https://www.env.go.jp/press/press_03815.html", title: "環境省 令和 8 年度の公募の発表", retrieved: D2 }]
      },

      // ── ブロックチェーンの助成 ──
      {
        id: "ef_esp", title: "Ethereum Foundation Ecosystem Support Program（Wishlist・RFP）", short: "EF ESP",
        who: ["dev", "res"], funder: "chainf", org: "Ethereum Foundation", cat: "chain",
        amount: "決まった額は無い（範囲と難しさで決まる。RFP には予算の目安が付くことがある）。原則 ETH で払われる", max: null, amountShort: "規模による",
        call: "Wishlist と RFP の項目に応募する形", deadline: null, deadlineNote: "項目ごと。今開いている項目は公式のページで確かめる",
        usual: "多くの申請は 3〜6 週間で審査される",
        summary: "Ethereum Foundation の各チームが挙げた Wishlist や RFP に対して、方法・工程・成果物を書いて申請する。成果はオープンソースで非商用であること。",
        cautions: ["採択のあとに、本人確認と助成の書面の取り交わしがある"],
        sources: [{ url: "https://esp.ethereum.foundation/applicants", title: "ESP 申請する人へ", retrieved: D }]
      },
      {
        id: "ef_phd", title: "Ethereum Foundation PhD Fellowship Program", short: "EF PhD Fellowship",
        who: ["grad"], funder: "chainf", org: "Ethereum Foundation", cat: "chain",
        amount: "1 年間で 24,000 USD（今の奨学金への上乗せ）。9〜10 件", max: null, amountShort: "24,000 USD／年", period: "1 年",
        cond: "大学・研究機関の博士課程に在籍している人",
        call: "2026 年", opens: "2026-02-02", deadline: "2026-04-22", time: "23:59 AoE",
        summary: "Ethereum に関わる研究をする博士課程の学生への給付。",
        cautions: ["締切を 2026-04-01 と書いている公式の案内もある（検索の要約）。次の回があるかは確かめられていない"],
        sources: [{ url: "https://esp.ethereum.foundation/rounds/phdfp26", title: "PhD Fellowship Program 2026", retrieved: D }]
      },
      {
        id: "solana_grants", title: "Solana Foundation Grants", short: "Solana Grants",
        who: ["dev", "startup", "res"], funder: "chainf", org: "Solana Foundation", cat: "chain",
        amount: "上限・範囲は書かれていない。マイルストーンごとに払われる", max: null, amountShort: "規模による",
        call: "随時", anytime: true,
        usual: "審査が始まるまで約 1 週間、決まるまで約 3 週間",
        summary: "Solana の公共財になるプロジェクトへの助成。個人・チーム・企業・非営利・大学のだれでも申請できる。",
        cautions: ["申請には、概要・公共財である理由・マイルストーンつきの予算を書く"],
        sources: [{ url: "https://solana.org/grants-funding", title: "Solana Foundation Grants", retrieved: D }]
      },
      {
        id: "optimism_s9", title: "Optimism Season 9 Grants Council", short: "Optimism Grants",
        who: ["dev", "startup"], funder: "chainf", org: "Optimism Collective（Governance Fund）", cat: "chain",
        amount: "Grants Council の予算は 3.89M OP。1 件あたりの上限は書かれていない", max: null, amountShort: "予算 3.89M OP",
        cond: "Superchain の対象のチェーンに自分のコントラクトを置いているプロジェクト",
        call: "Season 9", opens: "2026-02-11", deadline: "2026-05-20",
        summary: "ガバナンスが決めた目標に沿うプロジェクトに OP を助成する。Season 9 は、優先のペアの DEX の TVL か手数料を伸ばす案が対象。",
        cautions: ["Retro Funding の今の回は確かめられていない"],
        sources: [{ url: "https://gov.optimism.io/t/season-9-grants-council-applications-now-open/10599", title: "Season 9 Grants Council の募集", retrieved: D }]
      },
      {
        id: "arbitrum_grants", title: "Arbitrum の助成・支援プログラム", short: "Arbitrum の助成",
        who: ["dev", "startup"], funder: "chainf", org: "Arbitrum Foundation・Arbitrum DAO", cat: "chain",
        amount: "プログラムごと（監査の費用の補助、ガス代の肩代わり、最大 50 万 USD 分のクレジット など）", max: null, amountShort: "プログラムごと",
        call: "募集中のプログラムが 5 つ", anytime: true, deadlineNote: "どのプログラムにも締切は書かれていない",
        summary: "財団と DAO の助成・支援プログラムの一覧。現金の助成より、条件つきのインセンティブやクレジットが中心。",
        cautions: ["Arbitrum Foundation Grant Program は「近く受付を始める」のまま、休止の側に並んでいる"],
        sources: [{ url: "https://arbitrum.foundation/grants", title: "Arbitrum Foundation Grants", retrieved: D }]
      }
    ]
  };

  // ── 採択事例（Issue #139）。形は上の頭のコメント。制度ごとに 2〜3 件（見つからなかった制度は載せないか、採択の数だけ） ──
  const CASE_DAY = "2026-12-09";
  const CASES = {
    // ── 国の研究費・フェローシップ ──
    kakenhi_s: {
      stat: { text: "2025 年度: 応募 568 件・採択 69 件（採択率 12.1%）", url: "https://www.mext.go.jp/content/20260327-mxt_gakjokik-000048532_1.pdf" },
      cases: [
        { year: "2026 年度", title: "高歪み中間体の発見を起点とする核酸塩基光化学の新展開", org: "京都大学", who: "大学の研究者（教授）", kind: "basic", summary: "紫外線を受けた核酸の塩基が、強くねじれた一時的な形になる仕組みを調べる研究。RNA が光で傷つく理由の解明にもつなげる。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K21754/" },
        { year: "2024 年度", title: "配列制御高分子：配列物性の学理構築と革新材料開発", org: "京都大学", who: "大学の研究者", kind: "tech", summary: "部品の並び順をそろえた高分子をつくり、並び方と性質の関係を調べて新しい材料に生かす研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25K24655/" },
        { year: "2024 年度", title: "神経障害性疼痛に対する生体レジリエンス機構の解明と診断・治療への応用", org: "九州大学", who: "大学の研究者", kind: "med", summary: "神経が傷ついて続く痛みを、体が自分でおさえる仕組みを調べ、診断と治療に生かす研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25K24670/" }
      ]
    },
    kakenhi_a: {
      stat: { text: "2025 年度: 応募 2,468 件・採択 643 件（採択率 26.1%）", url: "https://www.mext.go.jp/content/20260327-mxt_gakjokik-000048532_1.pdf" },
      cases: [
        { year: "2026 年度", title: "非対称グラフェンナノリボンで拓く半導体テクノロジー", org: "京都大学", who: "大学の研究者", kind: "tech", summary: "左右の形がちがう細い帯状の炭素（グラフェンナノリボン）を使って、新しい半導体の技術をつくる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26H02223/" },
        { year: "2025 年度", title: "JWSTとすばるPFSの分光観測と理論研究で明かす初期の宇宙進化", org: "国立天文台", who: "研究機関の研究者", kind: "basic", summary: "宇宙望遠鏡とすばる望遠鏡の観測と理論を合わせて、宇宙のはじめのころの変化を調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25H00674/" },
        { year: "2025 年度", title: "組織マネジメントと雇用平等・労使コミュニケーションについての実証研究", org: "武蔵大学", who: "大学の研究者", kind: "society", summary: "会社の組織の運営が、働く人の平等や、会社と働く人との話し合いにどう関わるかをデータで調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25H00548/" }
      ]
    },
    kakenhi_b: {
      stat: { text: "2025 年度: 応募 12,312 件・採択 3,290 件（採択率 26.7%）", url: "https://www.mext.go.jp/content/20260327-mxt_gakjokik-000048532_1.pdf" },
      cases: [
        { year: "2026 年度", title: "スマートフォン認知行動療法のAI超個別最適化のためのプラットフォーム試験", org: "京都大学", who: "大学の研究者", kind: "med", summary: "スマホで受ける認知行動療法を、AI で一人ひとりに合う形にするための試験をする研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K02651/" },
        { year: "2026 年度", title: "グラフェン／Ag薄膜／グラフェン構造を用いた新規フレキシブル透明導電膜の開発", org: "青山学院大学", who: "大学の研究者", kind: "tech", summary: "グラフェンで銀の薄い膜をはさみ、曲げられて電気を通す透明な膜をつくる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K00984/" },
        { year: "2026 年度", title: "アフリカにおけるローカルな社会福祉の実践に関する研究", org: "立命館大学", who: "大学の研究者", kind: "society", summary: "アフリカの地域の人たちが自分たちで行っている助け合いや福祉のやり方を調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K03168/" }
      ]
    },
    kakenhi_c: {
      stat: { text: "2025 年度: 応募 46,497 件・採択 12,756 件（採択率 27.4%）", url: "https://www.mext.go.jp/content/20260327-mxt_gakjokik-000048532_1.pdf" },
      cases: [
        { year: "2026 年度", title: "膀胱内尿量と直腸内便量を同時計測可能な失禁予防システムの開発と評価", org: "有明工業高等専門学校", who: "高専の研究者", kind: "med", summary: "ぼうこうの尿の量と直腸の便の量を同時に測り、もらす前に知らせる仕組みをつくって確かめる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K15781/" },
        { year: "2026 年度", title: "日本の災害用井戸制度－その発達史の解明－", org: "立教大学", who: "大学の研究者", kind: "society", summary: "災害のときに使う井戸の制度が、日本でどのようにできてきたかを歴史から調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K15279/" },
        { year: "2026 年度", title: "展示映像における記録・保存・提示環境再現に基づく没入型体験の体系化", org: "九州大学", who: "大学の研究者", kind: "society", summary: "展示で使われた映像の記録・保存・見せ方を再現し、その場にいるような体験をまとめる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K15120/" }
      ]
    },
    kakenhi_wakate: {
      stat: { text: "2025 年度: 応募 13,883 件・採択 5,585 件（採択率 40.2%）", url: "https://www.mext.go.jp/content/20260327-mxt_gakjokik-000048532_1.pdf" },
      cases: [
        { year: "2026 年度", title: "南極沿岸域におけるマイクロプラスチックの流入と輸送過程の解明", org: "九州大学", who: "若手研究者", kind: "env", summary: "南極の海岸近くに小さなプラスチックのごみがどう入り、どう運ばれるかを調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K21424/" },
        { year: "2026 年度", title: "膠芽腫に対するiPS由来NKT細胞を用いた新規免疫治療の基盤構築", org: "千葉大学", who: "若手研究者", kind: "med", summary: "iPS 細胞からつくった免疫の細胞で、脳のがん（膠芽腫）を治す方法の土台をつくる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K19816/" },
        { year: "2026 年度", title: "新しい胎児発育不全（FGR）診断基準の臨床的妥当性に関する全国多施設前向き研究", org: "東邦大学", who: "若手研究者", kind: "med", summary: "おなかの赤ちゃんの育ちが遅いことを見分ける新しい基準が役に立つかを、全国の病院で確かめる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K19998/" }
      ]
    },
    kakenhi_chosen: {
      stat: { text: "2025 年度: 開拓 応募 1,664 件・採択 184 件（採択率 11.1%）、萌芽 応募 9,001 件・採択 1,100 件（採択率 12.2%）", url: "https://www.mext.go.jp/content/20260327-mxt_gakjokik-000048532_1.pdf" },
      cases: [
        { year: "2026 年度", title: "海底光ファイバDASによる巨大津波観測手法の開拓", org: "北海道大学", who: "大学の研究者（萌芽）", kind: "tech", summary: "海の底の光ファイバーを振動のセンサーとして使い、大きな津波を観測する方法をつくる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K22362/" },
        { year: "2026 年度", title: "地域・産業・民具と接続した 往還型デジタルゲーム制作研究", org: "立命館大学", who: "大学の研究者（萌芽）", kind: "society", summary: "地域の産業や昔の道具とつながるデジタルゲームを作りながら、その作り方を調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K21990/" },
        { year: "2025 年度", title: "火山噴火は鉄制限海域の生物ポンプ効率を高めるか？沈降粒子と堆積物から探る", org: "九州大学", who: "大学の研究者（萌芽）", kind: "env", summary: "火山の灰が鉄の少ない海に入ると、海の生き物が炭素を海底へ運ぶ働きが強まるかを調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25K22859/" }
      ]
    },
    kakenhi_start: {
      stat: { text: "2025 年度: 応募 4,617 件・採択 1,533 件（採択率 33.2%）", url: "https://www.mext.go.jp/content/20260327-mxt_gakjokik-000048532_1.pdf" },
      cases: [
        { year: "2025 年度", title: "環境DNAで解明する北極チュクチ海におけるタラ科魚類の分布の年変動", org: "北海道大学", who: "研究を始めたばかりの研究者", kind: "env", summary: "海の水に残る生き物の DNA から、北極の海のタラのなかまの分布が年ごとにどう変わるかを調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25K24437/" },
        { year: "2025 年度", title: "急性呼吸器感染症（ARI）関連ウイルスを標的とする下水サーベイランス技術の最適化", org: "北海道立衛生研究所", who: "研究を始めたばかりの研究者", kind: "med", summary: "下水を調べて、かぜのような呼吸の病気のウイルスがはやっているかを知る方法を良くする研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25K24283/" },
        { year: "2026 年度", title: "外国人表象の地域差と変容：1990年以降の新聞分析", org: "同志社大学", who: "研究を始めたばかりの研究者", kind: "society", summary: "1990 年からの新聞で、外国人がどう書かれてきたか、地域でどうちがうかを調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-26K24351/" }
      ]
    },
    kakenhi_henkaku: {
      stat: { text: "2025 年度（研究領域）: (A) 応募 150 件・採択 15 件（採択率 10.0%）、(B) 応募 143 件・採択 18 件（採択率 12.6%）", url: "https://www.mext.go.jp/content/20260327-mxt_gakjokik-000048532_1.pdf" },
      cases: [
        { year: "2024 年度", title: "グローバル南極学：大変化する氷床と地球環境の連鎖をつなぐ", org: "北海道大学", who: "大学の研究者のグループ（(A)・総括班）", kind: "env", summary: "大きく変わりつつある南極の氷と、地球全体の環境とのつながりを、分野をこえて調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-ORGANIZER-24H02339/" },
        { year: "2024 年度", title: "マテリアマインド：物心共創人類史学の構築", org: "岡山大学", who: "大学の研究者のグループ（(A)・総括班）", kind: "society", summary: "人と「もの」が一緒に心や社会をつくってきたという見方で、人類の歴史を調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-ORGANIZER-24H02195/" },
        { year: "2024 年度", title: "科学と芸術と産業をつなぐ折紙", org: "東京大学", who: "大学の研究者のグループ（(B)・総括班）", kind: "tech", summary: "折り紙を手がかりに、科学・芸術・ものづくりをつなぐ研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-ORGANIZER-25K24762/" }
      ]
    },
    kakenhi_kokusai: {
      stat: { text: "2025 年度: 応募 341 件・採択 113 件（採択率 33.1%）", url: "https://www.mext.go.jp/content/20260327-mxt_gakjokik-000048532_1.pdf" },
      cases: [
        { year: "2025 年度", title: "非構造化データを活用した高齢者ケアAI支援ツールの開発", org: "東京科学大学", who: "大学の研究者", kind: "it", summary: "介護の記録の文章など形のそろっていないデータを使い、高齢者のケアを助ける AI の道具を海外と一緒につくる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25KK0099/" },
        { year: "2025 年度", title: "コウモリ由来レオウイルスの感染制御に向けたウイルス抗原の多様性の解明", org: "東京農工大学", who: "大学の研究者", kind: "med", summary: "コウモリから見つかるウイルスの性質のちがいを調べ、感染をおさえる方法につなげる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25KK0098/" },
        { year: "2025 年度", title: "日米連携による超還元的光触媒と糖質・フッ素化学の融合的分子編集", org: "岐阜薬科大学", who: "大学の研究者", kind: "tech", summary: "日本とアメリカが協力し、光で働く触媒で糖やフッ素をふくむ分子を自在に組みかえる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-25KK0112/" }
      ]
    },
    jsps_dc: {
      stat: { text: "2026 年度採用: DC1 申請 5,637 人・採用 634 人（約 11.2%）、DC2 申請 8,609 人・採用 1,026 人（約 11.9%）（2026 年 10 月 1 日の時点。率は人数から計算）", url: "https://www.jsps.go.jp/j-pd/pd_saiyo.html" },
      cases: [
        { year: "2024 年度", title: "水素結合型強誘電体におけるプロトン制御と超高速バルク光起電力スイッチ", org: "東京科学大学", who: "大学院生（博士課程・DC1）", kind: "tech", summary: "結晶の中の水素の動きを使って、光を当てるととても速く電気が切りかわる材料を調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-24KJ1088/" },
        { year: "2024 年度", title: "初期キリスト教社会における宗教実践としての食事", org: "京都大学", who: "大学院生（博士課程・DC1）", kind: "society", summary: "はじめのころのキリスト教の人たちにとって、食事が信仰の行いとしてどんな意味を持ったかを調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-24KJ1458/" },
        { year: "2024 年度", title: "都市形態を考慮した猛暑日の暑さ指数の時空間分布と緩和策に関する研究", org: "東京大学", who: "大学院生（博士課程・DC2）", kind: "env", summary: "建物の並びなど町の形を考えに入れて、とても暑い日の暑さの広がり方とやわらげ方を調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-24KJ0763/" }
      ]
    },
    jsps_pd: {
      stat: { text: "2026 年度採用: PD 申請 1,544 人・採用 354 人（約 22.9%。採用前に博士号を取って PD に変わった DC の人をふくむ。率は人数から計算）", url: "https://www.jsps.go.jp/j-pd/pd_saiyo.html" },
      cases: [
        { year: "2024 年度", title: "チョウ目昆虫のW染色体上で繰り返される性決定因子誕生の歴史", org: "千葉大学", who: "博士号を持つ若手研究者（PD）", kind: "basic", summary: "チョウやガのなかまで、オスかメスかを決める遺伝子が何度も新しく生まれてきた歴史を調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-24KJ0036/" },
        { year: "2024 年度", title: "根粒形成時におけるレグヘモグロビンの新機能の解明", org: "岩手大学", who: "博士号を持つ若手研究者（PD）", kind: "env", summary: "マメ科の植物の根にできるこぶ（根粒）で働くたんぱく質の、新しい役割を調べる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-24KJ0009/" },
        { year: "2023 年度", title: "魚の鮮度が目視で確認できる呈色反応型酢酸セルロースフィルム包材の開発", org: "筑波大学", who: "博士号を持つ若手研究者（PD）", kind: "tech", summary: "魚の新しさが色の変化で目で分かる、植物由来の包装フィルムをつくる研究。", url: "https://kaken.nii.ac.jp/ja/grant/KAKENHI-PROJECT-23KJ0275/" }
      ]
    },
    jsps_kaigai: {
      trend: "2025 年度の新規採用者の一覧 188 件のうち、医歯薬学が 85 件でいちばん多い。",
      cases: [
        { year: "2025 年度", title: "実環境に即した数式駆動データによる適応的視覚事前学習", org: "筑波大学", who: "大学院生（博士課程）", kind: "it", summary: "数式から作った画像データで画像 AI を前もって学ばせ、実際の場面に合わせる方法を、ドイツの大学で研究する。", url: "https://www.jsps.go.jp/j-ab/ab_list/list_r7.html" },
        { year: "2025 年度", title: "真皮と皮膚付属器を有する次世代型ヒト皮膚移植片の開発", org: "東京医科歯科大学", who: "大学の研究者（非常勤講師）", kind: "med", summary: "皮ふの深いところや毛穴などもそなえた、移植用の人の皮ふを、アメリカの大学でつくる研究。", url: "https://www.jsps.go.jp/j-ab/ab_list/list_r7.html" },
        { year: "2025 年度", title: "行政法における法形式・行為形式の再定位ー都市法における制度設計の国際比較を例に", org: "北海道大学", who: "大学の研究者（准教授）", kind: "society", summary: "まちづくりの法律を国ごとにくらべ、行政の決まりの形を考えなおす研究。ドイツの大学で行う。", url: "https://www.jsps.go.jp/j-ab/ab_list/list_r7.html" }
      ]
    },
    jst_presto: {
      stat: { text: "2025 年度: 応募 1,734 件・採択 168 件（採択率 9.7%）", url: "https://www.jst.go.jp/pr/info/info1793/index.html" },
      cases: [
        { year: "2025 年度", title: "フォクソニック量子物質が拓くマクロな固体材料のレーザー冷却", org: "北海道大学", who: "大学の研究者（准教授）", kind: "basic", summary: "光と結晶の振動が結びついた状態を使い、目に見える大きさの固体をレーザーで冷やす研究。", url: "https://www.jst.go.jp/kisoken/presto/application/2025/250918/250918presto.pdf" },
        { year: "2025 年度", title: "結晶空間設計による量子マテリアル開拓", org: "大阪公立大学", who: "大学の研究者（准教授）", kind: "tech", summary: "結晶の中の原子の並び方を設計して、新しい量子の性質を持つ材料を見つける研究。", url: "https://www.jst.go.jp/kisoken/presto/application/2025/250918/250918presto.pdf" },
        { year: "2025 年度", title: "光-物質ハイブリッド量子干渉を用いた超高感度準粒子計測技術の研究", org: "京都大学", who: "大学の研究者（助教）", kind: "tech", summary: "光と物質がまじり合った状態の干渉を使い、物質の中の小さな動きをとても敏感に測る研究。", url: "https://www.jst.go.jp/kisoken/presto/application/2025/250918/250918presto.pdf" }
      ]
    },
    jst_actx: {
      stat: { text: "2025 年度: 応募 745 件・採択 110 件（採択率 14.8%）", url: "https://www.jst.go.jp/pr/info/info1793/index.html" },
      cases: [
        { year: "2025 年度", title: "“音で見る”細胞：高周波超音波が拓く三次元メカノバイオロジー", org: "東京農工大学", who: "若手研究者（助教）", kind: "med", summary: "高い周波数の超音波で、細胞の固さや力のかかり方を立体的に調べる研究。", url: "https://www.jst.go.jp/kisoken/act-x/application/2025/250918/250918act-x.pdf" },
        { year: "2025 年度", title: "細胞間セントラルドグマの実証", org: "東京大学", who: "大学院生", kind: "basic", summary: "遺伝の情報が細胞と細胞のあいだで受けわたされるかを確かめる研究。", url: "https://www.jst.go.jp/kisoken/act-x/application/2025/250918/250918act-x.pdf" },
        { year: "2025 年度", title: "細胞内シグナル可視化技術開発による記憶形成の機序解明", org: "京都大学", who: "若手研究者（特定助教）", kind: "med", summary: "細胞の中の信号を目に見えるようにする技術をつくり、記憶ができる仕組みを調べる研究。", url: "https://www.jst.go.jp/kisoken/act-x/application/2025/250918/250918act-x.pdf" }
      ]
    },
    jst_crest: {
      stat: { text: "2025 年度: 応募 826 件・採択 60 件（採択率 7.3%）", url: "https://www.jst.go.jp/pr/info/info1793/index.html" },
      trend: "2025 年度の事例は、材料の「ゆらぎ」を測って制御し、有機 EL・触媒・半導体の材料に生かすチームの研究が並ぶ。",
      cases: [
        { year: "2025 年度", title: "励起状態のゆらぎの制御による有機 EL 材料の革新", org: "大阪大学", who: "大学の研究者（准教授）を中心とするチーム", kind: "tech", summary: "光る分子の中のゆらぎをコントロールして、有機 EL の材料を良くする研究。", url: "https://www.jst.go.jp/kisoken/crest/application/2025/250918/250918crest.pdf" },
        { year: "2025 年度", title: "動的準安定活性種の時間・空間変動の計測・理論化を基盤とする触媒開発", org: "北海道大学", who: "大学の研究者（教授）を中心とするチーム", kind: "tech", summary: "触媒の中で一時的にできる活発な部分の変化を測って理論にし、新しい触媒をつくる研究。", url: "https://www.jst.go.jp/kisoken/crest/application/2025/250918/250918crest.pdf" },
        { year: "2025 年度", title: "ゆらぎ制御による次世代半導体用高分子絶縁材料の創製", org: "東京科学大学", who: "大学の研究者（教授）を中心とするチーム", kind: "tech", summary: "高分子のゆらぎをコントロールして、次の世代の半導体に使う電気を通さない材料をつくる研究。", url: "https://www.jst.go.jp/kisoken/crest/application/2025/250918/250918crest.pdf" }
      ]
    },
    jst_souhatsu: {
      stat: { text: "2025 年度の公募: 応募 2,217 件・採択 257 件（採択率 約 11.6%。率は件数から計算）", url: "https://www.jst.go.jp/pr/info/info1845/index.html" },
      cases: [
        { year: "2025 年度", title: "植物修飾分子による情報伝達の新原理解明と自在制御", org: "神戸大学", who: "大学の研究者（准教授）", kind: "env", summary: "植物の中で分子につく小さな目じるしが情報を伝える仕組みを調べ、思いどおりに動かす研究。", url: "https://www.jst.go.jp/souhatsu/document/res2025.pdf" },
        { year: "2025 年度", title: "ナノ輸送科学を拓くダイヤモンド量子イメージング", org: "東京科学大学", who: "大学の研究者（准教授）", kind: "tech", summary: "ダイヤモンドを使った量子のセンサーで、とても小さな世界でのものの運ばれ方を見る研究。", url: "https://www.jst.go.jp/souhatsu/document/res2025.pdf" },
        { year: "2025 年度", title: "事象の地平面近傍の磁場から紐解くブラックホール物理", org: "大阪大学", who: "大学の研究者（准教授）", kind: "basic", summary: "ブラックホールのすぐ近くの磁場から、ブラックホールの物理を調べる研究。", url: "https://www.jst.go.jp/souhatsu/document/res2025.pdf" }
      ]
    },
    jst_spring: {
      stat: { text: "令和 9 年度の支援プロジェクト（2026 年の公募）: 応募 103 件・決定 86 件（87 大学。うち新しく始める大学のプロジェクトが 8 件）。採択は大学ごとで、一覧に課題名は無い", url: "https://www.jst.go.jp/pr/info/info1879/pdf/info1879.pdf" },
      cases: []
    },
    amed_gan_wakate: {
      stat: { text: "2025 年度 Field3-8（若手育成枠）: 応募 32 件・ヒアリング 4 件・採択 3 件", url: "https://www.amed.go.jp/koubo/15/01/1501C_00122.html" },
      cases: [
        { year: "2025 年度", title: "急性骨髄性白血病のエピゲノムサブタイプと特異的転写異常を標的とする治療開発", org: "京都大学", who: "若手研究者（助教）", kind: "med", summary: "急性骨髄性白血病を遺伝子の働き方のちがいで分け、それぞれに合う治療をつくる研究。", url: "https://www.amed.go.jp/koubo/15/01/1501C_00122.html" },
        { year: "2025 年度", title: "直腸癌患者におけるTotal Neoadjuvant Therapy治療効果を予測する因子の解明と非手術管理予測アルゴリズムの開発", org: "国立がん研究センター", who: "医療機関の研究者", kind: "med", summary: "直腸がんで手術の前に行う治療がよく効くかを予測し、手術をしないで見守れる人を見分ける方法をつくる研究。", url: "https://www.amed.go.jp/koubo/15/01/1501C_00122.html" },
        { year: "2025 年度", title: "CAR-T細胞療法後の遷延性血球減少症のメカニズム解明と発症予測バイオマーカーの開発", org: "国立がん研究センター", who: "医療機関の研究者", kind: "med", summary: "CAR-T 細胞の治療のあとに血液の細胞が長く減る仕組みを調べ、起きやすい人を前もって見分ける目じるしをつくる研究。", url: "https://www.amed.go.jp/koubo/15/01/1501C_00122.html" }
      ]
    },
    nedo_wakasapo: {
      stat: { text: "2026 年度 第 9 回の公募（共同研究組成型）: 共同研究フェーズ 応募 19 件・採択 12 件、マッチングサポートフェーズ 応募 171 件・採択 38 件", url: "https://www.nedo.go.jp/koubo/SM3_100001_00119.html" },
      trend: "共同研究フェーズの 12 件は、材料・化学・エネルギーのものづくりの課題が多く、行う機関はすべて国立大学。",
      cases: [
        { year: "2026 年度", title: "太陽光水分解による省スペース型高効率水素製造モジュールの開発", org: "新潟大学", who: "大学の研究者（企業との共同研究）", kind: "env", summary: "太陽の光で水を分けて水素をつくる装置を、小さな場所で効率よく動く形にする研究。", url: "https://www.nedo.go.jp/content/800068189.pdf" },
        { year: "2026 年度", title: "ゴルフ動作解析に基づく個別化AI指導支援システムの開発", org: "東海国立大学機構 名古屋大学", who: "大学の研究者（企業との共同研究）", kind: "it", summary: "ゴルフのスイングの動きを分析し、一人ひとりに合った教え方を AI で手伝う仕組みをつくる研究。", url: "https://www.nedo.go.jp/content/800068189.pdf" },
        { year: "2026 年度", title: "毛髪プロテオミクスにおける低存在量タンパク質の濃縮・検出技術の開発と応用", org: "東北大学", who: "大学の研究者（企業との共同研究）", kind: "med", summary: "髪の毛にほんの少しだけふくまれるたんぱく質を集めて見つける技術をつくる研究。", url: "https://www.nedo.go.jp/content/800068189.pdf" }
      ]
    },
    ipa_mitou: {
      stat: { text: "2025 年度: 応募 227 件・採択 21 件（採択率 約 9.3%。率は件数から計算）", url: "https://www.ipa.go.jp/jinzai/mitou/it/2025/koubokekka.html" },
      cases: [
        { year: "2025 年度", title: "アニメやドラマの字幕を活用した外国語学習アプリケーション", who: "個人のクリエータ", kind: "it", summary: "アニメやドラマの字幕を使って外国語を学ぶアプリをつくる。", url: "https://www.ipa.go.jp/jinzai/mitou/it/2025/gaiyou-ig-1.html" },
        { year: "2025 年度", title: "スポーツ現場での怪我を予防するための筋骨格解析システムの開発", who: "個人のクリエータ", kind: "it", summary: "体の骨や筋肉の動きを分析し、スポーツでのけがを防ぐソフトをつくる。", url: "https://www.ipa.go.jp/jinzai/mitou/it/2025/gaiyou-ig-3.html" },
        { year: "2025 年度", title: "議論を構造化するエージェント型ファシリテーションシステムの開発", who: "個人のクリエータ", kind: "it", summary: "話し合いの中身を整理して進行を手伝う、AI エージェントの仕組みをつくる。", url: "https://www.ipa.go.jp/jinzai/mitou/it/2025/gaiyou-in-1.html" }
      ]
    },
    ipa_mitou_adv: {
      stat: { text: "2025 年度上期: 応募 183 件・採択 18 件（採択率 約 9.8%。率は件数から計算）", url: "https://www.ipa.go.jp/jinzai/mitou/advanced/2025first/koubokekka.html" },
      cases: [
        { year: "2025 年度", title: "認知症向け仮想ヘルパーの開発と自立支援プラットフォームの創出", who: "事業化を目指すクリエータ", kind: "it", summary: "認知症の人の暮らしを手伝う画面の中のヘルパーをつくり、自分で暮らせるよう支える仕組みにする。", url: "https://www.ipa.go.jp/jinzai/mitou/advanced/2025first/gaiyou-is-1.html" },
        { year: "2025 年度", title: "伝統工芸「組子」のデジタル技術活用による技能拡張と技術継承", who: "事業化を目指すクリエータ", kind: "it", summary: "木を組んで模様をつくる伝統工芸「組子」に、デジタルの技術を使って作り手の技を広げ、次の世代に伝える。", url: "https://www.ipa.go.jp/jinzai/mitou/advanced/2025first/gaiyou-ur-1.html" },
        { year: "2025 年度", title: "クラウド連携型 地図SDK統合プラットフォームの開発", who: "事業化を目指すクリエータ", kind: "it", summary: "クラウドとつながり、アプリに地図の機能を入れやすくする開発の道具をまとめてつくる。", url: "https://www.ipa.go.jp/jinzai/mitou/advanced/2025first/gaiyou-kj-1.html" }
      ]
    },

    // ── 民間の財団の助成 ──
    mitsubishi_natural: {
      stat: { text: "財団の事業報告書に 84 件（一般 55・若手 29）・4 億 9,200 万円とある（どの年度の数かは確かめていない）", url: "https://www.mitsubishi-zaidan.jp/about/data/2025-business.pdf", checked: "search" },
      trend: "一般助成の一覧には、医学・生命科学の課題と、物理・材料・工学の課題がほぼ交互に並ぶ。",
      cases: [
        { year: "2025 年度", title: "上皮細胞の集団移動による形態形成の機構", org: "兵庫県立大学", who: "大学の研究者（教授）", kind: "basic", summary: "上皮細胞が集団で動くことで、からだの形がどう作られるかを調べる研究。", url: "https://www.mitsubishi-zaidan.jp/support/list/2025-natural.pdf" },
        { year: "2025 年度", title: "ミリ波を用いる新たな量子機械の実現", org: "産業技術総合研究所", who: "研究所の研究員（主任研究員）", kind: "tech", summary: "ミリ波という電波を使って、新しい種類の量子機械を作る研究。", url: "https://www.mitsubishi-zaidan.jp/support/list/2025-natural.pdf" },
        { year: "2025 年度", title: "光操作技術を応用した次世代型ネフロン前駆細胞による高度腎障害を伴うCKDに対する新規治療法の開発", org: "京都大学 iPS 細胞研究所", who: "大学の研究者（特定講師）", kind: "med", summary: "光で操作する技術を使った腎臓のもとになる細胞で、重い慢性腎臓病の新しい治療法を作る研究。", url: "https://www.mitsubishi-zaidan.jp/support/list/2025-natural.pdf" }
      ]
    },
    mitsubishi_humanities: {
      stat: { text: "2024 年度: 応募 290 件・採択 33 件（8,500 万円）、2025 年度: 応募 323 件・採択 37 件（9,500 万円）、2026 年度: 応募 348 件・採択 44 件（9,500 万円）", url: "https://www.mitsubishi-zaidan.jp/support/data/2027humanities-app-gui.pdf", retrieved: D3 },
      trend: "考古学・歴史から、法学・行政、AI やデータを使う人文の研究まで、幅広い分野が採択されている。",
      cases: [
        { year: "2025 年度", title: "AI-OCRを活用した山寺立石寺・木札の考古学的調査とデータベースの構築", org: "山形大学", who: "大学の研究者（教授）", kind: "society", summary: "山寺（立石寺）の木札を、AI で文字を読み取る技術を使って調べ、データベースにまとめる研究。", url: "https://www.mitsubishi-zaidan.jp/support/list/2025-humanities.pdf" },
        { year: "2025 年度", title: "弥生時代の米収量と気候の影響に関する実験考古学的研究", org: "早稲田大学", who: "大学の研究者（招聘研究員）", kind: "society", summary: "弥生時代の米の収穫量と、それに気候がどう影響したかを、実験で再現して確かめる研究。", url: "https://www.mitsubishi-zaidan.jp/support/list/2025-humanities.pdf" },
        { year: "2025 年度", title: "女性地方公務員のキャリア形成と能力開発志向における組織社会化の影響についての調査研究", org: "名古屋大学", who: "大学の研究者（教授）", kind: "society", summary: "女性の地方公務員のキャリアや、力を伸ばそうとする気持ちに、職場へのなじみ方がどう影響するかを調べる研究。", url: "https://www.mitsubishi-zaidan.jp/support/list/2025-humanities.pdf" }
      ]
    },
    daiichisankyo_pi: {
      stat: { text: "2025 年度: 応募 72 名・採択 10 名（1 件 400 万円）", url: "https://www.ds-fdn.or.jp/pdf/news_2025pisetup.pdf" },
      trend: "2025 年度の 10 件は、生命科学研究分野 5・創薬基盤研究分野 3・新領域研究分野 2 に分かれている。",
      cases: [
        { year: "2025 年度", title: "ゲノム制御のデータ駆動モデル化と活用の基盤技術開発", org: "大阪大学 微生物病研究所", who: "研究室を新しく立ち上げた研究者（PI）", kind: "it", summary: "ゲノムのはたらきの調節をデータからモデルにし、使えるようにするための基礎の技術を作る研究。", url: "https://www.ds-fdn.or.jp/pdf/news_2025pisetup.pdf" },
        { year: "2025 年度", title: "GPCRome解析技術の開発と創薬応用", org: "東京大学 大学院理学系研究科", who: "研究室を新しく立ち上げた研究者（PI）", kind: "med", summary: "薬の標的として多く使われる GPCR というたんぱく質のなかまをまとめて調べる技術を作り、薬づくりに生かす研究。", url: "https://www.ds-fdn.or.jp/pdf/news_2025pisetup.pdf" },
        { year: "2025 年度", title: "海洋原生生物の共生系ゲノムから探る未開拓天然物とその特性", org: "東京大学 大気海洋研究所", who: "研究室を新しく立ち上げた研究者（PI）", kind: "basic", summary: "海の小さな生きものと、それと共生する生きもののゲノムから、まだ知られていない天然の物質を探して性質を調べる研究。", url: "https://www.ds-fdn.or.jp/pdf/news_2025pisetup.pdf" }
      ]
    },
    fujimori: {
      stat: { text: "2026 年度: 採択 26 件（各 100 万円）", url: "https://www.fujimori-f.or.jp/performance/josei.html" },
      trend: "一覧の初めのほうには、PFAS の回収、CO₂ やバイオマスの活用など、環境や資源をめぐる材料の研究が多い。",
      cases: [
        { year: "2026 年度", title: "PFAS吸着回収色素材料の開発と光学的評価法の創成", org: "広島大学", who: "大学の研究者（教授）", kind: "env", summary: "有害な PFAS を吸着して回収する色素の材料を作り、光で評価する方法を作る研究。", url: "https://www.fujimori-f.or.jp/performance/josei.html" },
        { year: "2026 年度", title: "未利用バイオマスを資源化する次世代バイオ除草剤の探索と実用化", org: "九州大学", who: "大学の研究者（准教授）", kind: "env", summary: "使われていないバイオマスから、生物由来の新しい除草剤を探して実際に使えるようにする研究。", url: "https://www.fujimori-f.or.jp/performance/josei.html" },
        { year: "2026 年度", title: "ナノ傾斜組成が拓く透明非相反磁気抵抗センサー基盤技術の確立", org: "東北大学", who: "若手研究者（助教）", kind: "tech", summary: "ナノの大きさで成分を少しずつ変えた材料を使い、透明な磁気センサーの基礎の技術を作る研究。", url: "https://www.fujimori-f.or.jp/performance/josei.html" }
      ]
    },
    sapporo_bio: {
      trend: "2025 年度（第 14 回）の 3 件は、どれも食品の香りや成分のはたらき、食の好みを扱う。",
      cases: [
        { year: "2025 年度", title: "光に着目した海底熟成ワインのフレーバー変化メカニズムの解明", org: "静岡県立大学", who: "大学の研究者", kind: "env", summary: "海の底で寝かせたワインの風味がどう変わるかを、光に注目して解き明かす研究。", url: "https://found.sapporobreweries.com/foundation/record/list/2025/" },
        { year: "2025 年度", title: "ポリフェノール化合物によるインドール産生抑制の機能解析およびその代謝性の評価", org: "京都大学", who: "大学の研究者", kind: "env", summary: "ポリフェノールがインドールという物質ができるのをおさえるはたらきと、からだの中での変化を調べる研究。", url: "https://found.sapporobreweries.com/foundation/record/list/2025/" },
        { year: "2025 年度", title: "発酵食品の匂いが嗜好と食行動に与える影響の日本とモンゴルの国際比較：脳活動と主観的体験の両面からの分析", org: "神戸大学", who: "大学の研究者", kind: "society", summary: "発酵食品のにおいが、好みや食べ方にどう影響するかを、日本とモンゴルで脳の活動と感じ方から比べる研究。", url: "https://found.sapporobreweries.com/foundation/record/list/2025/" }
      ]
    },
    toyota_research: {
      stat: { text: "2025 年度: 応募 187 件・採択 10 件（採択率 5.3%）。2024 年度: 応募 118 件・採択 8 件", url: "https://www.toyotafound.or.jp/grant/research/2025comment.html" },
      trend: "スポーツ、建築、ICT など、大学の外の実践とつなげる学際的な共同研究が選ばれている。",
      cases: [
        { year: "2024 年度", title: "知的障害者スポーツの環境改善に向けた支援体制の構築―スポーツ健康科学を学ぶ大学生の参画をめざして", org: "順天堂大学", who: "大学の研究者（准教授）が代表の共同研究", kind: "society", summary: "知的障害のある人がスポーツをしやすくなるよう、スポーツ健康科学を学ぶ大学生も加わる支援のしくみを作る研究。", url: "https://www.toyotafound.or.jp/grant/research/2024comment.html" },
        { year: "2024 年度", title: "耐震シナジー―伝統建築の叡智から学び、強靭な未来を築く", org: "東京大学", who: "若手研究者（助教）が代表の共同研究", kind: "tech", summary: "伝統的な建物の知恵から、地震に強いつくりを学ぶ研究。", url: "https://www.toyotafound.or.jp/grant/research/2024comment.html" },
        { year: "2024 年度", title: "支援者と被支援者の情報の壁をなくす―ICTによる学術知・暗黙知の融合と社会システムのデザイン", org: "大谷大学", who: "大学の研究者（講師）が代表の共同研究", kind: "society", summary: "支援する人とされる人の間の情報の壁をなくすため、ICT で研究の知識と経験の知恵を合わせ、社会のしくみを設計する研究。", url: "https://www.toyotafound.or.jp/grant/research/2024comment.html" }
      ]
    },
    inamori: {
      stat: { text: "2025 年度: 応募 405 名（自然科学 319・人文社会 86）・採択 50 名（自然科学 40・人文社会 10）", url: "https://inamori-f.or.jp/wp-content/uploads/2025/03/InamoriGrants2025.pdf" },
      trend: "採択者には助教・准教授が多く、自然科学系が 8 割を占める。",
      cases: [
        { year: "2025 年度", title: "廃熱を必要に応じて取り出せる多機能性流体の創生", org: "中央大学", who: "大学の研究者（准教授）", kind: "tech", summary: "捨てられる熱をためておき、必要なときに取り出せる液体を作る研究。", url: "https://inamori-f.or.jp/wp-content/uploads/2025/03/InamoriGrants2025.pdf" },
        { year: "2025 年度", title: "イチゴの概日時計に対する器官別代謝リズムの影響", org: "京都大学", who: "若手研究者（助教）", kind: "env", summary: "イチゴの体内時計に、葉や実など部分ごとの代謝のリズムがどう影響するかを調べる研究。", url: "https://inamori-f.or.jp/wp-content/uploads/2025/03/InamoriGrants2025.pdf" },
        { year: "2025 年度", title: "乗り換えかレストアか？自動車の資源循環を踏まえた天然資源消費量の評価", org: "立命館大学", who: "大学の研究者（准教授）", kind: "env", summary: "車を買い替えるか直して使い続けるかで、天然資源の使う量がどう変わるかを評価する研究。", url: "https://inamori-f.or.jp/wp-content/uploads/2025/03/InamoriGrants2025.pdf" }
      ]
    },
    sumitomo_kiso: {
      stat: { text: "2025 年度: 応募 885 件・採択 56 件（数学 4・物理学 17・化学 17・生物学 18）", url: "https://www.sumitomo.or.jp/pdf/kiso/kiso_saitaku2025.pdf" },
      trend: "応募は生物学が 489 件と多いが、採択は物理・化学・生物でほぼ同じ数になっている。",
      cases: [
        { year: "2025 年度", title: "高効率な非酸化的メタンカップリング触媒システムの構築によるメタン直接変換", org: "大阪大学", who: "若手研究者（助教）", kind: "env", summary: "メタンを酸化させずにつなげる触媒のしくみを作り、メタンを直接役に立つ物質に変える研究。", url: "https://www.sumitomo.or.jp/pdf/kiso/kiso_saitaku2025.pdf" }
      ]
    },
    asahi_glass: {
      stat: { text: "2026 年度の新規採択: 国内 118 件（研究奨励 68・サステイナブルな未来への研究助成 34・若手継続グラント 10・ステップアップ助成 6）、海外 35 件", url: "https://www.af-info.or.jp/research/news/20260407.html" },
      trend: "2025 年度の研究奨励（化学・生命分野 51 件）は、合成・触媒・光の機能の材料と生命科学の課題が中心。",
      cases: [
        { year: "2025 年度", title: "二酸化炭素を高付加価値製品に変換する金属ナノクラスター触媒技術の開拓", org: "東京大学", who: "大学の研究者（教授）", kind: "env", summary: "とても小さな金属のかたまりを触媒にして、二酸化炭素を価値の高い製品に変える研究。", url: "https://www.af-info.or.jp/research/assets/pdf/awardees/2025adoptionlist.pdf" },
        { year: "2025 年度", title: "種を超えた睡眠の普遍的原理の解明", org: "名古屋大学", who: "大学の研究者（講師）", kind: "basic", summary: "いろいろな生きものに共通する、眠りのしくみを明らかにする研究。", url: "https://www.af-info.or.jp/research/assets/pdf/awardees/2025adoptionlist.pdf" },
        { year: "2025 年度", title: "流体音響学と機械学習の融合による透析シャント狭窄早期発見のための狭窄度推定法の開発", org: "東洋大学", who: "若手研究者（助教）", kind: "med", summary: "血液の流れる音と機械学習を組み合わせ、透析シャントが狭くなるのを早く見つける方法を作る研究。", url: "https://www.af-info.or.jp/research/assets/pdf/awardees/2025adoptionlist.pdf" }
      ]
    },
    secom_challenge: {
      trend: "令和 7 年度の新規採択には、医療データを守りながら AI に使う「連合学習」の課題がまとまって並ぶ。",
      cases: [
        { year: "2025 年度", title: "多施設・非IID医療データの不均衡を考慮した公平性指向連合学習基盤の構築", org: "東北大学", who: "若手研究者（助教）", kind: "it", summary: "病院ごとにかたよりのある医療データを、集めずにそのまま使って公平に学習する AI のしくみを作る研究。", url: "https://www.secomzaidan.jp/kiroku_r07.html" },
        { year: "2025 年度", title: "個人情報を守る生成AI・連合学習による医療データの国際共有", org: "京都大学", who: "若手研究者（助教）", kind: "it", summary: "個人情報を守りながら、生成 AI と連合学習で医療データを国をこえて共有する研究。", url: "https://www.secomzaidan.jp/kiroku_r07.html" },
        { year: "2025 年度", title: "体内温度のマルチスケール解析に基づく生命機能の階層的理解", org: "関西学院大学", who: "大学の研究者（准教授）", kind: "basic", summary: "からだの中の温度を、細胞から個体までいろいろな大きさで調べ、生きもののはたらきを理解する研究。", url: "https://www.secomzaidan.jp/kiroku_r07.html" }
      ]
    },
    uehara: {
      stat: { text: "2025 年度: 研究助成金 80 件（1 件 500 万円）・研究奨励金 100 件（1 件 200 万円）", url: "https://www.ueharazaidan.or.jp/grant/grantor.html" },
      trend: "研究奨励金は助教や特任助教などの若手が中心で、薬・化学合成・栄養の課題が多い。",
      cases: [
        { year: "2025 年度", title: "社会的剥奪と子どもの認知機能：介入法の探索", org: "浜松医科大学", who: "大学の研究者（特任教授）", kind: "med", summary: "生活の中で必要なものや機会が足りないことが、子どもの認知機能にどう関わるかを調べ、支援の方法を探す研究。", url: "https://www.ueharazaidan.or.jp/include/img/past/2025_joseikin.pdf" },
        { year: "2025 年度", title: "食道免疫機構の解明と革新的粘膜ワクチンの開発", org: "千葉大学", who: "大学の研究者（特任准教授）", kind: "med", summary: "食道の免疫のしくみを明らかにし、粘膜に効く新しいワクチンを作る研究。", url: "https://www.ueharazaidan.or.jp/include/img/past/2025_joseikin.pdf" },
        { year: "2025 年度", title: "生命科学と社会科学の融合による高齢者の定義の再検討", org: "筑波大学", who: "大学の研究者（准教授）・研究奨励金", kind: "society", summary: "生命科学と社会科学を合わせて、「高齢者」をどう決めるかを見直す研究。", url: "https://www.ueharazaidan.or.jp/include/img/past/2025_shoreikin.pdf" }
      ]
    },
    takeda: {
      stat: { text: "2025 年度: 医学系研究助成 応募 737 件・採択 245 件（33%）、財団全体 応募 2,200 件・採択 595 件（27%）", url: "https://takeda-sci.or.jp/research/doc/2025_list.pdf" },
      trend: "医学系研究助成は、がん・精神神経・感染・基礎・臨床の領域ごとに、それぞれ 3 割台の率で採択されている。",
      cases: [
        { year: "2025 年度", title: "腫瘍浸潤T細胞の時空間解析に基づいたがん免疫療法の長期奏効機序の解明", org: "岡山大学", who: "若手研究者（助教）・医学系研究助成", kind: "med", summary: "がんの中に入りこむ T 細胞を場所と時間の両方で調べ、がん免疫療法が長く効くしくみを明らかにする研究。", url: "https://takeda-sci.or.jp/research/doc/2025_list.pdf" },
        { year: "2025 年度", title: "循環血液中uscfDNAにおける癌種特異的なG4構造ゲノム領域の検出", org: "九州大学病院 別府病院", who: "若手研究者（助教）・医学系研究助成", kind: "med", summary: "血液中の DNA の断片から、がんの種類ごとに特有の G4 構造という DNA の形をもつ領域を見つける研究。", url: "https://takeda-sci.or.jp/research/doc/2025_list.pdf" },
        { year: "2025 年度", title: "外的環境に依存した消化管活動の解析：“飲み込む”を考える", org: "筑波大学 下田臨海実験センター", who: "大学の研究者（准教授）・生命科学研究助成", kind: "basic", summary: "まわりの環境によって消化管の動きがどう変わるかを、「飲み込む」動きに注目して調べる研究。", url: "https://takeda-sci.or.jp/research/doc/2025_list.pdf" }
      ]
    },
    casio: {
      stat: { text: "第 44 回（2026 年度）: 応募 528 件（150 大学）・採択 48 件", url: "https://casiozaidan.org/naiyou/index.html" },
      cases: [
        { year: "2026 年度", title: "量子計量起源非線形スピン軌道トルクによる低消費電力スピントロニクスの開拓", org: "東北大学 学際科学フロンティア研究所", who: "若手研究者（助教）", kind: "tech", summary: "電子のスピンのはたらきを使い、使う電力の少ない新しい電子技術を切り開く研究。", url: "https://casiozaidan.org/naiyou/index.html" },
        { year: "2026 年度", title: "AI／XAIと物理則に基づく三次元流体応力場の再構成", org: "東京農工大学", who: "大学の研究者（教授）", kind: "it", summary: "AI と物理の法則を組み合わせ、流れの中で立体的にはたらく力のようすを再現する研究。", url: "https://casiozaidan.org/naiyou/index.html" }
      ]
    },
    taf: {
      stat: { text: "2025 年度: 採択 174 件・2 億 5,609 万 9 千円", url: "https://www.taf.or.jp/grant-a/adoption/30212664969a91ceac3a1b20260305150426.html" },
      trend: "人文学・社会科学の分野では、AI や SNS、デジタルの環境と人や社会の関わりを扱う課題が多い。",
      cases: [
        { year: "2025 年度", title: "日仏のひきこもりに対するITを活用したヴァーチャルな社会的な居場所の構築", org: "名古屋大学", who: "大学の研究者（准教授）", kind: "society", summary: "日本とフランスのひきこもりの人のために、IT を使ったオンラインの居場所を作る研究。", url: "https://www.taf.or.jp/grant-a/adoption/30212664969a91ceac3a1b20260305150426.html" },
        { year: "2025 年度", title: "偽情報の拡散を巡るSNSとAIプロファイリングの法的課題", org: "早稲田大学", who: "大学の研究者（教授）", kind: "society", summary: "SNS での偽情報の広がりと AI による人の分析について、法律上の問題を考える研究。", url: "https://www.taf.or.jp/grant-a/adoption/30212664969a91ceac3a1b20260305150426.html" },
        { year: "2025 年度", title: "情報通信におけるAI共生の実装可能な手順の提案:オンライン実験による検討", org: "創価大学", who: "大学の研究者（准教授）", kind: "it", summary: "情報通信で人と AI がうまく付き合うための実際に使える手順を、オンライン実験で確かめて提案する研究。", url: "https://www.taf.or.jp/grant-a/adoption/30212664969a91ceac3a1b20260305150426.html" }
      ]
    },
    kddi_foundation: {
      stat: { text: "2024 年度 調査研究助成: 12 件・3,564 万円（公式のページには、この助成は 2024 年度で終わったとある）", url: "https://www.kddi-foundation.or.jp/grant/research/result/2024.html" },
      trend: "ICT を医療・建物・水中の通信などに生かす工学系の課題が中心。",
      cases: [
        { year: "2024 年度", title: "誤診を減らすナッジ的診断支援システム", org: "筑波大学", who: "大学の研究者（講師）", kind: "med", summary: "医師の判断をそっと後押しして、誤診を減らす診断支援のしくみを作る研究。", url: "https://www.kddi-foundation.or.jp/grant/research/result/2024.html" },
        { year: "2024 年度", title: "ICTによるRC建物の構造モニタリング", org: "室蘭工業大学", who: "大学の研究者（准教授）", kind: "tech", summary: "ICT を使って、鉄筋コンクリートの建物の状態を見守る研究。", url: "https://www.kddi-foundation.or.jp/grant/research/result/2024.html" },
        { year: "2024 年度", title: "スマートフォン単体での食感拡張手法の開発", org: "電気通信大学", who: "若手研究者（助教）", kind: "it", summary: "スマートフォンだけで、食べたときの感じ（食感）を変えたり強めたりする方法を作る研究。", url: "https://www.kddi-foundation.or.jp/grant/research/result/2024.html" }
      ]
    },
    nomura_social: {
      stat: { text: "2026 年度: 研究助成 13 件（1,050 万円）ほか、「女性が輝く社会の実現」2 件・「金融・資本市場のフロンティア」2 件", url: "https://www.nomurafoundation.or.jp/social/social_grantor/list_social_2026.html" },
      trend: "経済学・法学・政治学の若手から中堅が中心で、家族と働き方、AI と金融などの課題が並ぶ。",
      cases: [
        { year: "2026 年度", title: "父親の家事・育児時間の増加が母親の就業に与える影響の分析", org: "神戸大学 経済経営研究所", who: "若手研究者（助教）", kind: "society", summary: "父親の家事や育児の時間が増えると、母親の働き方がどう変わるかを分析する研究。", url: "https://www.nomurafoundation.or.jp/social/social_grantor/list_social_2026.html" },
        { year: "2026 年度", title: "世代を超えた差別の伝達とその影響：水俣病に注目して", org: "大阪大学 社会経済研究所", who: "大学の研究者（講師）", kind: "society", summary: "水俣病を例に、差別が世代をこえて伝わることとその影響を調べる研究。", url: "https://www.nomurafoundation.or.jp/social/social_grantor/list_social_2026.html" },
        { year: "2026 年度", title: "機械学習における説明可能性：ＳＨＡＰの代替的手法の開発・検討と金融・経済データへの適用", org: "早稲田大学", who: "大学の研究者（准教授）", kind: "it", summary: "機械学習の結果の理由を説明する SHAP にかわる方法を作り、金融や経済のデータで試す研究。", url: "https://www.nomurafoundation.or.jp/social/social_grantor/list_social_2026.html" }
      ]
    },
    jssf: {
      stat: { text: "2025 年度 研究調査助成金: 6 件・598 万円（2025 年 10 月 8 日に決定）", url: "https://jssf.or.jp/assets/pdf/meibo2025.pdf" },
      trend: "2025 年度の 6 件はどれもグループの研究で、経済学・経営学の実証研究が中心。",
      cases: [
        { year: "2025 年度", title: "電気へのアクセスが住民の経済活動に与えるインパクト評価：タンザニア・ソーラーランタン事業の事例", org: "東京大学", who: "大学の研究者（教授）", kind: "society", summary: "タンザニアのソーラーランタン事業を例に、電気が使えるようになると住民の経済活動がどう変わるかを評価する研究。", url: "https://jssf.or.jp/assets/pdf/meibo2025.pdf" },
        { year: "2025 年度", title: "単身中高年者の生活困窮予防に向けた金融リテラシープログラムの開発：2040年問題を見据えて", org: "東京都健康長寿医療センター研究所", who: "研究所の研究員", kind: "society", summary: "ひとり暮らしの中高年が生活に困らないよう、お金の知識を学ぶプログラムを作る研究。", url: "https://jssf.or.jp/assets/pdf/meibo2025.pdf" },
        { year: "2025 年度", title: "スタートアップの資金調達とIPO後の成長戦略：ベンチャーキャピタルのタイプ・投資タイミングの効果に関する検証", org: "一橋大学", who: "大学の研究者（教授）", kind: "society", summary: "スタートアップのお金の集め方と上場後の成長について、出資者の種類や出資の時期の効果を確かめる研究。", url: "https://jssf.or.jp/assets/pdf/meibo2025.pdf" }
      ]
    },

    // ── 事業者向けの補助金・助成（前の名前の制度の事例は、概要の頭に「前の〇〇の事例。」と書く） ──
    shinjigyo_monodukuri: {
      stat: { text: "新事業進出補助金 第 4 回: 応募 1,499 者・採択 508 者（採択率 約 33.9%）", url: "https://mirasapo-plus.go.jp/infomation/33372/" },
      cases: [
        { year: "令和元年度補正・令和 2 年度補正", title: "精米ラインで日本の農業革新！美味しい米づくりを田から工場へ！", org: "株式会社龍の瞳", who: "米の卸・販売の中小企業（岐阜県）", kind: "factory", summary: "前のものづくり補助金の事例。割れた米を分け取る 2 列目の精米ラインを入れて、ブランド米の品質を上げた。", url: "https://portal.monodukuri-hojo.jp/pdf/goodpractice2024_a4_20250205.pdf" },
        { year: "令和元年度補正・令和 2 年度補正", title: "自動スポット溶接ユニットの導入により生産性向上・コスト低減で受注拡大", org: "豊田プレス工業株式会社", who: "自動車部品のプレス・溶接の中小企業（愛知県）", kind: "factory", summary: "前のものづくり補助金の事例。協働ロボットで溶接の工程をまとめ、人手を減らして増産の求めに応えた。", url: "https://portal.monodukuri-hojo.jp/pdf/goodpractice2024_a4_20250205.pdf" },
        { year: "令和元年度補正・令和 2 年度補正", title: "最新の食品自動製造機械の導入による省人化と焼菓子の生産性向上", org: "株式会社山から", who: "菓子の製造・販売の中小企業（山形県）", kind: "factory", summary: "前のものづくり補助金の事例。職人の手作りだったシュークリームづくりの一部を、包餡機などで自動にした。", url: "https://portal.monodukuri-hojo.jp/pdf/goodpractice2024_a4_20250205.pdf" }
      ]
    },
    shoryokuka_ippan: {
      stat: { text: "第 7 回: 申請 2,456 者・採択 1,178 者（第 6 回は 1,841 者・1,176 者）", url: "https://shoryokuka.smrj.go.jp/ippan/grant_adoption/" },
      cases: []
    },
    shoryokuka_catalog: {
      trend: "事例集の始めのほうは、飲食・小売のスチームコンベクションオーブンや宿泊の清掃ロボットなど、カタログの機器を入れて決まった作業の時間を減らす例が並ぶ。",
      cases: [
        { year: "2024 年 8 月の申請", title: "スチームコンベクションオーブン", org: "株式会社７ＣＩＲＣＬＥ", who: "カフェ（飲食業・千葉県）", kind: "factory", summary: "スチームコンベクションオーブンを入れ、1 回に作れるハンバーグが 2〜3 個から 20 個になり、ガスの火の前で待つ必要もなくなった。", url: "https://www.pref.yamanashi.jp/documents/119555/shoryokuka_catalog_case_studies.pdf" },
        { year: "2024 年 7 月の申請", title: "スチームコンベクションオーブン", org: "株式会社鶴ヶ城会館", who: "土産物の小売と食事所（福島県）", kind: "factory", summary: "名物の「わっぱ飯」の調理にオーブンを入れ、1 人 60 分かかっていた作業が 15 分になった。", url: "https://www.pref.yamanashi.jp/documents/119555/shoryokuka_catalog_case_studies.pdf" }
      ]
    },
    jizokuka: {
      stat: { text: "第 18 回（一般型・通常枠）: 申請 17,318 件・採択 8,330 件（採択率 約 48%）", url: "https://www.chusho.meti.go.jp/koukai/hojyokin/saitaku/2026/260317002.html", checked: "search" },
      cases: [
        { year: "令和 2 年度 第 2 回（コロナ特別対応型）", title: "美濃焼の伝統を次代へつなぐヤマカ斎木製陶所の革新と挑戦", org: "有限会社ヤマカ斎木製陶所", who: "美濃焼の製陶所（岐阜県・従業員 2 名）", kind: "sales", summary: "通販用のカタログとショップカードを作り、首都圏の展示会にも出て、個人向けの販路を開いた。売上高営業利益率がコロナの前より約 4 ポイント上がった。", url: "https://seisansei.smrj.go.jp/case/20260915.html" },
        { year: "2019〜2021 年（5 回使った）", title: "職人が補助金を活用し、初めて販路開拓に取り組み売上増加を実現！", who: "畳店（山梨県）", kind: "sales", summary: "水や汚れをはじく畳・抗ウイルスの畳の販路開拓、介護施設向けのチラシ、ホームページの自動見積もりに持続化補助金を使った。", url: "https://seisansei.smrj.go.jp/case/20241217.html" },
        { year: "令和 2〜5 年度（4 年続けて採択）", title: "小規模事業者の売上を伸ばす燕商工会議所の販路開拓支援と補助金活用", org: "燕商工会議所", who: "商工会議所（共同・協業型）", kind: "sales", summary: "前の共同・協業販路開拓支援補助金の事例。地元の小さな会社が出る展示会を開き、4 年で新しい取引先の数が 1.5 倍になった。", url: "https://seisansei.smrj.go.jp/case/20251216.html" }
      ]
    },
    digital_ai: {
      cases: [
        { year: "IT 導入補助金 2022 通常枠（A 類型）", title: "株式会社マルサン ITツール活用事例", org: "株式会社マルサン", who: "木質部材の製造販売の中小企業（福島県）", kind: "it", summary: "前の IT 導入補助金の事例。建築基準法の改正に向けて CAD ソフトを入れ、構造計算を社内でできるよう人を育てている。", url: "https://it-shien.smrj.go.jp/applicant/example/marusan" },
        { year: "IT 導入補助金 2022 通常枠（B 類型）", title: "社会福祉法人三恵会 ITツール活用事例", org: "社会福祉法人三恵会", who: "特別養護老人ホーム（埼玉県）", kind: "it", summary: "前の IT 導入補助金の事例。介護記録のソフトをタブレットで使えるものに替え、1 人あたり 10〜20 分ほど仕事の時間が減った。", url: "https://it-shien.smrj.go.jp/applicant/example/sankeikai" },
        { year: "IT 導入補助金 2022（セキュリティ対策推進枠・デジタル化基盤導入枠）", title: "株式会社後藤 ITツール活用事例", org: "株式会社後藤", who: "卸売業の中小企業（宮城県）", kind: "it", summary: "前の IT 導入補助金の事例。会計ソフトを入れ、経営の数字をすぐに見られるようにした。", url: "https://it-shien.smrj.go.jp/applicant/example/goto", checked: "search" }
      ]
    },
    gotech: {
      cases: [
        { year: "令和 7 年度（2025 年）", title: "低誘電率プラスチック成形表面への３Ｄ形状パターンめっき技術（メタサーフェス３Ｄめっき）の開発", org: "久保井塗装株式会社", who: "めっき・塗装の中小企業（埼玉県）と大学", kind: "tech", summary: "車の電装部品に向けて、プラスチックの表面に電磁波を制御する立体のめっきを付ける技術を開発し、5G・6G 向けの試作をする。", url: "https://www.kanto.meti.go.jp/seisaku/sapoin/data/20250626go-tech_saitaku.pdf", checked: "search" }
      ]
    },
    shoukei_ma: {
      stat: { text: "前の事業承継・引継ぎ補助金 7 次公募 経営革新（経営者交代型）: 交付決定 118 件", url: "https://jsh.go.jp/r5h/assets/pdf/07/adoption-keieishakoutai_business.pdf" },
      cases: [
        { year: "7 次公募（2023 年）", title: "先端マシニングセンタの導入により生産工程の革新を行い…", org: "株式会社久保田工作所", who: "金属加工の中小企業（広島県）", kind: "succession", summary: "前の事業承継・引継ぎ補助金の事例。経営者が交代したのを機に先端の加工機を入れ、産業ロボットの部品という新しい分野に出る。", url: "https://jsh.go.jp/r5h/assets/pdf/07/adoption-keieishakoutai_business.pdf" },
        { year: "7 次公募（2023 年）", title: "訪日外国人旅行者等が本格的に回復していることから、建築後約100年の旧釜場を試飲室へとリノベーションし…", org: "清地酒造株式会社", who: "酒蔵（福岡県）", kind: "succession", summary: "前の事業承継・引継ぎ補助金の事例。古い釜場を試飲室に直して日本酒と地元の食を出し、旅行者を帰国後の輸出の客につなげる。", url: "https://jsh.go.jp/r5h/assets/pdf/07/adoption-keieishakoutai_business.pdf" },
        { year: "7 次公募（2023 年）", title: "お酒とエンタメの両方を同時に提供するエンターテイメント酒屋事業を開始します。", org: "株式会社ええやん", who: "酒屋（大阪府）", kind: "succession", summary: "前の事業承継・引継ぎ補助金の事例。後を継いだ代で、クラフトビールを中心にしたエンタメ型の酒屋を開く。", url: "https://jsh.go.jp/r5h/assets/pdf/07/adoption-keieishakoutai_business.pdf" }
      ]
    },
    daikibo: {
      stat: { text: "4 次公募: 応募 210 件・採択 102 件（採択率 48.6%）。5 次公募: 応募 198 件・採択 77 件（38.9%）", url: "https://www.kyushu.meti.go.jp/support2/2605/260519_1_1.pdf", checked: "search" },
      trend: "4 次の一覧は、新しい工場の建設や物流・食品加工の拠点の新設など、大きな設備投資で省力化と増産をねらう計画が多い。",
      cases: [
        { year: "4 次公募（2025 年）", title: "化粧品世界ブランドになるためのマザー工場建設事業", org: "株式会社OSAJI", who: "化粧品の中堅・中小企業（群馬県）", kind: "factory", summary: "化粧品を作る中心の工場（マザー工場）を建てる。", url: "https://seichotoushi-hojo.jp/assets/pdf/list_4ji.pdf" },
        { year: "4 次公募（2025 年）", title: "価格向上・省力化・コンパクトストア出店を実現する地域密着型プロセスセンター・AutoStore設立", org: "株式会社ワイズマート", who: "スーパーマーケット（千葉県）", kind: "factory", summary: "商品を加工する拠点と自動倉庫（AutoStore）を作り、人手を減らして小さな店を出しやすくする。", url: "https://seichotoushi-hojo.jp/assets/pdf/list_4ji.pdf" },
        { year: "4 次公募（2025 年）", title: "高機能フィルター工場の新設による新技術開発と生産性革新の実現", org: "日本濾過器株式会社", who: "フィルター製造の中堅・中小企業（神奈川県・長野県）", kind: "factory", summary: "高機能フィルターの新しい工場を建て、新しい技術の開発と生産性の向上をめざす。", url: "https://seichotoushi-hojo.jp/assets/pdf/list_4ji.pdf" }
      ]
    },
    nedo_dtsu: {
      stat: { text: "2025 年 8 月の発表: 提案 82 件・採択 18 件（DTSU 事業は 69 件中 14 件、GX 事業は 13 件中 4 件）、交付予定額 約 112.4 億円", url: "https://www.nedo.go.jp/news/press/AA5_101873.html" },
      trend: "採択先は、点検の AI ロボットや超電導、レアメタルの回収、医療機器、量産化の実証など、ハードウェアのディープテックが多い。",
      cases: [
        { year: "2025 年（STS フェーズ）", title: "社会インフラの維持管理課題を解決する点検AIロボットの開発", org: "ugo株式会社", who: "ロボットのスタートアップ", kind: "tech", summary: "インフラの点検を担う AI ロボットを開発する。", url: "https://www.nedo.go.jp/content/800029443.pdf" },
        { year: "2025 年（STS フェーズ）", title: "固体中に含まれるLi成分の高純度分離回収技術の開発", org: "LiSTie株式会社", who: "素材・資源回収のスタートアップ", kind: "env", summary: "固体の中のリチウムを、高い純度で分けて回収する技術を開発する。", url: "https://www.nedo.go.jp/content/800029443.pdf" },
        { year: "2025 年（DMP フェーズ）", title: "ブタ用経口ワクチン・飼料添加物の量産化実証", org: "KAICO株式会社", who: "バイオのスタートアップ", kind: "med", summary: "ブタに飲ませるワクチンや飼料添加物を、量産できるか確かめる。", url: "https://www.nedo.go.jp/content/800029443.pdf" }
      ]
    },
    nedo_nep: {
      stat: { text: "2025 年度 躍進コース: 応募 166 件・採択 31 件", url: "https://www.nedo.go.jp/koubo/CA3_100484.html" },
      cases: [
        { year: "2025 年度（躍進コース 500）", title: "月経血成分から婦人科系疾患を検出するシステムの研究開発", org: "株式会社asai", who: "医療系のスタートアップ", kind: "med", summary: "月経血の成分から婦人科の病気を見つける仕組みを研究開発する。", url: "https://www.nedo.go.jp/content/800032209.pdf" },
        { year: "2025 年度（躍進コース 500）", title: "超高速光アーカイブストレージの研究開発", org: "株式会社HoloStorage", who: "記録技術のスタートアップ", kind: "tech", summary: "光を使って大量のデータを速く保存できる装置を研究開発する。", url: "https://www.nedo.go.jp/content/800032209.pdf" },
        { year: "2025 年度（躍進コース 500）", title: "水産物流通 DX を実現する AI スマート計量システムの開発・実証", org: "株式会社ZIFISH", who: "水産 × AI のスタートアップ", kind: "it", summary: "魚の流通の現場で使う AI の計量システムを作り、試す。", url: "https://www.nedo.go.jp/content/800032209.pdf" }
      ]
    },
    ict_startup_league: {
      stat: { text: "令和 8 年度: 応募 574 件・選定 63 件（令和 7 年度は応募 310 件・選定 62 件）", url: "https://www.soumu.go.jp/menu_news/s-news/01tsushin03_02000461.html" },
      trend: "令和 8 年度の採択候補者の一覧では、AI を使う研究テーマがとても多く、宇宙・通信・医療がそれに続く。",
      cases: [
        { year: "令和 8 年度", title: "次世代D2D通信を実現する、大型高精度アンテナリフレクター", org: "株式会社Space Quarters", who: "宇宙インフラのスタートアップ", kind: "tech", summary: "衛星とスマートフォンが直接つながる通信のための、大きく精度の高いアンテナを開発する。", url: "https://www.soumu.go.jp/main_content/001076045.pdf" },
        { year: "令和 8 年度", title: "流水発電ハイドロヴィーナスの通信パッケージ化と状態監視", org: "株式会社ハイドロヴィーナス", who: "小水力発電のスタートアップ", kind: "env", summary: "流れる水で発電する装置に通信の機能をまとめて付け、離れた所から状態を見られるようにする。", url: "https://www.soumu.go.jp/main_content/001076045.pdf" },
        { year: "令和 8 年度", title: "AIを活用した小型衛星開発自動化基盤の構築と技術実証", org: "Kick Space Technologies株式会社", who: "宇宙のスタートアップ", kind: "it", summary: "AI で小型衛星の開発を自動にする仕組みを作り、試す。", url: "https://www.soumu.go.jp/main_content/001076045.pdf" }
      ]
    },
    tokyo_shinseihin: {
      cases: [
        { year: "年の記載なし（製品は 2024 年に発売）", title: "CYBO Scan", org: "株式会社CYBO", who: "バイオ・医療機器のスタートアップ", kind: "med", summary: "細胞を立体の画像で撮る新しい製品「CYBO Scan」を開発した。公社のほかの支援も使っている。", url: "https://www.tokyo-kosha.or.jp/kosha/hayawakari.html" }
      ]
    },
    tokyo_sogyo: {
      trend: "第 1 回の一覧には、AI・ディープテックから教育・子育て・飲食まで、幅広い創業が並ぶ。",
      cases: [
        { year: "令和 7 年度 第 1 回", title: "クリーン生産工程間をシームレスに繋ぐ非接触搬送システムの提供", org: "株式会社Imagnetor", who: "創業 5 年未満の製造技術のスタートアップ", kind: "product", summary: "クリーンな生産の工程の間で、物にふれずに運ぶ仕組みを提供する。", url: "https://startup-station.jp/wp-content/uploads/R7-1_sogyo_saitaku.pdf" },
        { year: "令和 7 年度 第 1 回", title: "再生医療等を支える完全ヒト型成長因子製造基盤構築事業", org: "株式会社Nihon Science Innovation and Solutions", who: "創業 5 年未満のバイオのスタートアップ", kind: "med", summary: "再生医療などに使う、人と同じ型の成長因子を作る基盤を作る。", url: "https://startup-station.jp/wp-content/uploads/R7-1_sogyo_saitaku.pdf" },
        { year: "令和 7 年度 第 1 回", title: "自動運転・インフラ管理等に向けた高精度点群処理技術の事業化", org: "ImVisionLabs株式会社", who: "創業 5 年未満の画像処理のスタートアップ", kind: "it", summary: "自動運転やインフラの管理に使う、3 次元の点群データを高い精度で処理する技術を事業にする。", url: "https://startup-station.jp/wp-content/uploads/R7-1_sogyo_saitaku.pdf" }
      ]
    },

    // ── ブロックチェーンの助成 ──
    ef_esp: {
      stat: { text: "2026 年 Q2: 70 件・5,502,930.20 USD（2025 年 Q4 は 7,385,528.84 USD）", url: "https://blog.ethereum.org/2026/08/18/allocation-q2-26" },
      trend: "2025 年 Q4 は暗号・ゼロ知識証明が最も多く（16 件）、コミュニティ・教育（11 件）が続く。",
      cases: [
        { year: "2025 年 Q4", title: "Ream", org: "Ream Labs", who: "オープンソースの開発チーム", kind: "infra", summary: "Lean Consensus の仕様を実装したコンセンサスクライアントの開発を続ける。", url: "https://blog.ethereum.org/2026/01/27/allocation-q4-25" },
        { year: "2025 年 Q4", title: "Clear Signing Library", org: "WalletConnect", who: "ウォレットの基盤の開発チーム", kind: "infra", summary: "中身が分からないまま署名する「ブラインド署名」をなくすためのライブラリと、試しのウォレットを作る。", url: "https://blog.ethereum.org/2026/01/27/allocation-q4-25" },
        { year: "2026 年 Q2", title: "Lighthouse - May to October 2026", org: "Lighthouse", who: "オープンソースのクライアントの開発チーム", kind: "infra", summary: "コンセンサスクライアント Lighthouse に、メインネット向けの新しい機能（ePBS など）を入れる開発を続ける。", url: "https://blog.ethereum.org/2026/08/18/allocation-q2-26" }
      ]
    },
    ef_phd: {
      stat: { text: "2026 年（第 1 回）: 7〜8 人を予定、1 人 1 年 24,000 USD。選ばれた人の公表は見つからない（学生個人なので、公表されても名前は載せない）", url: "https://blog.ethereum.org/2026/02/05/phd-fellowship", checked: "search" },
      cases: []
    },
    solana_grants: {
      trend: "公式に一覧が見つかったのは 2020 年の初回だけで、ブリッジ・DEX・バリデーターの道具など、チェーンの土台になるものが並ぶ。",
      cases: [
        { year: "2020 年（Wave One）", title: "Wormhole", who: "クロスチェーンのブリッジの開発チーム", kind: "infra", summary: "Ethereum と Solana を両方向につなぐブリッジ Wormhole を作るための助成。", url: "https://solana.com/news/solana-foundation-grants---wave-one", checked: "search" },
        { year: "2020 年（Wave One）", title: "Orca", org: "Orca", who: "DEX の開発チーム", kind: "dapp", summary: "Solana の上で動く AMM（自動で値を決める交換所）とその画面を作るための助成。", url: "https://solana.com/news/solana-foundation-grants---wave-one", checked: "search" },
        { year: "2020 年（Wave One）", title: "Validator Monitoring Tool", org: "Validators.app", who: "モニタリングの道具の開発チーム", kind: "infra", summary: "Solana のバリデーターの働きを見て比べるダッシュボードを作るための助成。", url: "https://solana.com/news/solana-foundation-grants---wave-one", checked: "search" }
      ]
    },
    optimism_s9: {
      stat: { text: "Season 9: 申請 38 件、条件付きの承認 2,850,000 OP（予算 3,690,000 OP）", url: "https://gov.optimism.io/t/season-9-final-report/10685" },
      trend: "Season 9 で承認されたのは、レンディングやリスク管理など、もう動いている DeFi のプロトコルが多い。",
      cases: [
        { year: "Season 9（Cycle 52/53）", title: "Re7", org: "Re7", who: "DeFi のリスク管理・運用のチーム", kind: "dapp", summary: "Superchain の DeFi を伸ばす助成として、1,000,000 OP が条件付きで承認された。", url: "https://gov.optimism.io/t/season-9-final-report/10685" },
        { year: "Season 9（Cycle 52/53）", title: "Alchemix", org: "Alchemix", who: "DeFi のプロトコル", kind: "dapp", summary: "500,000 OP が条件付きで承認された。", url: "https://gov.optimism.io/t/season-9-final-report/10685" },
        { year: "Season 9（Cycle 49・2026 年 3 月）", title: "Arcadia Finance", org: "Arcadia Finance", who: "DeFi のプロトコル", kind: "dapp", summary: "350,000 OP が条件付きで承認された。", url: "https://gov.optimism.io/t/cycle-49-grants-council-report/10630" }
      ]
    },
    arbitrum_grants: {
      stat: { text: "Stylus Sprint（2025 年 2 月の発表）: 応募 147 件・採択 17 件", url: "https://blog.arbitrum.io/stylus-sprint-recipients/" },
      trend: "Stylus Sprint の採択先は、Rust・WebAssembly で書く契約のための開発の道具・オラクル・セキュリティのテストなど、開発者向けのものが多い。",
      cases: [
        { year: "2025 年（Stylus Sprint）", title: "Remix IDE for Stylus", org: "Remix", who: "オープンソースの開発の道具のチーム", kind: "infra", summary: "Remix で Stylus の契約をコンパイル・デプロイ・操作できるようにする。", url: "https://blog.arbitrum.io/stylus-sprint-recipients/" },
        { year: "2025 年（Stylus Sprint）", title: "RedStone Oracles", org: "RedStone", who: "オラクルの開発チーム", kind: "infra", summary: "Rust 版のオラクルを作り、費用を下げて安全性を上げる。", url: "https://blog.arbitrum.io/stylus-sprint-recipients/" },
        { year: "2025 年（Stylus Sprint）", title: "Medusa", org: "Trail of Bits", who: "セキュリティの会社", kind: "infra", summary: "テストの道具 Medusa を広げ、EVM と Stylus がまじった契約もファズテストできるようにする。", url: "https://blog.arbitrum.io/stylus-sprint-recipients/" }
      ]
    }
  };
  // 確かめた日を入れる（書いていない所だけ）
  for (const id of Object.keys(CASES)) {
    const e = CASES[id];
    if (e.stat && e.stat.url && !e.stat.retrieved) e.stat.retrieved = CASE_DAY;
    for (const c of e.cases) if (!c.retrieved) c.retrieved = CASE_DAY;
  }
  window.CRYPTO_LAB_GRANTS.cases = CASES;
})(window);
