// app「チャージルート」のデータ（Issue #17）。手で足す（外から自動で取り込まない。通信しない）。
// 中身は Issue #17 の本文（利用者が「参考」として書いたもの）を写したもので、各社の公式のページとは照らし合わせていない。
//   画面にも「出典未確認」と出す。足すときは、公式のページで確かめた値は sources に URL と取得日を書く。
//   #18（2026-11-16）: キャンペーンの公式のページを開いて確かめ、sources に入れた。元の資料と違う所は cautions に「公式のページ（日付 確認）: …」と書いた（値そのものは元の資料のまま）。
//   #35（2026-11-28）: 11〜12 月のキャンペーンを調べ、公式のページで還元率・上限・期間を確かめたものを足した（paypay_gift などの地点と、
//     上野原市から楽天ペイ 5 のつく日までのルート）。足したルートの値は公式のページのもので、ページに書かれていない所は cautions に「書かれていない」と書いた。
//     今の 9 本も公式のページを開き直し、確かめた日を sources の retrieved に入れた。
//   #62（2026-12-05）: エアウォレットの 12 月の QR 決済 15%（12/1〜1/5）と、Wesmo!オンラインカードからモバイル ICOCA へのチャージ 10%（12/1〜3/31）を足した。
//     値は公式のページ（2026-12-05 に開いた）のもの。11 月のエアウォレット（airwallet_15）は終わったものとして残した。
//   #64（2026-12-05）: teppay の 20% が 12/25 から 12/13 までに前倒しで終わる（公式のページの「早期終了のお知らせ」）。period.to を 12/13 にし、earlyEnd に元の日を残した。
//   2026-12-09: 欠陥の 6 つの観点（還元が付かない・つながらない・費用がかかる・上限や条件・規約で止められる・ソースが確認できない）で点検し直した。JCB の J-POINT が JAL Pay・FamiPay・nanaco・WAON・
//     au PAY（auかんたん決済）・ANA Pay へのチャージを対象外にしている（JCB 公式）ので、JCB のクレカを入口にする 4 本の JCB の段を 0 にした。
//     JAL Pay ルートは au PAY → ワンバンクの 1% が成り立たず 2.6% → 0.6%。三井住友ゴールド NL は通常の 0.5% を外した。みずほ楽天は V ポイント Pay → Suica の 0.5% を外した。
//     公式で確かめられないものは cautions に「6. ソースが確認できない」と書き、rateValue に入れていない。cautions の頭の番号は欠陥の種類（1〜6）。
//   #184（2026-12-19）: 公式のページを開き直した（終わったものと、2026-12-09 に点検した 6 本の JCB・JAL・au の FAQ は除く）。茅ヶ崎市・サンリブシティ小倉の商品券は完売、
//     12 月のエアウォレットはエントリーが終わり、はばタンPay＋ は申込が終わったので、closed を書いた（期間の中でも、これから始める人には「受付終了」と出し、隠す）。
//     2027 年 1 月に始まる秋田市（PayPay 最大 30%）と石岡市（PayPay 最大 10%）を足した（31 本）。ほかの値は 12-19 に開いたページと同じだった。
//   #200（2026-12-25）: 終わっていないルートの公式のページを開き直した（JAL・au の FAQ、楽天カード・みずほ・Revolut のページは除く）。足立区の商品券が完売したので closed を書いた。
//     秋田市は au PAY も同じ率・期間と分かったので払い方に足した。枚方市の au PAY（1 月）・ニュウマン高輪の teppay・大子町の PayPay 商品券を足した（34 本）。
//     d払い・楽天ペイのキャンペーンの一覧と、au PAY の自治体の一覧は開けず、1 月の自治体の分にほかの物があるかは確かめられていない。
//   #200 の返事（2026-12-25）: セブンのスマホプリペイドで Visa eギフトを買うルートの、次の回（12/23〜1/5）を足した（35 本）。前の回は終わった物として残す。
//
// 形:
//   nodes: { <id>: { name, short（地図の箱に出す短い名前。無ければ name）, kind } }   kind: card（クレカ）| bank（銀行口座）| cash（現金）| wallet（チャージして払うもの）| prepaid（プリペイド）| store（店で買う）| apply（申込）
//   routes: [{
//     id, title,
//     rate:    数（%）。元の資料に書かれた合計の還元率。書かれていなければ null（画面は段の還元率の足し算を「目安」として出す）
//     rateText: 画面に出す還元率の文（「最大 3.0%」「5.0% 以上」など）。無くてよい
//     cap:     { amount: 円, per: "期間" | "月", text } 還元の対象になる支払いの上限。無ければ null
//     minPerTx・maxPerTx: 1 回の支払いの下限・上限（円。最後にお店で払うときの値）。無ければ null（地図の最後の「お店」に「最低なし」と出る）
//     period:  { from: "YYYY-MM-DD", to: "YYYY-MM-DD" }（両端を含む）。無ければ null（いつでも）
//     earlyEnd: { was: "YYYY-MM-DD", text } 早期終了で前倒しされたとき（#64）。period.to は前倒しした終わりの日、was は元の終わりの日。無ければ書かない
//               画面の期限に「早期終了」と元の日が出る
//     closed:  { at: "YYYY-MM-DD" | "YYYY-MM-DDTHH:MM", text } 期間の中でも、申込・販売（完売）・エントリーが終わったとき（#184）。at は終わった時刻か、
//              終わっているのを公式のページで確かめた日。at を過ぎると「受付終了」と出て、期限切れと同じく隠す（済ませた人は期間の終わりまで使える）。無ければ書かない
//     monthly: { fromDay, toDay } 毎月この日から（翌月の）この日まで。無ければ null
//     deadlines: [{ label, at: "YYYY-MM-DD" | "YYYY-MM-DDTHH:MM" }]   申込・利用・抽選などの期限
//     area:    { pref: "都道府県", city: "市区町村"（無くてよい） }  その地域の店だけで使えるもの。全国で使えるなら書かない（#35 の返事。画面の「地域」で絞る）
//     entry:   事前のエントリー（申込）が要るなら true
//     ends:    [{ via: [<id>, …], minPerTx, how }]   最後の段からお店までの終わり方。2 つ以上あるときだけ書く（無ければ「そのままお店で払う、下限は minPerTx」）。
//              minPerTx は 円・0（下限なしと書いてある）・null（書かれていない）
//     steps:   [{ nodes: [<id>, …]（どれか 1 つを通る）, rate: "表示の文", rateValue: 数（%。足し算の目安に使う。無くてよい）, how: "やり方",
//                via: "applepay"（無くてよい。前の段からこの段へ入る線の決まり。地図の線に 🍎 などの印が出る。種類は src/charge.js の VIAS） }]
//     cautions: [注意点の文]
//     sources: [{ url, title, retrieved: "YYYY-MM-DD" }]   キャンペーンの公式のページ（https）。開いて値を確かめたものだけ。無ければ []（出典未確認）
//       画面ではルートのカードの「公式のソース（キャンペーンのページ）」に出す。会社のトップのページは書かない（#18 の返事）。
//   ※ このファイルの URL は url: の値だけにする（tests で確かめる）。リンクとして持つだけで、通信しない。
//   }]
(function (window) {
  window.CRYPTO_LAB_CHARGE = {
    asof: "2026-12-25",
    origin: "Issue #17 の本文と返事（利用者が参考として書いた情報）と、#35・#62・#184・#200 で公式のページを確かめて足したキャンペーン。2026-12-09 に仕様書の 6 つの欠陥の観点で点検し直し、2026-12-25 に公式のページを開き直した",
    nodes: {
      cash_atm: { name: "現金（ATM）", kind: "cash" },
      card_jcb: { name: "JCB のクレカ", kind: "card" },
      card_mizuho_rakuten: { name: "みずほ楽天カード", kind: "card" },
      vpointpay: { name: "V ポイント Pay", kind: "wallet" },
      card_smbc_gold_nl: { name: "三井住友カード ゴールド（NL）Mastercard", short: "三井住友ゴールドNL", kind: "card" },
      habatan_apply: { name: "はばタンPay＋ の申込", short: "はばタン 申込", kind: "apply" },
      habatan: { name: "はばタンPay＋", kind: "wallet" },
      teppay: { name: "teppay", kind: "wallet" },
      famipay: { name: "ファミペイ", kind: "wallet" },
      famima_posa: { name: "ファミマでバニラVisa・選べるペイ（スマホプリペイド）を買う", short: "ファミマで POSA を買う", kind: "store" },
      wesmo: { name: "Wesmo!", kind: "prepaid" },
      jalpay: { name: "JAL Pay", kind: "wallet" },
      aupay: { name: "au PAY", kind: "wallet" },
      nanaco: { name: "nanaco", kind: "wallet" },
      seven_prepaid: { name: "スマホプリペイド（セブン）", short: "スマホプリペイド", kind: "prepaid" },   // #200: 名前から「ハピタス経由」を外した（Visa eギフトは対象外と読めるため）
      seven_vgift: { name: "セブンで Visa eギフトを買う", short: "セブンで Visa eギフト", kind: "store" },
      onebank: { name: "ワンバンク", kind: "wallet" },
      anapay: { name: "ANA Pay", kind: "wallet" },
      suica: { name: "Suica", kind: "prepaid" },
      revolut: { name: "Revolut", kind: "wallet" },
      waon: { name: "WAON", kind: "prepaid" },
      aeonpay: { name: "イオンペイ", kind: "wallet" },
      bank: { name: "銀行口座", kind: "bank" },
      airwallet: { name: "エアウォレット（COIN+）", kind: "wallet" },
      mufg_coinplus: { name: "三菱UFJ銀行アプリの COIN+ 決済", short: "三菱UFJ アプリ COIN+", kind: "wallet" },
      // #35（2026-11-28）
      card_paypay: { name: "PayPay カード（PayPay クレジット）", short: "PayPay クレジット", kind: "card" },
      card_rakuten: { name: "楽天カード（楽天ペイの支払い元）", short: "楽天カード", kind: "card" },
      paypay: { name: "PayPay", kind: "wallet" },
      dpay: { name: "d払い", kind: "wallet" },
      rakutenpay: { name: "楽天ペイ", kind: "wallet" },
      paypay_gift: { name: "PayPay 商品券（自治体・商店街のプレミアム付き）", short: "PayPay 商品券", kind: "prepaid" },
      // #62（2026-12-05）
      icoca: { name: "モバイル ICOCA", kind: "prepaid" }
    },
    routes: [
      {
        id: "teppay_20", title: "teppay（Suica）のコード決済 20% 還元",
        rate: 20, rateText: "20%",
        cap: { amount: 25000, per: "期間", text: "2.5 万円の利用で最大 5,000pt" },
        minPerTx: 500, maxPerTx: null,
        period: { from: "2026-11-04", to: "2026-12-13" }, monthly: null,
        earlyEnd: { was: "2026-12-25", text: "ご好評につき前倒し（公式のページ 2026-12-05 確認）" },
        deadlines: [], entry: true,
        steps: [
          { nodes: ["cash_atm"], rate: "", how: "ATM から現金でチャージ（元の資料: 21,000 円のチャージで、還元を入れて 25,000 円相当）" },
          { nodes: ["teppay"], rate: "20%", rateValue: 20, how: "teppay のコード決済（1 回税込 500 円以上）" }
        ],
        cautions: [
          "事前エントリーが必須: 決済の前に teppay のキャンペーンのページからエントリーする",
          "最低利用金額: 1 回税込 500 円以上の決済が対象",
          "早期終了: 12/25 までの予定が 12/13（日）までに前倒しされた。12/13 23:59 までに条件を満たした利用分が対象",
          "上限: 2.5 万円の利用で最大 5,000pt（期間は 11/4〜12/13。元は 12/25 まで）",
          "対象外: Suica へのチャージ・定期券の購入・teppay JCB プリカでのネット決済",
          "公式のページ（2026-11-16 確認）: 予算の上限に達すると、期間中でも予告なく早期に終わることがある",
          "公式のページ（2026-11-28 確認）: 値は前と同じ。終わった・予算に達したという知らせは無い。ページの上限は「1 人 5,000pt」で、「2.5 万円の利用」はそれを 20% で割った値",
          "公式のページ（2026-12-05 確認）: 「早期終了のお知らせ」が出ていた。想定を上回る利用のため、終了日を 12/13（日）に前倒し。予算に達すると、それより前に予告なく終わることもある",
          "公式のページ（2026-12-19 確認）: 12/13 で終わった。値は前と同じ"
        ],
        sources: [{ url: "https://www.teppay.jp/campaign-pointrewards-cp/", title: "みんなでteppay！20％還元キャンペーン（teppay）", retrieved: "2026-12-19" }]
      },
      {
        area: { pref: "兵庫県" },
        id: "habatan_25", title: "はばタンPay＋ 25% 還元（申込が要る）",
        rate: 25, rateText: "25%",
        cap: { amount: 20000, per: "期間", text: "上限 20,000 円" },
        minPerTx: null, maxPerTx: null,
        period: { from: null, to: "2027-02-28" }, monthly: null,
        deadlines: [{ label: "申込", at: "2026-12-08T20:00" }, { label: "利用", at: "2027-02-28T23:59" }],
        closed: { at: "2026-12-08T20:00", text: "申込は 12/8 20:00 まで" },
        entry: true,
        steps: [
          { nodes: ["habatan_apply"], rate: "", how: "申込（12/8 20:00 まで）" },
          { nodes: ["habatan"], rate: "25%", rateValue: 25, how: "はばタンPay＋ で支払う（2/28 23:59 まで）" }
        ],
        cautions: [
          "2026-12-09 点検: 申込の期限（12/8 20:00）が過ぎた。今から申し込む人には成り立たない（申し込み済みの人は 2/28 まで使える）",
          "申込の期限 12/8 20:00、利用の期限 2/28 23:59",
          "チャージの元（何で払うか）は元の資料に書かれていない",
          "公式のページ（2026-11-16 確認）: 第 6 弾。1 口 6,250 円分を 5,000 円で販売（プレミアム率 25%）、1 人 4 口まで。申込は 11/12〜12/8、利用は 12/23〜2/28",
          "公式のページ（2026-11-28 確認）: 値は前と同じ。申込は 11/12 9:00 から。抽選か先着かは書かれていない",
          "公式のページ（2026-12-19 確認）: 申込に「終了しました」が付いた。チャージ（入金）は 12/23〜1/31、利用は 12/23〜2/28。値は前と同じ",
          "公式のページ（2026-12-25 確認）: 申込は終わったまま。追加の申込の知らせは無い。申し込んだ人のチャージは 1/31 まで"
        ],
        sources: [{ url: "https://web.pref.hyogo.lg.jp/sr07/habatanpay6.html", title: "はばタンPay＋ 第6弾（兵庫県）", retrieved: "2026-12-25" }]
      },
      {
        id: "airwallet_15", title: "エアウォレット（COIN+）の QR 決済 15% 還元",
        rate: 15, rateText: "15%",
        cap: { amount: 3334, per: "期間", text: "上限 500 円（利用 3,334 円まで）" },
        minPerTx: null, maxPerTx: null,
        period: { from: null, to: "2026-11-30" }, monthly: null,
        deadlines: [], entry: true,
        steps: [
          { nodes: ["bank"], rate: "", how: "銀行口座からチャージ（手数料無料）" },
          { nodes: ["airwallet", "mufg_coinplus"], rate: "15%", rateValue: 15, how: "対象店舗で QR 決済（COIN+）。三菱UFJ銀行アプリの COIN+ 決済も対象" }
        ],
        cautions: [
          "リクルート ID での事前エントリーとアカウントの連携が必須",
          "特典の付与は 2027 年 1 月中旬ごろ（COIN+ の残高で還元）",
          "対象外の商品あり: ギフトカード・プリペイドカード・切手・はがき・公共料金・一部の店舗など",
          "エアウォレットの「Visa カード支払い」はこのキャンペーンの対象外",
          "公式のページ（2026-11-16 確認）: 期間は 11/3〜11/30。ページには「エントリー終了しました」と出ていた（今から申し込めない）",
          "公式のページ（2026-11-28 確認）: 値は前と同じで、「エントリー終了しました」のまま。決済の上限・1 回の下限は書かれていない"
        ],
        sources: [{ url: "https://point.recruit.co.jp/recruitid/doc/campaign/aw/airwallet202611_value/", title: "エアウォレットのQR決済で15%還元！（リクルート）", retrieved: "2026-11-28" }]
      },
      {
        id: "seven_prepaid_5", title: "セブンのプリペイドのキャンペーン（5.0% 以上）",
        rate: 5.0, rateText: "5.0% 以上",
        cap: { amount: 15000, per: "期間", text: "上限 1.5 万円" },
        minPerTx: 200, maxPerTx: null,   // 下限は最後の段（Wesmo!）の 1 回 200 円以上
        period: { from: null, to: "2026-11-15" }, monthly: null,
        deadlines: [{ label: "抽選（5 回で 5,000 円以上）", at: "2026-11-30" }],
        entry: false,
        steps: [
          // #19 の返事（2026-11-18）: マネックスカードは JCB のクレカの例なので、箱を「JCB のクレカ」にまとめた
          { nodes: ["card_jcb", "famipay"], rate: "0%（JCB の JAL Pay・au PAY へのチャージは J-POINT の対象外。元は 1%）", rateValue: 0, how: "JCB のクレカ（元の資料の例はマネックスカード）か FamiPay から" },
          { nodes: ["jalpay", "aupay"], rate: "JAL Pay は 0.1%（nanaco へは 1,000 円＝1 マイル）", rateValue: 0.1, how: "JAL Pay か au PAY を通す" },
          { nodes: ["nanaco"], rate: "", how: "nanaco へ" },
          { nodes: ["seven_prepaid"], rate: "1%（ハピタス）＋ 0.5%（セブンアプリ）", rateValue: 1.5, how: "スマホプリペイド（ハピタス 1%）＋ レジでセブンアプリを出す（0.5%）" },
          { nodes: ["seven_vgift"], rate: "2% ＋ クジ", rateValue: 2, how: "セブンで Visa eギフトを買う" },
          { nodes: ["wesmo"], rate: "0.5%", rateValue: 0.5, how: "Wesmo! で使う（1 回 200 円以上）" }
        ],
        cautions: [
          "2026-12-09 点検: キャンペーンは 11/15 に終わった（成り立たない）。段の値も、JCB の 1% は J-POINT の対象外（JAL Payチャージ・au PAY へのチャージ・nanacoチャージ。JCB 公式）、JAL Pay から nanaco は 0.1%（JAL 公式 FAQ）、au PAY プリペイドから nanaco はポイント加算の対象外（au 公式）",
          "6. ソースが確認できない: マネックスカード（JCB ブランドだが J-POINT の対象かは発行会社ごと）の扱い、ハピタスの 1%、セブンアプリの 0.5%、Wesmo! の 0.5% は、今回の点検では公式で確かめていない",
          "セブンのキャンペーン 2 種は、どちらもレシートの登録が要る",
          "特典の受け取りは 12/9 と 1 月下旬の 2 回",
          "5 回で 5,000 円以上の利用で抽選できる（11/30 まで）",
          "公式のページ（2026-11-16 確認）: ①バニラVisa・Visa eギフト: 11/2〜11/15 に買い、特設サイトに累計 15,000 円以上を登録すると Visa eギフト 500 円分（登録は 11/16 まで、メールは 12/9）。②POSA カード・スマホプリペイド: 10/19〜11/15 に買い、レシートを上げて 1,000 円ごとに 1 口の抽選（応募は 11/16 まで）",
          "元の資料の「5 回で 5,000 円以上・11/30 まで」に当たる公式のページは見つからなかった",
          "公式のページ（2026-11-28 確認）: 2 つとも「終了しました」「登録は締め切りました」と出ている（登録の締めは 11/16）。11 月後半〜12 月の同じ種類のキャンペーンは見つからなかった",
          "2026-12-25 確認: この回は終わったまま。次の回（12/23〜1/5）が始まっているので、別のルート「セブンのスマホプリペイドで Visa eギフト」に分けた。抽選の当選のメールは 2027 年 1 月上旬以降の予定",
          "ハピタスのスマホプリペイドは、Visa eギフトの購入が却下の条件に入っている（2026-12-25 に検索の要約で確認。ページは開けなかった）。ハピタスの 1% は、Visa eギフトでは付かないと見ておく"
        ],
        sources: [
          { url: "https://vdpro.jp/sej.vvgift_camp2611.bnr/", title: "セブン‐イレブン｜バニラVisa・Visa eギフト キャンペーン", retrieved: "2026-12-25" },
          { url: "https://vdpro.jp/sej.giftcards9.bnr/", title: "セブン‐イレブン｜POSAカード/スマホプリペイド/Appleアカウントチャージキャンペーン", retrieved: "2026-12-25" },
          { url: "https://www.jcb.co.jp/point/pop/excluding.html", title: "J-POINT付与・J-POINTボーナス・JCB一般カード年会費無料条件の集計の対象とならない利用について（JCB）", retrieved: "2026-12-09" },
          { url: "https://faq-jp.jal.co.jp/ja/s/article/jdsp26011501211774230407jmb", title: "JAL Pay｜他社へチャージしたが、200円＝1マイル（0.5%）積算率となっていない（JAL）", retrieved: "2026-12-09" },
          { url: "https://www.au.com/payment/prepaid", title: "au PAY プリペイドカード（au）", retrieved: "2026-12-09" }
        ]
      },
      {
        // #200 の返事（2026-12-25）: 上のルートの次の回。率は 15,000 円ちょうど買ったときの値（500 ÷ 15,000 ＝ 約 3.3%、セブンマイル 200 円で 1 ＝ 0.5%）
        id: "seven_vgift_jan", title: "セブンのスマホプリペイドで Visa eギフト（12/23〜1/5）",
        rate: 3.8, rateText: "約 3.8%（15,000 円ちょうど買ったとき）",
        cap: { amount: 15000, per: "期間", text: "1 人 1 回 500 円分（15,000 円を超えて買っても同じ）" },
        minPerTx: null, maxPerTx: 20000,
        period: { from: "2026-12-23", to: "2027-01-05" }, monthly: null,
        deadlines: [{ label: "登録", at: "2027-01-06" }],
        entry: true,
        steps: [
          { nodes: ["nanaco"], rate: "0%（プリペイドカードの支払いは nanaco ポイントの対象外）", rateValue: 0, how: "nanaco にチャージしておく（残高は 5 万円まで）" },
          { nodes: ["seven_prepaid"], rate: "0.5%（セブンマイル。200 円で 1 マイル）", rateValue: 0.5, how: "スマホプリペイドのサイトで Visa eギフトの金額（500〜20,000 円）を選んでバーコードを出し、レジでセブンアプリを見せてから払う" },
          { nodes: ["seven_vgift"], rate: "約 3.3%（15,000 円で 500 円分）", rateValue: 3.3, how: "累計 15,000 円以上を買い、1/6 までに特設サイトで登録する。Visa eギフトはネットの Visa 加盟店で使う" }
        ],
        cautions: [
          "登録しないと 500 円分はもらえない。2027-01-06 23:59 までに、SMS を受け取れるスマホとメールアドレスで登録する。分けて買ったときはカード番号ごとに登録し、累計で数える",
          "15,000 円に届かないと 500 円分は付かない（セブンマイルの 0.5% だけ）。15,000 円より多く買うと、率は下がる",
          "500 円分（Visa eギフト）は 2027-01-29 にメールで届く予定で、期限は 2027-06-30",
          "Visa eギフトは、買ってから 5 か月後の月末まで。残高を足せず、返品もできない。残高 9 円以下は使えない。1 回 20,000 円まで",
          "支払い: セブンのクレカ払いは、プリペイドカードには使えない。nanaco は、使えないものの一覧にプリペイドカードが無い（スマホプリペイドで nanaco か現金を使えることは、ブログの記録で確認。公式のページには明記が無い）",
          "ポイントサイト: ハピタスのスマホプリペイドは、Visa eギフトの購入が却下の条件に入っている（検索の要約で確認。ページは開けなかった）ので、率に入れていない。ちょびリッチは Visa eギフトも 1.6% とするブログ（2026-12-22 更新）があるが、公式では確かめていない",
          "Visa eギフトを Wesmo! のチャージに使えたというブログの記録（2026-10）がある。Wesmo! の公式のページは開けなかったので、道筋にも率にも入れていない",
          "同じ期間（12/23〜1/5）に、POSA カード・スマホプリペイドの抽選もある（1,000 円ごとに 1 口。PayPay ポイントか d ポイント。レシートの登録は 1/6 まで）。10 口まとめて引くと 2 等が必ず 1 本当たる。額はまとめのサイトで 1 等 10,000・2 等 100 ポイント。抽選なので率には入れていない。2 つを両方受けられるかは、公式のページに書かれていない"
        ],
        sources: [
          { url: "https://vdpro.jp/sej.vvgift_camp2612.bnr/", title: "セブン‐イレブン｜バニラVisa・Visa eギフト キャンペーン（12/23〜1/5）", retrieved: "2026-12-25" },
          { url: "https://vdpro.jp/sej.giftcards10.bnr/", title: "セブン‐イレブン｜POSAカード/スマホプリペイド/Appleアカウントチャージキャンペーン（12/23〜1/5）", retrieved: "2026-12-25" },
          { url: "https://seven.smapre.jp/sej/products/vanillavisa3", title: "スマホプリペイド｜Visa eギフト", retrieved: "2026-12-25" },
          { url: "https://www.sej.co.jp/products/app/7mp_service.html", title: "セブンマイルプログラム（セブン‐イレブン）", retrieved: "2026-12-25" },
          { url: "https://www.sej.co.jp/services/cash/nanaco.html", title: "nanaco（セブン‐イレブン）", retrieved: "2026-12-25" }
        ]
      },
      {
        id: "famipay_3", title: "ファミペイ → POSA カード → Wesmo!（元は最大 3.0%）",
        rate: 2.5, rateText: "2.5%（元は最大 3.0%。JCB のチャージは対象外）",
        cap: { amount: 40000, per: "月", text: "月 4 万円（JCB のクレカのチャージ枠）" },
        minPerTx: 200, maxPerTx: null,   // 下限は最後の段（Wesmo!）の 1 回税込 200 円以上
        period: null, monthly: { fromDay: 25, toDay: 3 },
        deadlines: [], entry: false,
        steps: [
          { nodes: ["card_jcb"], rate: "0%（FamiPay へのチャージは J-POINT の対象外。元は 0.5〜1%）", rateValue: 0, how: "JCB のクレカからチャージ" },
          { nodes: ["famipay"], rate: "", how: "ファミペイにチャージ（直接 2 万円 ＋ Apple Pay 経由 2 万円 ＝ 月 4 万円まで）" },
          { nodes: ["famima_posa"], rate: "2.0%（通常 0.5% ＋ 特典 1.5%）", rateValue: 2, how: "毎月 25 日〜翌月 3 日、ファミマのレジでファミペイ払いで買う" },
          { nodes: ["wesmo"], rate: "0.5%", rateValue: 0.5, how: "Wesmo! にチャージして使う（1 回税込 200 円以上）" }
        ],
        cautions: [
          "2026-12-09 点検: 合計は 2.5%（POSA 2.0% ＋ Wesmo! 0.5%）。元の最大 3.0% から、JCB の 0.5〜1% を外した",
          "1. 還元が付かない（JCB）: JCB の J-POINT は「FamiPayチャージ」を付与の対象外にしている（JCB 公式、2026 年 1 月現在。J-POINT 対象外の JCB ブランドのカードは発行会社ごと）",
          "4. 上限・条件: 1.5% は店頭のファミペイ払い（バーコード決済）だけ。ファミペイカード（リアル）・バーチャルカードを設定した Apple Pay・Google Pay の支払いは対象外。通常 0.5% の上限は無い（ファミリーマート公式、2026-12-09 確認）",
          "6. ソースが確認できない: Wesmo! の 0.5%（1 回 200 円以上）と、POSA カードを Wesmo! に入れられるかは、今回の点検では公式を開いていない（元の資料・#18 の値）",
          "曜日はいつでもよい: 決済系の POSA カードは「金曜 10%」の対象外なので、25 日〜翌月 3 日の間なら同じ還元率",
          "1.5% の特典の上限: 期間中 3,000pt まで（利用 20 万円まで）",
          "店頭のレジでファミペイのバーコード決済が必須。特典ポイントは進呈月を含む 6 か月後の末日まで有効",
          "Wesmo! は 1 回税込 200 円以上の決済で 0.5%（200 円未満は 0pt）",
          "公式のページ（2026-11-16 確認）: 1.5% の特典の上限は書かれていなかった（上の「3,000pt まで」は元の資料の値）。ファミペイのカード（リアル・バーチャル）や Apple Pay・Google Pay での支払いは対象外",
          "公式のページ（2026-11-28 確認）: 「開催中」。全体の終わりの年月・1.5% の上限・エントリーの要否は書かれていない（12 月以降も続くかは分からない）",
          "公式のページ（2026-12-19 確認）: 「毎月25日～翌月3日」のまま。12/25〜1/3 の回の日付は書かれていないが、終わったとも書かれていない。「予告なく変更・中止することがある」とある",
          "公式のページ（2026-12-25 確認）: 値は前と同じ。終わりの日は書かれていない"
        ],
        sources: [
          { url: "https://www.family.co.jp/campaign/spot/posa-gmgs-cp.html", title: "毎月25日～翌月3日 POSAカードをファミペイ払いで1.5％還元（ファミリーマート）", retrieved: "2026-12-25" },
          { url: "https://www.jcb.co.jp/point/pop/excluding.html", title: "J-POINT付与・J-POINTボーナス・JCB一般カード年会費無料条件の集計の対象とならない利用について（JCB）", retrieved: "2026-12-25" }
        ]
      },
      {
        id: "jalpay_route", title: "JAL Pay ルート（月 5 万円）",
        // 2026-12-09 点検: 元は 2.6%（#17 の返事。JCB 1.0 ＋ JAL Pay 0.1 ＋ ワンバンク 1 ＋ ANA Pay 0.5）。公式で確かめられたのは JAL Pay 0.1% と ANA Pay の支払い 0.5%（マイル）だけ
        rate: 0.6, rateText: "0.6%（JAL Pay 0.1% ＋ ANA Pay 0.5% マイル。元は 2.6%）",
        cap: { amount: 50000, per: "月", text: "月 5 万円" },
        minPerTx: 200, maxPerTx: null,   // ANA Pay でお店で払うときの下限（#17 の返事）
        period: null, monthly: null,
        deadlines: [], entry: false,
        ends: [
          { via: [], minPerTx: 200, how: "ANA Pay でお店で払う（1 回 200 円以上）" },
          { via: ["suica"], minPerTx: 0, how: "ANA Pay から Suica にチャージして、お店で払う（下限なし）" }
        ],
        steps: [
          { nodes: ["card_jcb"], rate: "0%（JAL Pay へのチャージは J-POINT の対象外。元は 1.0%）", rateValue: 0, how: "JCB のクレカから" },
          { nodes: ["jalpay"], rate: "0.1%（au PAY へのチャージは 1,000 円＝1 マイル）", rateValue: 0.1, how: "JAL Pay にチャージ" },
          { nodes: ["aupay"], rate: "0%（ワンバンクへのチャージは Ponta の対象外）", rateValue: 0, how: "au PAY へ" },
          // #17 の返事では「Apple Pay 経由なら 1%」。au の公式は Apple Pay 経由も対象外、ワンバンクの 1% は終わったキャンペーン（2026-12-09 点検）
          { nodes: ["onebank"], via: "applepay", rate: "0%（元は「1%（Apple Pay 経由）」。ソースが確認できない）", rateValue: 0, how: "au PAY からワンバンクにチャージ（元の資料では Apple Pay 経由）" },
          { nodes: ["anapay"], rate: "0.5%（200 円＝1 マイル。円ではなくマイル）", rateValue: 0.5, how: "ANA Pay へ" }
        ],
        cautions: [
          "2026-12-09 点検: 元の合計 2.6% は成り立たない。公式で確かめられたのは JAL Pay 0.1% と ANA Pay の支払い 0.5%（マイル）の 0.6% だけ",
          "1. 還元が付かない（JCB）: JCB の J-POINT は「JAL Payチャージ」を付与・年会費無料条件の集計の対象外にしている（JCB 公式、2026 年 1 月現在。J-POINT 対象外の JCB ブランドのカードは発行会社ごとに違う）",
          "1. 還元が付かない（au PAY）: au PAY プリペイドカードの「他社決済サービスへのチャージ分（Apple Pay、Google Pay経由のチャージ含む）」はポイント加算の対象外。B／43（ワンバンクの旧名）は 2023-03-13、ANA Pay は 2024-02-13 ご利用分から（au 公式）",
          "6. ソースが確認できない（ワンバンク）: 元の「Apple Pay 経由 1%」は公式に無い（#17 の利用者の値）。ワンバンクの 1% は 2026-06-30〜07-31 の対象者限定キャンペーン（終了）。今続くのは、ペアカード限定・入金用口座（振込）からの入金分だけの 0.5%（月 1,000 円分まで。クレカ・銀行口座・コンビニなどからの入金は対象外）で、au PAY からの入金は当たらない（ワンバンク公式）",
          "1. 単位: JAL Pay から ANA Pay・au PAY・WAON・nanaco・ワンバンクなどへの支払いは 1,000 円＝1 マイル（0.1%）。2025-12-22 確定分から（JAL 公式 FAQ）。ANA Pay の支払いは 200 円＝1 マイル（ANA X 公式 FAQ）。どちらも円ではなくマイルで、0.6% は円とマイルを 1:1 と見た目安",
          "4. 上限・条件（ANA Pay）: チャージは本人確認済みで 1 回・1 日 10 万円、1 か月 30 万円（全手段の合計）。クレカ・デビットのチャージは Visa・JCB・Mastercard・Diners で 3D セキュアが要る（ANA 公式）",
          "2. つながらない（ANA Pay）: 2026-11-05 23:00 頃から新規入会を止め、2026-12-01 から平日 9:00〜17:00 だけ一部再開（登録済みの人は使える。ANA 公式）",
          "6. ソースが確認できない: ワンバンク（Visa プリペイド）から ANA Pay へのチャージが通るか、ANA Pay から Suica へのチャージ（終わり方の 2 つ目）が認められているかは、公式で確かめられなかった",
          "公式のページ（2026-12-19 確認）: ワンバンクのペアカードの 0.5%（月 1,000 円分まで・エントリー不要）は続いている（終わりの日は書かれていない）。ANA Pay のお知らせのページは「混み合っているか調整中」と出て読めず、12 月以降の変更は確かめられなかった",
          "公式のページ（2026-12-25 確認）: ワンバンクのペアカードの 0.5% は続いている。JCB の対象外の一覧も同じ（JAL Payチャージ・ANA Payチャージなどが載ったまま）。ANA Pay のお知らせのページはまた読めなかった"
        ],
        sources: [
          { url: "https://www.jcb.co.jp/point/pop/excluding.html", title: "J-POINT付与・J-POINTボーナス・JCB一般カード年会費無料条件の集計の対象とならない利用について（JCB）", retrieved: "2026-12-25" },
          { url: "https://faq-jp.jal.co.jp/ja/s/article/jdsp26011501211774230407jmb", title: "JAL Pay｜他社へチャージしたが、200円＝1マイル（0.5%）積算率となっていない（JAL）", retrieved: "2026-12-09" },
          { url: "https://www.au.com/payment/prepaid", title: "au PAY プリペイドカード（au）", retrieved: "2026-12-09" },
          { url: "https://onebank.jp/news/entry/20260630_campaign", title: "【対象者限定】はじめての入金用口座へ入金&決済で1%還元（ワンバンク）", retrieved: "2026-12-09" },
          { url: "https://onebank.jp/news/entry/deposit-point-rebate", title: "【ペアカード】入金用口座で入金&決済すると、毎月0.5%還元（ワンバンク）", retrieved: "2026-12-25" },
          { url: "https://faq.ana-x.co.jp/faq/anapay/web/knowledge719.html", title: "チャージや支払いでマイルを貯めることはできますか（ANA Pay）", retrieved: "2026-12-09" },
          { url: "https://www.ana.co.jp/ja/jp/amc/ana-pay/usage/charge/", title: "ANA Payの使い方（チャージ方法）（ANA）", retrieved: "2026-12-09" },
          { url: "https://www.ana.co.jp/ja/jp/amc/ana-pay/notice/", title: "ANA Payからのお知らせ（ANA）", retrieved: "2026-12-09" }
        ]
      },
      {
        // #17 の返事（2026-11-16）
        id: "aeonpay_route", title: "イオンペイ ルート（月 2 万円）",
        rate: null, rateText: "",
        cap: { amount: 20000, per: "月", text: "月 2 万円" },
        minPerTx: 200, maxPerTx: null,   // イオンペイでお店で払うときの下限（#17 の返事）
        period: null, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["card_jcb"], rate: "0%（JAL Pay へのチャージは J-POINT の対象外。元は 1.0%）", rateValue: 0, how: "JCB のクレカから" },
          { nodes: ["jalpay"], rate: "0.1%（WAON へのチャージは 1,000 円＝1 マイル）", rateValue: 0.1, how: "JAL Pay にチャージ" },
          { nodes: ["waon"], rate: "", how: "WAON へ" },
          { nodes: ["aeonpay"], rate: "1.5%", rateValue: 1.5, how: "イオンペイで払う（1 回 200 円以上）" }
        ],
        cautions: [
          "2026-12-09 点検: 合計の目安は 1.6%（JAL Pay 0.1% マイル ＋ AEON Pay 1.5%）。元の目安 2.6% から、JCB の 1.0% を外した",
          "1. 還元が付かない（JCB）: JCB の J-POINT は「JAL Payチャージ」「WAONチャージ」を付与の対象外にしている（JCB 公式、2026 年 1 月現在）",
          "1. 単位: JAL Pay から WAON への支払いは 1,000 円＝1 マイル（0.1%）。2025-12-22 確定分から（JAL 公式 FAQ）。円とマイルを 1:1 と見た目安",
          "4. 上限・条件: AEON Pay の 1.5% は 1 件 200 円以上、毎月末時点の合計 2 万円まで。WAONタッチ・AEON Pay 残高へのチャージ・WAON POINT での支払いは対象外。ポイント 10 倍の企画と重なる分は対象外（イオン公式、2026-12-09 確認）",
          "6. ソースが確認できない: JAL Pay から WAON にチャージした残高を AEON Pay（コード決済）の支払いに使えるかは、公式で確かめられなかった",
          "合計の還元率は元の資料に書かれていない（段の値を足した目安）",
          "公式のページ（2026-11-16 確認）: 1.5% は 2026-10-20 からの AEON Pay 決済の特典。1 件 200 円以上、毎月末時点の合計 2 万円まで。WAONタッチ・AEON Pay 残高へのチャージは対象外",
          "公式のページ（2026-11-28 確認）: 値は前と同じ。終わりの日は書かれていない（「予告なく終了する可能性」とある）",
          "公式のページ（2026-12-19 確認）: 値は前と同じ（1 件 200 円以上・月 2 万円まで）。終わりの日は書かれていない。毎月 10 日の AEON Pay デーと 10 倍以上の企画の分は対象外で、2 万円にも数えない。特典は翌々月末ごろ",
          "公式のページ（2026-12-25 確認）: 値は前と同じ"
        ],
        sources: [
          { url: "https://www.aeon.com/aeonapp/campaign/202611_ap1-5/", title: "AEON Pay決済のご利用でWAON POINT1.5％還元！（イオン）", retrieved: "2026-12-25" },
          { url: "https://www.jcb.co.jp/point/pop/excluding.html", title: "J-POINT付与・J-POINTボーナス・JCB一般カード年会費無料条件の集計の対象とならない利用について（JCB）", retrieved: "2026-12-25" },
          { url: "https://faq-jp.jal.co.jp/ja/s/article/jdsp26011501211774230407jmb", title: "JAL Pay｜他社へチャージしたが、200円＝1マイル（0.5%）積算率となっていない（JAL）", retrieved: "2026-12-09" }
        ]
      },
      {
        id: "smbc_gold_100man", title: "三井住友カード ゴールド（NL）の年 100 万円修行",
        rate: null, rateText: "",
        // #17 の返事（2026-11-16）: 上限 100 万円・月 8.4 万円。並べ方で他と比べやすいように、上限の金額は月の値にした
        cap: { amount: 84000, per: "月", text: "月 8.4 万円（全体で 100 万円まで）" },
        minPerTx: 200, maxPerTx: null,   // ANA Pay でお店で払うときの下限（#17 の返事）
        period: null, monthly: null,
        deadlines: [], entry: false,
        ends: [
          { via: [], minPerTx: 200, how: "ANA Pay でお店で払う（1 回 200 円以上）" },
          { via: ["suica"], minPerTx: 0, how: "ANA Pay から Suica にチャージして、お店で払う（下限なし）" }
        ],
        steps: [
          // 2026-12-09 点検: 元は 1.5%（通常 0.5% ＋ 100 万円の特典 1%）。Revolut へのチャージは 100 万円の集計に入る（公式 FAQ）が、通常のポイントが付くかは公式で確かめられないので、計算には特典の 1% だけを入れた
          { nodes: ["card_smbc_gold_nl"], rate: "1.0%（年 100 万円に届いたときの 10,000pt。通常の 0.5% はソースが確認できない）", rateValue: 1, how: "三井住友カード ゴールド（NL）Mastercard から" },
          { nodes: ["revolut"], rate: "", how: "Revolut へ（元の資料の表記は「revolt」。Revolut のことと読んだ。Mastercard のクレカからのチャージ手数料は無料）" },
          { nodes: ["anapay"], rate: "0.5%（200 円＝1 マイル。円ではなくマイル）", rateValue: 0.5, how: "ANA Pay へ（Revolut カードで払う。30 日で 10 万円まで）" }
        ],
        cautions: [
          "上限: 全体で 100 万円、月 8.4 万円（100 万円 ÷ 12 か月の目安）",
          "2026-12-09 点検: 合計の目安は 1.5%（カードの特典 1% ＋ ANA Pay 0.5% マイル）。元の段の値（1.5% ＋ 0.5%）から、確かめられない通常の 0.5% を外した",
          "1. 還元が付かない（集計）: 年間 100 万円の集計に Revolut は「対象となるご利用の一例」に載る。ANA Pay・au PAY・JAL Pay・nanaco・V ポイント Pay・WAON・楽天 Edy へのチャージ、Kyash・バンドルカードは対象外（三井住友カード 公式 FAQ、2026-04-14 更新）。au PAY・Kyash・JAL Pay・バンドルカードは 2026-03-01 ご利用分から対象外に加わった（公式のお知らせ）",
          "6. ソースが確認できない（ポイント）: Revolut へのチャージに通常のポイント（200 円につき 1 ポイント）が付くかは、公式で確かめられない。V ポイント付与の対象外の一覧（公式 FAQ、2026-04-16 更新）に Revolut は載っていないが、付くとも書かれていない（二次資料では両論）",
          "4. 上限・条件（特典）: 10,000 ポイントは年間 100 万円（税込）に届いたときだけ。届かなければカードの段は 0%（通常のポイントが付くかは上のとおり不明）",
          "3. 費用がかかる（ブランド）: Revolut への入金は、国内発行の Mastercard クレジットは無料、Visa クレジットは 1.6%（スタンダードプラン。Revolut 公式）。Visa の三井住友ゴールド（NL）だと特典の 1% より手数料が大きい",
          "4. 上限・条件（Revolut → ANA Pay）: Revolut カードから ANA Pay への決済は 30 日間で合計 10 万円まで（2025-05-27 から。失敗した決済も数える。変えられない。Revolut 公式）。ANA Pay のチャージは本人確認済みで 1 回・1 日 10 万円、1 か月 30 万円（ANA 公式）",
          "5. 規約で止められる: 公式のページ（2026-11-16 確認）の「ご利用をお断りしている商品」に「資金移動（送金）が可能なアカウントへのクレジットカードを利用したチャージ取引」がある。Revolut へのチャージが当たるかは、公式で確かめられない",
          "2. つながらない（ANA Pay）: 2026-11-05 23:00 頃から新規入会を止め、2026-12-01 から平日 9:00〜17:00 だけ一部再開（登録済みの人は使える。ANA 公式）",
          "1. 単位: ANA Pay の支払いは 200 円＝1 マイル（ANA X 公式 FAQ）。円とマイルを 1:1 と見た目安",
          "6. ソースが確認できない: ANA Pay から Suica へのチャージ（終わり方の 2 つ目）が公式に認められているかは、確かめられなかった",
          "公式のページ（2026-11-16 確認）: 年間 100 万円（税込）の利用で翌年以降の年会費が永年無料、毎年 10,000 ポイント。通常の還元は 200 円につき 1 ポイント",
          "公式のページ（2026-12-19 確認）: 100 万円の特典は変わっていない。三井住友カードつみたて投資の分は 100 万円に数えない。V ポイント Pay へのチャージは 0.25% の対象外。ANA Pay のお知らせのページは読めなかった",
          "公式のページ（2026-12-25 確認）: 100 万円の特典も、集計の対象外も変わっていない"
        ],
        sources: [
          { url: "https://www.smbc-card.com/camp/gold-numberless/index.jsp", title: "三井住友カード ゴールド（NL）年間100万円のご利用で年会費永年無料＋10,000ポイント（三井住友カード）", retrieved: "2026-12-25" },
          { url: "https://qa.smbc-card.com/mem/nyukai/detail?id=1871&search=true&site=4H4A00IO", title: "年間100万円のご利用には、どのようなものが含まれますか？（三井住友カード FAQ）", retrieved: "2026-12-09" },
          { url: "https://www.smbc-card.com/mem/cardinfo/25/cardinfo4030019.jsp", title: "【重要なお知らせ】年間ご利用金額の集計対象外利用追加のお知らせ（三井住友カード）", retrieved: "2026-12-09" },
          { url: "https://qa.smbc-card.com/mem/nyukai/detail?category=61&id=256&site=4H4A00IO", title: "Vポイント付与の対象外となる利用はありますか？（三井住友カード FAQ）", retrieved: "2026-12-09" },
          { url: "https://www.revolut.com/ja-JP/legal/standard-fees/", title: "スタンダードプラン料金（Revolut）", retrieved: "2026-12-09" },
          { url: "https://help.revolut.com/ja-JP/help/card-payments-withdrawals/more-help-with-transactions-atms/limits-for-paying-to-ana-pay", title: "ANA Payへの支払制限（Revolut）", retrieved: "2026-12-09" },
          { url: "https://faq.ana-x.co.jp/faq/anapay/web/knowledge719.html", title: "チャージや支払いでマイルを貯めることはできますか（ANA Pay）", retrieved: "2026-12-09" },
          { url: "https://www.ana.co.jp/ja/jp/amc/ana-pay/usage/charge/", title: "ANA Payの使い方（チャージ方法）（ANA）", retrieved: "2026-12-09" },
          { url: "https://www.ana.co.jp/ja/jp/amc/ana-pay/notice/", title: "ANA Payからのお知らせ（ANA）", retrieved: "2026-12-09" }
        ]
      },
      {
        // #19 の返事（2026-11-19）: 「2.5% みずほ楽天(2%)→VpointPay(0.5%)→suica」
        id: "mizuho_vpoint_suica", title: "みずほ楽天カード → V ポイント Pay → Suica（元は 2.5%）",
        // 2026-12-09 点検: V ポイント Pay から Suica へのチャージの 0.5% は公式で確かめられないので、計算から外した
        rate: 2.0, rateText: "2.0%（元は 2.5%。Suica へのチャージの 0.5% はソースが確認できない）",
        cap: null,
        minPerTx: 0, maxPerTx: null,   // Suica でお店で払う（下限なし）
        period: null, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["card_mizuho_rakuten"], rate: "2%", rateValue: 2, how: "みずほ楽天カードから V ポイント Pay にチャージ" },
          { nodes: ["vpointpay"], rate: "0%（元は 0.5%。ソースが確認できない）", rateValue: 0, how: "V ポイント Pay から Suica にチャージ" },
          { nodes: ["suica"], rate: "", how: "Suica でお店で払う" }
        ],
        cautions: [
          "2026-12-09 点検: 合計の目安は 2.0%（カード 2%）。元の 2.5% から、確かめられない V ポイント Pay の 0.5% を外した",
          "6. ソースが確認できない（V ポイント Pay → Suica）: V ポイント Pay の「ご利用特典」は Visa の支払いで 0.5%（2025 年 11 月ご利用分から。三井住友カード公式）だが、Suica へのチャージが Visa の支払いとして特典の対象になるかは、公式に書かれていない（二次資料では「実機で付いた」と「対象外」の両論）",
          "1. 還元が付かない（ではない）: 楽天カードの「ポイント進呈対象外」の決済サービスへのチャージの一覧（WAON・nanaco・ファミペイ・モバイル Suica・au PAY・ワンバンク・ANA Pay・JAL Pay など。Apple Pay・Google Pay 経由も含む）に V ポイント Pay は載っていない（楽天カード公式、2026-12-09 確認）。載っていないので付くと読んだが、付くと明記した公式も無い",
          "3. 費用がかかる（ではない）: 三井住友カードからの V ポイント Pay へのチャージ特典 0.25% は 2025 年 11 月チャージ分で廃止（三井住友カード公式）。このルートは楽天カードからなので関わらない",
          "4. 上限・条件: みずほポイントの 1% は、みずほダイレクトの契約と口座振替の設定が条件。楽天ポイントが進呈されない利用はみずほポイントも付かない（みずほ銀行公式、2026-11-20 現在）",
          "合計 2.5% は、カード 2% ＋ V ポイント Pay 0.5%（元の資料の値。上限・期限・対象外は書かれていない）",
          "楽天カードの公式のカードのページ（2026-11-28 確認）: 2% は楽天ポイント 1% ＋ みずほポイント 1%（みずほポイントは口座振替の設定が条件。上限・終わりの日は書かれていない）。キャンペーンのページではないので出典には入れていない",
          "V ポイント Pay から Suica へのチャージで 0.5% 付くかは、公式のページで確かめられなかった",
          "公式のページ（2026-12-19 確認）: V ポイント Pay の特典の知らせ（2025 年 11 月から Visa 0.5%・三井住友カードからのチャージ 0.25% 廃止）のあとの新しい変更は書かれていない"
        ],
        sources: [
          { url: "https://www.rakuten-card.co.jp/point/pointrate/", title: "カード利用による獲得ポイントの還元率が異なるご利用先（楽天カード）", retrieved: "2026-12-09" },
          { url: "https://www.mizuhobank.co.jp/rakutencard/index.html", title: "みずほ楽天カード（みずほ銀行）", retrieved: "2026-12-09" },
          { url: "https://www.smbc-card.com/mem/cardinfo/25/cardinfo40101000.jsp", title: "【重要なお知らせ】「VポイントPay」ご利用特典還元率引き上げ・チャージ特典一部変更のお知らせ（三井住友カード）", retrieved: "2026-12-19" }
        ]
      },

      // ---- #35（2026-11-28）: 11〜12 月のキャンペーン。値はどれも公式のページ（2026-11-28 に開いた）のもの ----
      // 自治体とコード決済の会社が組んだ還元（誰でも使える。対象の店で払う）
      {
        area: { pref: "山梨県", city: "上野原市" },
        id: "uenohara_25", title: "上野原市（山梨県）PayPay 最大 25%（第 5 弾）",
        rate: 25, rateText: "最大 25%",
        cap: { amount: 20000, per: "月", text: "月 5,000pt まで（利用 2 万円）。1 回は 2,500pt まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2027-01-31" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "最大 25%", rateValue: 25, how: "上野原市の対象店舗で PayPay で払う（残高・ポイント・PayPay クレジット・PayPay デビット）" }
        ],
        cautions: [
          "上限: 1 回 2,500pt・1 か月 5,000pt",
          "エントリーの手続きはページに書かれていない。1 回の下限も書かれていない",
          "対象外: ほかのクレカ・PayPay 商品券・ネットでの支払い",
          "予算に達すると早く終わることがある"
        ],
        sources: [{ url: "https://paypay.ne.jp/event/yamanashi-uenohara-city-20261201/", title: "ともに頑張ろう上野原！最大25％戻ってくるキャンペーン第5弾（PayPay）", retrieved: "2026-12-25" }]
      },
      {
        area: { pref: "栃木県", city: "さくら市" },
        id: "sakura_20", title: "さくら市（栃木県）PayPay 最大 20%（第 5 弾）",
        rate: 20, rateText: "最大 20%",
        cap: { amount: 50000, per: "期間", text: "期間 10,000pt まで（利用 5 万円）。1 回は 2,000pt まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2027-01-05" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "最大 20%", rateValue: 20, how: "さくら市の対象店舗で PayPay で払う（残高・ポイント・PayPay クレジット・PayPay デビット）" }
        ],
        cautions: [
          "上限: 1 回 2,000pt・期間 10,000pt",
          "エントリーの手続き・1 回の下限はページに書かれていない",
          "対象外: ほかのクレカ・PayPay 商品券の分・たばこ"
        ],
        sources: [{ url: "https://paypay.ne.jp/event/tochigi-sakura-city-20261201/", title: "さくら市のお店を応援しよう！PayPayで最大20％戻ってくるキャンペーン！（PayPay）", retrieved: "2026-12-25" }]
      },
      {
        area: { pref: "茨城県", city: "稲敷市" },
        id: "inashiki_20", title: "稲敷市（茨城県）PayPay・d払い・au PAY 最大 20%",
        rate: 20, rateText: "最大 20%（大型店は 10%）",
        cap: { amount: 20000, per: "期間", text: "期間 4,000pt まで（20% なら利用 2 万円）。1 回は 1,000pt まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2026-12-27" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank"], rate: "", how: "残高にチャージ（会社ごとの払い方の条件は注意点）" },
          { nodes: ["paypay", "dpay", "aupay"], rate: "最大 20%（大型店は 10%）", rateValue: 20, how: "稲敷市の対象店舗で PayPay・d払い・au PAY のどれかのコード決済" }
        ],
        cautions: [
          "中小の店は 20%、大型店は 10%。上限 1 回 1,000pt・期間 4,000pt（店の種類をまたいで合計）",
          "PayPay: 残高・ポイント・PayPay クレジット・PayPay デビットが対象。ほかのクレカは対象外",
          "d払い: d ポイントクラブ会員。コード決済だけ（電話料金合算・クレカ・残高・ポイント）。d払いタッチ・ネット・クーポンは対象外。12/16 から加わる店もある",
          "au PAY: コード支払いだけ（au の契約は要らない）。au PAY カード・au PAY プリペイドカードは対象外。還元は au PAY 残高",
          "エントリーの手続き・1 回の下限はページに書かれていない"
        ],
        sources: [
          { url: "https://paypay.ne.jp/event/ibaraki-inashiki-city/", title: "地域でがんばるお店を応援！対象のキャッシュレスで最大20％還元（PayPay）", retrieved: "2026-12-25" },
          { url: "https://service.smt.docomo.ne.jp/keitai_payment/campaign/dpay_ouen/inashiki_02/", title: "地域でがんばるお店を応援！対象のキャッシュレスで最大20％還元（d払い）", retrieved: "2026-12-25" },
          { url: "https://media.aupay.wallet.auone.jp/dominant/lp/202612_inashiki/", title: "稲敷市 × au PAYキャンペーン【2026年12月27日まで】（au PAY）", retrieved: "2026-12-25" }
        ]
      },
      {
        area: { pref: "栃木県", city: "鹿沼市" },
        id: "kanuma_20", title: "鹿沼市（栃木県）PayPay・d払い 20%",
        rate: 20, rateText: "20%",
        cap: { amount: 10000, per: "期間", text: "期間 2,000pt まで（利用 1 万円）" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-05", to: "2026-12-25" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank"], rate: "", how: "残高にチャージ（会社ごとの払い方の条件は注意点）" },
          { nodes: ["paypay", "dpay"], rate: "20%", rateValue: 20, how: "鹿沼市の対象店舗で PayPay か d払いのコード決済" }
        ],
        cautions: [
          "上限: 1 回・期間とも 2,000pt",
          "PayPay: ほかのクレカは対象外（PayPay カードは PayPay クレジットとしてだけ対象）。PayPay のキャンペーンのページはまだ無く、出典は PayPay のお知らせ",
          "d払い: コード決済だけ（電話料金合算・クレカ・残高・ポイント）。d払いタッチ・ネット・クーポンは対象外。12/16 から加わる店もある",
          "エントリーの手続き・1 回の下限はページに書かれていない"
        ],
        sources: [
          { url: "https://paypay.ne.jp/notice/20261030/cp-jichitai/#kanuma", title: "令和8年度 鹿沼市キャッシュレスキャンペーン（PayPay のお知らせ）", retrieved: "2026-12-25" },
          { url: "https://service.smt.docomo.ne.jp/keitai_payment/campaign/dpay_ouen/kanuma_04/", title: "令和8年度 鹿沼市キャッシュレスキャンペーン（d払い）", retrieved: "2026-12-25" }
        ]
      },
      {
        area: { pref: "大阪府", city: "枚方市" },
        id: "hirakata_dpay_15", title: "枚方市（大阪府）d払い 15%",
        rate: 15, rateText: "15%",
        cap: { amount: 20000, per: "期間", text: "期間 3,000pt まで（利用 2 万円）。1 回は 500pt まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2026-12-28" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank"], rate: "", how: "d払い残高にチャージ（電話料金合算・クレカ・ポイントでも対象）" },
          { nodes: ["dpay"], rate: "15%", rateValue: 15, how: "枚方市の対象店舗で d払いのコード決済" }
        ],
        cautions: [
          "上限: 1 回 500pt（利用 約 3,333 円）・期間 3,000pt",
          "d ポイントクラブ会員。d払いタッチ・ネット・クーポンは対象外。12/16 から加わる店もある",
          "予算に達すると早く終わることがある。エントリーの手続き・1 回の下限はページに書かれていない"
        ],
        sources: [{ url: "https://service.smt.docomo.ne.jp/keitai_payment/campaign/dpay_ouen/hirakata_03/", title: "枚方市キャッシュレスキャンペーン 枚方市でお買い物を楽しもう！（d払い）", retrieved: "2026-12-25" }]
      },
      {
        // #200（2026-12-25）
        area: { pref: "大阪府", city: "枚方市" },
        id: "hirakata_aupay_15", title: "枚方市（大阪府）au PAY 最大 15%（1 月）",
        rate: 15, rateText: "最大 15%",
        cap: { amount: 20000, per: "期間", text: "期間 3,000 円相当まで（利用 2 万円）。1 回は 500 円相当まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2027-01-04", to: "2027-01-31" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank"], rate: "", how: "au PAY 残高にチャージ" },
          { nodes: ["aupay"], rate: "最大 15%", rateValue: 15, how: "枚方市の対象店舗で au PAY のコード支払い" }
        ],
        cautions: [
          "上限: 1 回 500 円相当（利用 約 3,333 円）・期間 3,000 円相当",
          "コード支払いだけ。エントリーの手続き・1 回の下限はお知らせに書かれていない",
          "同じ市のキャンペーンは、11 月が PayPay、12 月が d払い、1 月が au PAY"
        ],
        sources: [{ url: "https://www.au.com/information/topic/auwallet/2026-038/", title: "枚方市×au PAY 最大15％戻ってくるキャンペーン（au）", retrieved: "2026-12-25" }]
      },
      {
        area: { pref: "大阪府", city: "枚方市" },
        id: "hirakata_paypay_15", title: "枚方市（大阪府）PayPay 15%（第 2 弾）",
        rate: 15, rateText: "15%",
        cap: { amount: 20000, per: "期間", text: "期間 3,000pt まで（利用 2 万円）。1 回は 500pt まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-11-01", to: "2026-11-30" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "15%", rateValue: 15, how: "枚方市の対象店舗で PayPay で払う（残高・ポイント・PayPay クレジット・PayPay デビット）" }
        ],
        cautions: [
          "上限: 1 回 500pt（利用 約 3,333 円）・期間 3,000pt",
          "対象外: ほかのクレカ・PayPay 商品券。エントリーの手続き・1 回の下限はページに書かれていない",
          "12 月は同じ市の d払いのキャンペーン（15%、12/1〜12/28）がある"
        ],
        sources: [{ url: "https://paypay.ne.jp/event/osaka-hirakata-city-20261101/", title: "枚方市 PayPayで最大15％戻ってくるキャンペーン（PayPay）", retrieved: "2026-11-28" }]
      },
      {
        area: { pref: "群馬県", city: "大泉町" },
        id: "oizumi_20", title: "大泉町（群馬県）PayPay 最大 20%（第 4 弾）",
        rate: 20, rateText: "最大 20%",
        cap: { amount: 20000, per: "期間", text: "期間 4,000pt まで（利用 2 万円）。1 回は 2,000pt まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-11-01", to: "2026-11-30" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "最大 20%", rateValue: 20, how: "大泉町の対象店舗で PayPay で払う（残高・ポイント・PayPay クレジット・PayPay デビット）" }
        ],
        cautions: [
          "上限: 1 回 2,000pt・期間 4,000pt",
          "対象外: ほかのクレカ・PayPay 商品券。エントリーの手続き・1 回の下限はページに書かれていない"
        ],
        sources: [{ url: "https://paypay.ne.jp/event/gunma-oizumi-town-20261101/", title: "大泉町のお店を応援！PayPayで最大20％戻ってくるキャンペーン（PayPay）", retrieved: "2026-11-28" }]
      },
      {
        area: { pref: "岩手県", city: "野田村" },
        id: "noda_20", title: "野田村（岩手県）PayPay・au PAY 最大 20%（第 4 弾）",
        rate: 20, rateText: "最大 20%",
        cap: { amount: 25000, per: "期間", text: "期間 5,000 まで（利用 2.5 万円）。1 回は 2,000 まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-11-01", to: "2026-11-30" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank"], rate: "", how: "残高にチャージ（会社ごとの払い方の条件は注意点）" },
          { nodes: ["paypay", "aupay"], rate: "最大 20%", rateValue: 20, how: "野田村の対象店舗で PayPay か au PAY のコード決済" }
        ],
        cautions: [
          "上限: 1 回 2,000・期間 5,000（2 社とも同じ）",
          "PayPay: 残高・ポイント・PayPay クレジット・PayPay デビットが対象。ほかのクレカは対象外。au PAY: コード支払いだけ",
          "エントリーの手続き・1 回の下限はページに書かれていない"
        ],
        sources: [
          { url: "https://paypay.ne.jp/event/iwate-noda-village-20261101/", title: "行こう！買おう！野田村で最大20％が戻ってくるキャンペーン（PayPay）", retrieved: "2026-11-28" },
          { url: "https://www.au.com/information/topic/auwallet/2026-032/", title: "行こう！買おう！野田村で最大20％が戻ってくるキャンペーン（au PAY）", retrieved: "2026-11-28" }
        ]
      },
      {
        area: { pref: "岩手県", city: "平泉町" },
        id: "hiraizumi_20", title: "平泉町（岩手県）PayPay クーポン 20%",
        rate: 20, rateText: "20%",
        cap: { amount: 15000, per: "期間", text: "3,000pt まで（利用 1.5 万円。1 回・期間とも）" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2026-12-25" }, monthly: null,
        deadlines: [], entry: true,
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット（対象の払い方はページに書かれていない）" },
          { nodes: ["paypay"], rate: "20%", rateValue: 20, how: "PayPay クーポンのミニアプリでクーポンを取ってから、平泉町の対象店舗で PayPay で払う" }
        ],
        cautions: [
          "先にクーポンを取る（取らないと付かない）",
          "使える人・対象の払い方は、ページに書かれていない",
          "予算に達すると早く終わることがある",
          "公式のページ（2026-12-25 確認）: お知らせの値は前と同じ。PayPay の開催中・終了の一覧のどちらにも載っておらず、早く終わったかは確かめられなかった"
        ],
        sources: [{ url: "https://paypay.ne.jp/notice/20261015/cp-jichitai/#hiraizumi", title: "最大20％戻ってくる「平泉町キャッシュレス決済ポイント還元事業」クーポン（PayPay のお知らせ）", retrieved: "2026-12-25" }]
      },
      {
        area: { pref: "北海道", city: "北広島市" },
        id: "kitahiroshima_20", title: "北広島市（北海道）PayPay クーポン 20%",
        rate: 20, rateText: "20%",
        cap: { amount: 30000, per: "期間", text: "6,000pt まで（利用 3 万円。1 回・期間とも）" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2026-12-31" }, monthly: null,
        deadlines: [], entry: true,
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット（対象の払い方はページで読めなかった）" },
          { nodes: ["paypay"], rate: "20%", rateValue: 20, how: "クーポンを取ってから、北広島市の対象店舗で PayPay で払う" }
        ],
        cautions: [
          "先にクーポンを取る（取らないと付かない）",
          "対象の払い方の一覧はページの画像の中にあり、読めなかった。使える人も書かれていない",
          "公式のページ（2026-12-25 確認）: お知らせの値は前と同じ。PayPay の開催中・終了の一覧のどちらにも載っておらず、早く終わったかは確かめられなかった"
        ],
        sources: [{ url: "https://paypay.ne.jp/notice/20261030/cp-jichitai/#kitahiroshima", title: "きたひろキャッシュレス決済キャンペーン（PayPay のお知らせ）", retrieved: "2026-12-25" }]
      },
      {
        area: { pref: "富山県" },
        id: "toyama_rakuten_10", title: "富山県 楽天ペイ 10%（楽天モバイルなら 20%）",
        rate: 10, rateText: "10%（楽天モバイルの契約者は 20%）",
        cap: { amount: 15000, per: "期間", text: "期間 1,500pt まで（10% なら利用 1.5 万円）" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-10-01", to: "2026-12-31" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["card_rakuten"], rate: "", how: "楽天ペイの支払い元（ページは支払い元の条件を書いていない）" },
          { nodes: ["rakutenpay"], rate: "10%（楽天モバイルは ＋10%）", rateValue: 10, how: "富山県の対象店舗で楽天ペイのコード・QR 払いかセルフ払い" }
        ],
        cautions: [
          "楽天会員。エントリーは要らない（アプリは要る）。1 回の上限は書かれていない",
          "対象外: カードのタッチ決済・楽天 Edy",
          "公式のページ（2026-11-28 確認）: 「開始前」「終了しました」の表示が両方出ていた。期間の日付で判断した"
        ],
        sources: [{ url: "https://pay.rakuten.co.jp/campaign/2026/1001-toyama/", title: "富山県限定！最大20％還元キャンペーン（楽天ペイ）", retrieved: "2026-12-25" }]
      },
      // プレミアム付きの PayPay 商品券（先着。買った額に対する上乗せをプレミアム率として rate に入れた。はばタンPay＋ と同じ）
      {
        area: { pref: "東京都", city: "足立区" },
        id: "adachi_gift_30", title: "足立区（東京都）PayPay 商品券 30%（第 2 回は区外の人も）",
        rate: 30, rateText: "30%（プレミアム）",
        cap: { amount: 40000, per: "期間", text: "4,000 円で 5,200 円分 × 10 口まで（4 万円で 5.2 万円分）" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-08", to: "2027-03-07" }, monthly: null,
        deadlines: [{ label: "購入（第 2 回）", at: "2027-02-28" }], entry: false,
        closed: { at: "2026-12-25", text: "販売口数の上限で売り切れ。12/25 に確認" },
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "", how: "PayPay で商品券を買う（第 2 回は 12/8 10:00〜2/28。残高・クレジット・ポイント。PayPay の本人確認が要る）" },
          { nodes: ["paypay_gift"], rate: "30%", rateValue: 30, how: "足立区の対象店舗で商品券で払う（3/7 まで）" }
        ],
        cautions: [
          "第 1 回（区民、11/30 まで）と第 2 回（12 歳以上なら住む所を問わない、12/8 から）がある。ここは第 2 回",
          "先着。売り切れると買えない",
          "公式のページ（2026-12-25 確認）: 第 2 回も「販売口数上限につき販売は終了しました」。今から買う人には成り立たない（買った人は 3/7 まで使える）"
        ],
        sources: [{ url: "https://paypay.ne.jp/event/tokyo-adachi-city-gift-vouchers-20261102/", title: "スマホでゲット！足立区プレミアム商品券（PayPay商品券）", retrieved: "2026-12-25" }]
      },
      {
        area: { pref: "神奈川県", city: "茅ヶ崎市" },
        id: "chigasaki_gift_30", title: "茅ヶ崎市（神奈川県）ちがトク！PayPay 商品券 30%",
        rate: 30, rateText: "30%（プレミアム）",
        cap: { amount: 50000, per: "期間", text: "5,000 円で 6,500 円分 × 10 口まで（買えるのは 1 回だけ）" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2026-12-31" }, monthly: null,
        deadlines: [{ label: "購入", at: "2026-12-30" }], entry: false,
        closed: { at: "2026-12-19", text: "販売口数の上限で売り切れ。12/19 に確認" },
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "", how: "PayPay で商品券を買う（12/1 10:00〜12/30。残高・クレジット・ポイント）" },
          { nodes: ["paypay_gift"], rate: "30%", rateValue: 30, how: "茅ヶ崎市の対象店舗で商品券で払う（12/31 まで）" }
        ],
        cautions: [
          "茅ヶ崎市商店会連合会の商品券。12 歳以上なら誰でも買える。先着",
          "買えるのは 1 回だけ（その 1 回で 10 口まで）",
          "公式のページ（2026-12-19 確認）: 「販売口数上限につき販売は終了しました」。今から買う人には成り立たない（買った人は 12/31 まで使える）。いつ売り切れたかは書かれていない"
        ],
        sources: [{ url: "https://paypay.ne.jp/event/kanagawa-chigasaki-city-gift-vouchers-20261201/", title: "ちがトク！（PayPay商品券）", retrieved: "2026-12-19" }]
      },
      {
        area: { pref: "東京都", city: "昭島市" },
        id: "akishima_gift_30", title: "昭島市（東京都）PayPay 商品券 30%（市民だけ）",
        rate: 30, rateText: "30%（プレミアム）",
        cap: { amount: 25000, per: "期間", text: "5,000 円で 6,500 円分 × 5 口まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2027-01-31" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "", how: "PayPay で商品券を買う（12/1 12:00 から。残高・クレジット・ポイント）" },
          { nodes: ["paypay_gift"], rate: "30%", rateValue: 30, how: "昭島市の対象店舗で商品券で払う（1/31 まで）" }
        ],
        cautions: [
          "12 歳以上の昭島市民だけ。先着",
          "買う期間と使う期間は同じ（12/1〜1/31）",
          "公式のページ（2026-12-25 確認）: 買うボタンが出ている（売り切れの表示は無い）。販売予定額に達するとすぐ終わる"
        ],
        sources: [{ url: "https://paypay.ne.jp/event/tokyo-akishima-city-gift-vouchers-20261201/", title: "昭島市プレミアム付デジタル商品券（PayPay商品券）", retrieved: "2026-12-25" }]
      },
      {
        // #200（2026-12-25）
        area: { pref: "茨城県", city: "大子町" },
        id: "daigo_gift_10", title: "大子町（茨城県）PayPay 商品券 10%（町外の人も）",
        rate: 10, rateText: "10%（プレミアム）",
        cap: { amount: 100000, per: "期間", text: "5,000 円で 5,500 円分 × 20 口まで（10 万円で 11 万円分）" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-10-01", to: "2027-01-31" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "", how: "PayPay で商品券を買う（1/31 まで。残高・クレジット・ポイント。PayPay の本人確認が要る）" },
          { nodes: ["paypay_gift"], rate: "10%", rateValue: 10, how: "大子町の対象店舗で商品券で払う（1/31 まで）" }
        ],
        cautions: [
          "15 歳以上なら住む所を問わない。先着。売り切れると買えない",
          "買う期限と使う期限が同じ 1/31。使い切れる分だけ買う",
          "公式のページ（2026-12-25 確認）: 買うボタンが出ている（売り切れの表示は無い）"
        ],
        sources: [{ url: "https://paypay.ne.jp/event/ibaraki-daigo-town-gift-vouchers-20261001/", title: "大子町デジタルプレミアム商品券（PayPay商品券）", retrieved: "2026-12-25" }]
      },
      // 施設の中だけで使えるもの（地域は施設のある所にする）
      {
        // #200（2026-12-25）
        area: { pref: "東京都", city: "港区" },
        id: "teppay_takanawa_20", title: "ニュウマン高輪（東京都）teppay 20%",
        rate: 20, rateText: "20%",
        cap: { amount: 25000, per: "期間", text: "1 人 5,000pt まで（利用 2.5 万円）" },
        minPerTx: 500, maxPerTx: null,
        period: { from: "2026-12-14", to: "2027-01-31" }, monthly: null,
        deadlines: [], entry: true,
        steps: [
          { nodes: ["cash_atm"], rate: "", how: "teppay の残高にチャージ（ビューカードをつないだ支払いも対象）" },
          { nodes: ["teppay"], rate: "20%", rateValue: 20, how: "ニュウマン高輪の対象店舗で teppay のコード決済（1 会計 税込 500 円以上）" }
        ],
        cautions: [
          "事前エントリーが必須: 払う前に teppay のキャンペーンのページからエントリーする",
          "使えるのはニュウマン高輪の対象の店だけ",
          "対象外: teppay JCB プリカ",
          "予算に達すると早く終わることがある。2026-12-25 に開いたときは、終わったという表示は無い"
        ],
        sources: [{ url: "https://www.teppay.jp/campaign/newoman-takanawa-cp", title: "ニュウマン高輪 teppay 20％還元キャンペーン（teppay）", retrieved: "2026-12-25" }]
      },
      {
        area: { pref: "福岡県", city: "北九州市" },
        id: "kitakyushu_gift_20", title: "サンリブシティ小倉（北九州市）PayPay 商品券 20%",
        rate: 20, rateText: "20%（プレミアム）",
        cap: { amount: 50000, per: "期間", text: "5,000 円で 6,000 円分 × 10 口まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2026-12-31" }, monthly: null,
        deadlines: [{ label: "購入", at: "2026-12-30" }], entry: false,
        closed: { at: "2026-12-19", text: "販売口数の上限で売り切れ。12/19 に確認" },
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "", how: "PayPay で商品券を買う（12/1〜12/30）" },
          { nodes: ["paypay_gift"], rate: "20%", rateValue: 20, how: "サンリブシティ小倉の店で商品券で払う（12/31 まで）" }
        ],
        cautions: [
          "ショッピングモールの商品券（市が出すものではない）。18 歳以上なら誰でも買える。先着",
          "公式のページ（2026-12-19 確認）: 「販売口数上限につき販売は終了しました」（アプリでの名前は「サンリブ小倉デジタル商品券第2弾」）。今から買う人には成り立たない（買った人は 12/31 まで使える）"
        ],
        sources: [{ url: "https://paypay.ne.jp/event/fukuoka-kitakyushu-city-gift-vouchers-20261201/", title: "サンリブシティ小倉 デジタル商品券（PayPay商品券）", retrieved: "2026-12-19" }]
      },
      // 全国のもの
      {
        id: "aupay_amazon_10", title: "au PAY（ネット支払い）で Amazon 10%（初めては 30%）",
        rate: 10, rateText: "10%（初めて・お久しぶりは 30%）",
        cap: { amount: 3000, per: "期間", text: "300 円まで（利用 3,000 円）。初めて・お久しぶりは 1,000 円まで（約 3,334 円）" },
        minPerTx: 200, maxPerTx: null,
        period: { from: "2026-11-17", to: "2026-12-25" }, monthly: null,
        deadlines: [], entry: true,
        steps: [
          { nodes: ["bank"], rate: "", how: "au PAY 残高（au PAY マネー）にチャージ（本人確認が要る）" },
          { nodes: ["aupay"], rate: "10%（初めては 30%）", rateValue: 10, how: "Amazon.co.jp で au PAY（ネット支払い）で払う（1 回 200 円以上）" }
        ],
        cautions: [
          "「初めて・お久しぶり」は 2026/1/1〜11/16 に Amazon で au PAY（ネット支払い）を使っていない人。30%・上限 1,000 円",
          "au・UQ 経由で Amazon プライムを付けている人は 40%（上限 3,000 円）か 20%（上限 2,000 円）",
          "エントリーが要る（払う前でも後でもよい）。還元は au PAY 残高。予算に達すると早く終わることがある",
          "対象外: Amazon ギフトカードなど一部の商品、キャンセルした決済",
          "公式のページ（2026-12-25 確認）: 値は前と同じ。払えるのは au PAY マネーだけ（クレカやオートチャージで入れた残高は対象外）。12/25 が最後で、1 月以降の回は載っていない"
        ],
        sources: [{ url: "https://camp.auone.jp/campaign/a75f5fd95be7cbdd531e63a2", title: "Amazon.co.jp × au PAY キャンペーン（au PAY）", retrieved: "2026-12-25" }]
      },
      {
        id: "rakutenpay_lastsun_10", title: "楽天ペイ 毎月最終日曜日 最大 10%（対象店舗）",
        rate: 10, rateText: "最大 10%",
        cap: { amount: 23530, per: "期間", text: "対象日 1 日あたり 2,000pt まで（特典 8.5% なら利用 約 2.35 万円）" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-11-29", to: "2026-12-27" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["card_rakuten"], rate: "", how: "楽天ペイの支払い元（ページは支払い元の条件を書いていない）" },
          { nodes: ["rakutenpay"], rate: "最大 10%（特典 8.5% ＋ 通常 最大 1.5%）", rateValue: 10, how: "対象日（11/29・12/27）に対象店舗で楽天ペイのコード・QR 払いかセルフ払い" }
        ],
        cautions: [
          "対象日は毎月最終日曜日だけ。残りは 11/29 と 12/27（ページの期間は 8/30〜12/27）。間の日は付かない",
          "上限: 対象日 1 日あたり 2,000pt（期間限定ポイント）。エントリーは要らない。予算に達すると早く終わることがある",
          "対象外: 請求書払い・楽天ポイントカード・楽天 Edy・楽天カードのタッチ決済・Suica・ネットの支払い、一部の商品。西友は 12/27 だけ対象",
          "公式のページ（2026-11-28 確認）: 「開始前」「終了しました」の表示が両方出ていた。期間の日付で判断した",
          "公式のページ（2026-12-19 確認）: 値は前と同じ。対象日は 12/27 が最後で、1 月以降の回は載っていない（「来月以降も同様の施策を開催する場合があります」とだけある）",
          "公式のページ（2026-12-25 確認）: 値は前と同じ。残りは 12/27 だけ。スーパーマルサンも 12/27 だけ対象"
        ],
        sources: [{ url: "https://pay.rakuten.co.jp/campaign/lastsunday-pointback/", title: "対象店舗限定！毎月最終日曜日は楽天ペイでのお支払いが最大10％還元（楽天ペイ）", retrieved: "2026-12-25" }]
      },
      {
        id: "rakutenpay_day5_3", title: "楽天ペイ 5 のつく日 最大 3%（対象店舗）",
        rate: 3, rateText: "最大 3%",
        cap: { amount: 133334, per: "月", text: "月 2,000pt まで（特典 1.5% なら利用 約 13.3 万円）" },
        minPerTx: 0, maxPerTx: null,
        period: { from: "2026-12-05", to: "2026-12-25" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["card_rakuten"], rate: "", how: "楽天ペイの支払い元（ページは支払い元の条件を書いていない）" },
          { nodes: ["rakutenpay"], rate: "最大 3%（特典 1.5% ＋ 通常 最大 1.5%）", rateValue: 3, how: "5 のつく日（12/5・12/15・12/25）に対象店舗で楽天ペイのコード・QR 払いかセルフ払い（金額を問わない）" }
        ],
        cautions: [
          "対象日は 5 のつく日だけ。残りは 12/5・12/15・12/25（ページの期間は 9/5〜12/25）。間の日は付かない",
          "上限: 月 2,000pt（期間限定ポイント）。エントリーは要らない",
          "対象外: 請求書払い・楽天ポイントカード・楽天 Edy・楽天カードのタッチ決済・Suica・ネットの支払い、一部の商品。西友は 12/5・12/15・12/25 だけ対象",
          "公式のページ（2026-12-19 確認）: 値は前と同じ。12/25 が最後で、1 月以降の回は載っていない"
        ],
        sources: [{ url: "https://pay.rakuten.co.jp/campaign/dayof5-pointback/", title: "対象店舗限定！5のつく日は楽天ペイでのお支払いが最大3％還元（楽天ペイ）", retrieved: "2026-12-25" }]
      },

      // ---- #62（2026-12-05）: 値はどれも公式のページ（2026-12-05 に開いた）のもの ----
      {
        id: "airwallet_15_dec", title: "エアウォレット（COIN+）の QR 決済 15% 還元（12 月〜1/5）",
        rate: 15, rateText: "15%",
        cap: { amount: 3334, per: "期間", text: "期間 500 円分まで（利用 約 3,334 円）" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2027-01-05" }, monthly: null,
        deadlines: [], entry: true,
        closed: { at: "2026-12-19", text: "エントリーが終わった。12/19 に確認" },
        steps: [
          { nodes: ["bank"], rate: "", how: "銀行口座から COIN+ 残高にチャージ" },
          { nodes: ["airwallet", "mufg_coinplus"], rate: "15%", rateValue: 15, how: "COIN+ が使える店で QR 決済・バーコード決済（エアウォレットか三菱UFJ銀行アプリの COIN+）" }
        ],
        cautions: [
          "エントリーが要る（リクルート ID。期間中なら払う前でも後でもよい）。リクルート ID と COIN+ のアカウントの連携を 1/5 23:59 までに済ませる（エントリーと同じ ID）",
          "上限: 期間中の支払いの合計に対して 500 円分まで（1 回ごとではない）。還元は COIN+ 残高で、2027 年 2 月上旬ごろ。1 回の下限は書かれていない",
          "対象外: エアウォレットの Visa カードでの支払い、ほかのアプリ（MUJI アプリなど）からの支払い、現金などとの併用、あとで返金された決済、ページの一覧にある一部の店",
          "COIN+ の QR 決済で払えないもの: プリペイドカード・ギフトカード・乗車券・商品券・切手・印紙・公共料金・電子マネーへのチャージ など",
          "予算などで早く終わることがある。加算のあと残高が 30 万円を超える分は付かないことがある",
          "公式のページ（2026-12-05 確認）: エントリーのボタンのそばに「終了しました」の文字も出ていた（期間が終わったという知らせは無い）。申し込めるかは、開いて確かめる",
          "同じ期間（12/1〜1/5）に、Visa カードの支払いは抽選の企画（4 回に 1 回の確率で 4% か 100%）がある。抽選なのでルートには入れていない",
          "公式のページ（2026-12-19 確認）: エントリーの所が「終了しました。」になっていた（期間は 1/5 までのまま。理由は書かれていない）。今からエントリーする人には成り立たない（済ませた人は 1/5 まで対象）",
          "公式のページ（2026-12-25 確認）: エントリーは終わったまま。1 月の回のページは「Coming Soon」とだけあり、率も期間も出ていない"
        ],
        sources: [{ url: "https://point.recruit.co.jp/recruitid/doc/campaign/aw/airwallet202612_value/", title: "エアウォレットのQR決済で15%還元！（リクルート）", retrieved: "2026-12-25" }]
      },
      {
        id: "wesmo_icoca_10", title: "Wesmo!オンラインカード → モバイル ICOCA チャージ 10%（発行した月だけ）",
        rate: 10, rateText: "10%",
        cap: { amount: 5000, per: "期間", text: "500pt まで（チャージ 5,000 円）。1 人 1 回だけ" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2026-12-01", to: "2027-03-31" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank", "cash_atm"], rate: "", how: "Wesmo! の残高に入れる（銀行口座・セブン銀行 ATM。クレカでも入れられるが、その残高をオンラインカードで使えるかは書かれていない）" },
          // 地図の列を増やしすぎないように、オンラインカードは箱にせず、Wesmo! の段のやり方に書いた
          { nodes: ["wesmo"], rate: "", how: "Wesmo! で本人確認をして、オンラインカード（JCB のバーチャルカード。年会費・発行の手数料は 0 円）を発行し、モバイル ICOCA の決済用のカードに登録する（登録できるのは 1 枚）" },
          { nodes: ["icoca"], rate: "10%", rateValue: 10, how: "カードを発行した月のうちに、オンラインカードでモバイル ICOCA にチャージする（その月の合計の 10%）。チャージした ICOCA でお店で払う" }
        ],
        cautions: [
          "対象はカードを発行した月のチャージだけ（11/24〜11/30 に発行した人は 12/1〜12/31 のチャージ）。月をまたぐと付かない",
          "上限: 500pt（期間・用途限定の WESTER ポイント）。1 人 1 回だけで、月ごとではない。付与は翌月の下旬（予定）、使えるのは翌月末まで。このポイントは Wesmo! での支払いや ICOCA へのチャージには使えない",
          "Wesmo! とモバイル ICOCA の WESTER ID が同じでないと対象外。付与のときに退会していると対象外",
          "キャンペーンの期間を除くと、オンラインカードからのチャージ・定期券の購入に WESTER ポイントは付かない（続けて回すルートにはならない）",
          "モバイル ICOCA の残高は 20,000 円まで。オンラインカードは Wesmo! の残高の中でだけ使える",
          "エントリーの要否と 1 回の下限は、ページの読めた所には書かれていない（ページの多くが画像で、全部は読めなかった）。Apple Pay の ICOCA が対象かも読めなかった",
          "通学定期券をオンラインカードで買うと 1,000pt の企画（12/16〜1/15）が別にある。定額の特典なのでルートには入れていない"
        ],
        sources: [{ url: "https://wester.jr-odekake.net/campaign/detail/012027111301", title: "Wesmo!オンラインカード スタートキャンペーン ～モバイルICOCAへのチャージが可能に～（WESTER ポータル）", retrieved: "2026-12-25" }]
      },

      // ---- #184（2026-12-19）: 2027 年 1 月に始まる自治体の還元。値は PayPay のお知らせ（2026-12-19 に開いた）のもの ----
      {
        area: { pref: "秋田県", city: "秋田市" },
        id: "akita_30", title: "秋田市（秋田県）PayPay・au PAY 最大 30%（第 2 弾）",
        rate: 30, rateText: "最大 30%",
        cap: { amount: 20000, per: "期間", text: "期間 6,000pt まで（利用 2 万円）。1 回も 6,000pt まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2027-01-04", to: "2027-01-31" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank"], rate: "", how: "残高にチャージ（PayPay は PayPay クレジットでもよい）" },
          { nodes: ["paypay", "aupay"], rate: "最大 30%", rateValue: 30, how: "秋田市の対象店舗で PayPay（残高・PayPay クレジット）か au PAY（コード支払い）で払う" }
        ],
        cautions: [
          "au PAY（2026-12-25 確認）: 率・期間・上限は PayPay と同じ（最大 30%、1 回・期間とも 6,000 円相当）。コード支払いだけ。PayPay と au PAY の上限を別々に数えるかは書かれていない",
          "題は「秋田の食を応援！」。対象の店・決済の一覧は文に書かれていない（画像にだけある。自治体のキャンペーンのページは「後日公開予定」）",
          "上限: 1 回 6,000pt・期間 6,000pt。付与は払った日の翌日から数えて 30 日後",
          "対象外: クレカ・他社のカード利用券。PayPay カードは PayPay クレジットだけ対象。クレカとの組み合わせ払いはできない。PayPay 商品券と組み合わせたときは残高・PayPay クレジットの分だけ",
          "エントリーの手続き・1 回の下限はお知らせに書かれていない。早く終わることがある"
        ],
        sources: [
          { url: "https://paypay.ne.jp/notice/20261113/cp-jichitai/", title: "秋田の食を応援！最大30％戻ってくる！秋田市キャッシュレスキャンペーン！（PayPay のお知らせ）", retrieved: "2026-12-25" },
          { url: "https://www.au.com/information/topic/auwallet/2026-038/", title: "au PAY 自治体キャンペーンのお知らせ（秋田市・枚方市。au）", retrieved: "2026-12-25" }
        ]
      },
      {
        area: { pref: "茨城県", city: "石岡市" },
        id: "ishioka_10", title: "石岡市（茨城県）PayPay 最大 10%（第 5 弾）",
        rate: 10, rateText: "最大 10%",
        cap: { amount: 100000, per: "期間", text: "期間 10,000pt まで（利用 10 万円）。1 回は 2,000pt まで" },
        minPerTx: null, maxPerTx: null,
        period: { from: "2027-01-09", to: "2027-02-13" }, monthly: null,
        deadlines: [], entry: false,
        steps: [
          { nodes: ["bank", "card_paypay"], rate: "", how: "PayPay 残高にチャージするか、PayPay クレジット" },
          { nodes: ["paypay"], rate: "最大 10%", rateValue: 10, how: "石岡市の対象店舗で PayPay で払う（残高・PayPay クレジット）" }
        ],
        cautions: [
          "対象の店・決済の一覧は文に書かれていない（画像にだけある。自治体のキャンペーンのページは「後日公開予定」）",
          "上限: 1 回 2,000pt・期間 10,000pt。付与は払った日の翌日から数えて 30 日後",
          "対象外: クレカ・他社のカード利用券。PayPay カードは PayPay クレジットだけ対象。クレカとの組み合わせ払いはできない。PayPay 商品券と組み合わせたときは残高・PayPay クレジットの分だけ",
          "エントリーの手続き・1 回の下限はお知らせに書かれていない"
        ],
        sources: [{ url: "https://paypay.ne.jp/notice/20261130/cp-jichitai/", title: "PayPayを使って石岡でお買い物！最大10％戻ってくるキャンペーン（PayPay のお知らせ）", retrieved: "2026-12-25" }]
      }
    ]
  };
})(typeof window !== "undefined" ? window : globalThis);
