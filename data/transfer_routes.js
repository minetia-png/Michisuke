// app「送金ルート」のデータ（Issue #29・#34）。手で足す（外から自動で取り込まない。通信しない）。
// 銀行・証券会社・第三者のサービスを通して、手数料をかけずにお金を別の銀行へ移す道筋。
// 最初の 2 本は Issue #29 の本文（利用者が「例えば」として書いたもの）を写した。
// 残りは Issue #34（ほかの銀行とほかのルートも調べて）を受けて、2026-11-27 に Web 検索で各社の案内を探して足した。
//   検索の要約で値を確かめただけで、ページを開いて照らし合わせてはいない（sources の checked: "search"）。画面にもそう出す。
//
// 形:
//   nodes: { <id>: { name, short（地図の箱に出す短い名前。無ければ name）, kind } }   kind: bank（銀行）| securities（証券会社）| service（第三者のサービス）
//   routes: [{
//     id, title,
//     steps: [{ nodes: [<id>, …]（どれか 1 つを通る）, how: "やり方",
//               fee:  その段へ移すときの手数料（円）。0 は無料、null は元の資料に書かれていない。最初の段（出発）には書かない
//               feeText: 手数料の補足（無くてよい）
//               cutoff: { weekdays: true（平日だけ）, until: "HH:MM", text: "元の資料の書き方" }   この段を当日に通せる受付の締め（無くてよい） }]
//     cautions: [注意点の文]
//     sources: [{ url, title, retrieved: "YYYY-MM-DD", checked: "search"（検索の要約で確かめた。開いて確かめたなら書かない） }]
//              公式のページ（https）。無ければ []（出典未確認）
//   }]
//   ※ URL を書くなら sources の url: の値だけにする。リンクとして持つだけで、通信しない。
//   ※ 隣り合う段の両方に地点を何個も並べない（地図の線が「個数 × 個数」本になる）。
(function (window) {
  window.CRYPTO_LAB_TRANSFER = {
    asof: "2026-11-27",
    origin: "Issue #29 の本文の例と、2026-11-27 の Web 検索の要約",
    nodes: {
      mufg: { name: "三菱UFJ銀行", short: "三菱UFJ銀行", kind: "bank" },
      smbc: { name: "三井住友銀行", kind: "bank" },
      mizuho: { name: "みずほ銀行", kind: "bank" },
      resona: { name: "りそな銀行", kind: "bank" },
      yucho: { name: "ゆうちょ銀行", kind: "bank" },
      jibun: { name: "auじぶん銀行", kind: "bank" },
      shinsei: { name: "SBI新生銀行", short: "SBI新生銀行", kind: "bank" },
      rakutenbk: { name: "楽天銀行", kind: "bank" },
      sbinet: { name: "住信SBIネット銀行", short: "住信SBIネット", kind: "bank" },
      sony: { name: "ソニー銀行", kind: "bank" },
      paypaybk: { name: "PayPay銀行", kind: "bank" },
      otherbank: { name: "ほかの対応銀行（各社の一覧で確かめる）", short: "ほかの対応銀行", kind: "bank" },
      monex: { name: "マネックス証券", kind: "securities" },
      sbisec: { name: "SBI証券", kind: "securities" },
      rakutensec: { name: "楽天証券", kind: "securities" },
      airwallet: { name: "エアウォレット（COIN+）", short: "エアウォレット", kind: "service" },
      paypay: { name: "PayPay（PayPayマネー）", short: "PayPayマネー", kind: "service" }
    },
    routes: [
      {
        id: "mufg_airwallet_jibun", title: "三菱UFJ銀行 → エアウォレット → auじぶん銀行",
        steps: [
          { nodes: ["mufg"], how: "三菱UFJ銀行の口座から" },
          { nodes: ["airwallet"], fee: 0, how: "エアウォレットに口座からチャージ（入金）する",
            cutoff: { weekdays: true, until: "10:00", text: "平日の朝 10 時まで" } },
          { nodes: ["jibun"], fee: 0, how: "エアウォレットから auじぶん銀行の口座へ出金する" }
        ],
        cautions: [
          "元の資料の「平日の朝 10 時まで」は、エアウォレットを通す段の条件として載せた（当日に着く締めと読んだ）。祝日・年末年始は考えていない",
          "自分名義の登録口座への出金は何度でも無料、上限は 24 時間で 30 万円と紹介されている（検索の要約）",
          "チャージの元・出金の先にできる銀行は、エアウォレット（COIN+）の対応の銀行に限られる"
        ],
        sources: [
          { url: "https://www.bk.mufg.jp/tsukau/lp/coin_202606_2/", title: "三菱UFJ銀行 エアウォレットの案内", retrieved: "2026-11-27", checked: "search" }
        ]
      },
      {
        id: "mufg_monex_shinsei", title: "三菱UFJ銀行 → マネックス証券 → SBI新生銀行",
        steps: [
          { nodes: ["mufg"], how: "三菱UFJ銀行の口座から" },
          { nodes: ["monex"], fee: 0, how: "マネックス証券に即時入金する" },
          { nodes: ["shinsei"], fee: 0, feeText: "即日出金", how: "マネックス証券から SBI新生銀行の口座へ出金する（即日出金）" }
        ],
        cautions: [
          "元の資料は「即日出金」とだけ書いている。当日に着く受付の締め時刻は書かれていない",
          "SBI新生銀行への円の即時出金は無料と案内されている（検索の要約）。ほかの銀行への即時出金は 1 回 330 円",
          "出金できるのは、証券の口座と同じ名義の、登録した銀行の口座だけ"
        ],
        sources: [
          { url: "https://www.sbishinseibank.co.jp/retail/mediation/monex/deposit/", title: "SBI新生銀行 マネックス証券との入出金", retrieved: "2026-11-27", checked: "search" },
          { url: "https://info.monex.co.jp/service/deposit/index.html", title: "マネックス証券 入出金", retrieved: "2026-11-27", checked: "search" }
        ]
      },
      {
        id: "bank_sbisec_bank", title: "大手の銀行 → SBI証券 → 登録した銀行",
        steps: [
          { nodes: ["mufg", "smbc", "mizuho", "resona", "yucho", "rakutenbk", "paypaybk", "sbinet"], how: "どれかの銀行のネットバンキングから" },
          { nodes: ["sbisec"], fee: 0, feeText: "即時入金", how: "SBI証券に即時入金する（証券と同じ名義の口座から）" },
          { nodes: ["shinsei", "otherbank"], fee: 0, feeText: "出金", how: "SBI証券から登録した銀行の口座へ出金する（SBI新生銀行ならリアルタイム、ほかは翌営業日）" }
        ],
        cautions: [
          "即時入金に使える銀行の並びは、2022 年 10 月時点の解説記事の 13 行から。今の一覧は SBI証券で確かめる",
          "登録した振込先への出金の振込手数料は SBI証券の負担で無料と案内されている（検索の要約）",
          "出金の先にできるのは、登録した自分名義の 1 口座。行き先を変えるときは登録の口座を変える"
        ],
        sources: [
          { url: "https://faq.sbisec.co.jp/answer/5ed0bd348504de0011d621c3", title: "SBI証券 即時入金の FAQ", retrieved: "2026-11-27", checked: "search" },
          { url: "https://search.sbisec.co.jp/v2/popwin/guide/tool/banking_browser/03_domestic/withdrawal.html", title: "SBI証券 出金の案内", retrieved: "2026-11-27", checked: "search" }
        ]
      },
      {
        id: "bank_monex_bank", title: "大手の銀行 → マネックス証券 → 登録した銀行（通常出金）",
        steps: [
          { nodes: ["mufg", "smbc", "mizuho", "resona"], how: "どれかの銀行のネットバンキングから" },
          { nodes: ["monex"], fee: 0, feeText: "即時入金", how: "マネックス証券に即時入金する" },
          { nodes: ["otherbank"], fee: 0, feeText: "通常出金", how: "マネックス証券から登録した銀行の口座へ通常出金する（翌営業日か翌々営業日に着く）" }
        ],
        cautions: [
          "即時入金の対応は 18 行と案内されている。ここには検索で名前が出た 4 行だけを載せた",
          "通常出金は無料（マネックスの負担）。急ぐときの即時出金は 1 回 330 円（マネックスカードがあれば月 5 回まで実質無料）"
        ],
        sources: [
          { url: "https://info.monex.co.jp/service/deposit/index.html", title: "マネックス証券 入出金", retrieved: "2026-11-27", checked: "search" }
        ]
      },
      {
        id: "bank_rakutensec_bank", title: "みずほ・楽天銀行など → 楽天証券 → 楽天銀行・みずほ銀行",
        steps: [
          { nodes: ["mizuho", "rakutenbk", "mufg", "smbc"], how: "みずほ・楽天銀行はらくらく入金、三菱UFJ・三井住友はリアルタイム入金で" },
          { nodes: ["rakutensec"], fee: 0, feeText: "らくらく入金・リアルタイム入金", how: "楽天証券に入金する" },
          { nodes: ["rakutenbk", "mizuho"], fee: 0, feeText: "らくらく出金（即日）", how: "楽天証券から楽天銀行かみずほ銀行の口座へ出金する" }
        ],
        cautions: [
          "らくらく出金は 1 回 1,000 円から 1,000 万円まで、1 営業日に 5 回・合計 1,000 万円まで（検索の要約）",
          "みずほ銀行への出金は 2025 年 3 月からで、みずほ銀行との口座振替の契約（らくらく入金）が要る",
          "出発と行き先が同じ銀行になる組み合わせは意味がない（楽天銀行 → 楽天銀行 など）"
        ],
        sources: [
          { url: "https://www.rakuten-sec.co.jp/web/bank/rakuraku-out/", title: "楽天証券 らくらく出金", retrieved: "2026-11-27", checked: "search" },
          { url: "https://www.rakuten-sec.co.jp/web/bank/rakuraku-in/", title: "楽天証券 らくらく入金", retrieved: "2026-11-27", checked: "search" }
        ]
      },
      {
        id: "bank_paypay_paypaybk", title: "銀行 → PayPayマネー → PayPay銀行",
        steps: [
          { nodes: ["mufg", "smbc", "mizuho", "yucho", "otherbank"], how: "PayPay に登録した銀行の口座から" },
          { nodes: ["paypay"], fee: 0, feeText: "銀行口座からのチャージ", how: "PayPay に銀行口座からチャージする（PayPayマネーになる）" },
          { nodes: ["paypaybk"], fee: 0, feeText: "何度でも無料", how: "PayPayマネーを PayPay銀行の口座へ出金する" }
        ],
        cautions: [
          "銀行口座からのチャージの手数料は、今回の検索では確かめていない（無料として載せた）",
          "PayPay銀行以外への出金は 100 円。三井住友銀行へは 2026 年 7 月 8 日から月 5 回まで無料（検索の要約）",
          "出金できるのは PayPayマネーだけ（PayPayマネーライト・ポイントは出せない）。本人確認が要る"
        ],
        sources: [
          { url: "https://paypay.ne.jp/help/c0042/", title: "PayPay ヘルプ 出金の手数料", retrieved: "2026-11-27", checked: "search" },
          { url: "https://www.paypay-bank.co.jp/paypay/useful/deposit.html", title: "PayPay銀行 PayPayへのチャージと出金", retrieved: "2026-11-27", checked: "search" }
        ]
      },
      {
        id: "bank_sbinet_auto", title: "ほかの銀行 → 住信SBIネット銀行（定額自動入金）",
        steps: [
          { nodes: ["mufg", "smbc", "mizuho", "yucho", "otherbank"], how: "引き落とす口座を登録しておく" },
          { nodes: ["sbinet"], fee: 0, feeText: "定額自動入金・毎月 5 日か 27 日", how: "住信SBIネット銀行の定額自動入金で、毎月決まった額を引き落として入れる（1 万円以上 1 千円単位）" }
        ],
        cautions: [
          "毎月 1 回、決めた日（5 日か 27 日）に引き落とし、原則 4 営業日後に入る。急ぎの送金には向かない",
          "引き落とせる銀行は住信SBIネット銀行の指定の銀行だけ（スルガ銀行 Dバンク支店は手数料がかかる）"
        ],
        sources: [
          { url: "https://www.netbk.co.jp/contents/lineup/jido-nyukin/", title: "住信SBIネット銀行 定額自動入金", retrieved: "2026-11-27", checked: "search" }
        ]
      },
      {
        id: "bank_sony_auto", title: "楽天銀行など → ソニー銀行（おまかせ入金）",
        steps: [
          { nodes: ["rakutenbk", "otherbank"], how: "引き落とす口座を登録しておく" },
          { nodes: ["sony"], fee: 0, feeText: "おまかせ入金・毎月 5 日か 27 日", how: "ソニー銀行のおまかせ入金で、毎月決まった額を引き落として入れる（1 万円以上 1 千円単位、5 件まで）" }
        ],
        cautions: [
          "毎月 1 回の自動の入金。急ぎの送金には向かない",
          "引き落とせる銀行は、ソニー銀行の一覧にある銀行だけ（楽天銀行は入っていると検索の要約にあった）"
        ],
        sources: [
          { url: "https://sonybank.jp/services/routineincoming/", title: "ソニー銀行 おまかせ入金", retrieved: "2026-11-27", checked: "search" }
        ]
      }
    ]
  };
})(typeof window !== "undefined" ? window : globalThis);
