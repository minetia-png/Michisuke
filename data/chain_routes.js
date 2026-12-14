// app「チェーン間ルート」のデータ（Issue #19）。手で入れた目安（外から自動で取り込まない。通信しない）。
// 手数料・時間・流通量は、開発のセッションが一般に知られた水準を目安として入れたもので、各ブリッジの公式のページや
// その時の相場とは照らし合わせていない。画面にも「目安・出典未確認」と出す。定期的に取り直す仕組みは、まだ無い（Issue #19 で相談中）。
//
// 形:
//   chains: { <id>: { name, native（ガス代に使うネイティブトークン）, gasUsd（そのチェーンで 1 回送る・交換するときのガス代の目安。米ドル） } }
//   nodes:  { <id>: { chain, token } }   id は "<トークン>_<チェーン>"。token が chains[chain].native と同じなら、それ自体でガス代を払える
//   bridges: { <id>: { name, short（地図に出す短い名前）, kind: "bridge" | "swap", note } }
//   hops: [{
//     id, from, to（nodes の id）, via（bridges の id）,
//     feePct:  額にかかる手数料（%）
//     feeUsd:  額によらない手数料（米ドル。中継の手数料など。出発のチェーンのガス代は含めない。ただし gasless のときは含める）
//     minutes: 届くまでの時間の目安（分）
//     depthUsd: 1 回で送っても手数料が大きく変わらない額の目安（米ドル。流通量・プールの深さから）。null は制限なし（焼いて作り直す・預けて作る仕組み）
//     gasless: true なら、出発のチェーンのネイティブトークンが無くても通れる（手数料は送る額から引かれる）。gaslessHow にやり方
//     destGas: true なら、届いたあと行き先のチェーンで受け取りの操作（ガス代）が要る
//     refuel:  true なら、行き先のチェーンでネイティブトークンも少し受け取れる（ガスの補給）
//     note
//   }]
//   ※ このファイルには URL を書かない（公式のページを確かめたら、別に出典の欄を足す）。
(function (window) {
  const chains = {
    ethereum: { name: "Ethereum", native: "ETH", gasUsd: 1.0 },
    arbitrum: { name: "Arbitrum", native: "ETH", gasUsd: 0.02 },
    base: { name: "Base", native: "ETH", gasUsd: 0.01 },
    optimism: { name: "Optimism", native: "ETH", gasUsd: 0.01 },
    polygon: { name: "Polygon", native: "POL", gasUsd: 0.01 },
    solana: { name: "Solana", native: "SOL", gasUsd: 0.001 }
  };
  const nodes = {
    eth_ethereum: { chain: "ethereum", token: "ETH" }, usdc_ethereum: { chain: "ethereum", token: "USDC" },
    eth_arbitrum: { chain: "arbitrum", token: "ETH" }, usdc_arbitrum: { chain: "arbitrum", token: "USDC" },
    eth_base: { chain: "base", token: "ETH" }, usdc_base: { chain: "base", token: "USDC" },
    eth_optimism: { chain: "optimism", token: "ETH" }, usdc_optimism: { chain: "optimism", token: "USDC" },
    pol_polygon: { chain: "polygon", token: "POL" }, usdc_polygon: { chain: "polygon", token: "USDC" },
    sol_solana: { chain: "solana", token: "SOL" }, usdc_solana: { chain: "solana", token: "USDC" }
  };
  const bridges = {
    across: { name: "Across", short: "Across", kind: "bridge", note: "中継者が先に行き先で払い、あとで精算する形。L2 どうしは速い" },
    cctp: { name: "CCTP（Circle の USDC の移し替え）", short: "CCTP", kind: "bridge", note: "出発で USDC を焼き、行き先で Circle が作り直す。流通量の制限は無いが、標準の速さでは待ちがあり、行き先で受け取りの操作が要る（受け取りを代行するアプリもある）" },
    arb_native: { name: "Arbitrum の公式ブリッジ", short: "Arbitrum 公式", kind: "bridge", note: "預けて作る形。L1 へ戻すときは約 7 日の待ちと、L1 での受け取りが要る" },
    op_native: { name: "OP Stack の公式ブリッジ（Base・Optimism）", short: "OP 公式", kind: "bridge", note: "預けて作る形。L1 へ戻すときは約 7 日の待ちと、L1 での証明・受け取りが要る" },
    stargate: { name: "Stargate（LayerZero）", short: "Stargate", kind: "bridge", note: "チェーンごとのプールで受け渡す形" },
    mayan: { name: "Mayan（Wormhole など）", short: "Mayan", kind: "bridge", note: "Solana と EVM のチェーンをまたぐ。トークンを替えながら移せる" },
    aggregator: { name: "集約サービス（LI.FI・Bungee など）のガス補給つき", short: "集約＋補給", kind: "bridge", note: "下で使うブリッジを選んでくれる。行き先でネイティブトークンを少し受け取る「ガスの補給」を付けられる" },
    dex: { name: "DEX で交換", short: "DEX", kind: "swap", note: "同じチェーンの中でトークンを替える。ガス代のネイティブトークンが要る" },
    intent: { name: "インテント型の交換（CoW Swap・Jupiter のガスレスなど）", short: "ガスレス交換", kind: "swap", note: "署名だけで頼み、ガス代は受け取る額から引かれる。ネイティブトークンが無くても USDC からネイティブトークンに替えられる" }
  };

  const hops = [];
  const add = (from, to, via, o) => hops.push(Object.assign({ id: via + ":" + from + ">" + to, from, to, via, feePct: 0, feeUsd: 0, minutes: 1, depthUsd: null, gasless: false, destGas: false, refuel: false, note: "" }, o));
  const evmL2 = ["arbitrum", "base", "optimism"];

  // Across: ETH は Ethereum と L2 の間、USDC はそれに Polygon も
  const acrossEth = ["ethereum"].concat(evmL2), acrossUsdc = acrossEth.concat(["polygon"]);
  for (const [tok, list, depth] of [["eth", acrossEth, 500000], ["usdc", acrossUsdc, 300000]]) {
    for (const a of list) for (const b of list) {
      if (a === b || (tok === "eth" && (a === "polygon" || b === "polygon"))) continue;
      add(tok + "_" + a, tok + "_" + b, "across", { feePct: 0.04, feeUsd: b === "ethereum" ? 1.5 : 0.3, minutes: a === "ethereum" || b === "ethereum" ? 3 : 1, depthUsd: depth });
    }
  }
  // CCTP: USDC はどの 2 つの間でも
  const cctpList = ["ethereum", "arbitrum", "base", "optimism", "polygon", "solana"];
  for (const a of cctpList) for (const b of cctpList) {
    if (a === b) continue;
    add("usdc_" + a, "usdc_" + b, "cctp", { minutes: 15, destGas: true, note: "標準の速さ（約 15 分の目安）。速い受け渡し（Fast Transfer）なら数十秒で、少しの手数料がかかる" });
  }
  // 公式のブリッジ（ETH）: L1 → L2 は約 10 分、L2 → L1 は約 7 日
  add("eth_ethereum", "eth_arbitrum", "arb_native", { minutes: 12 });
  add("eth_arbitrum", "eth_ethereum", "arb_native", { minutes: 7 * 1440, destGas: true, feeUsd: 1.0 });
  for (const c of ["base", "optimism"]) {
    add("eth_ethereum", "eth_" + c, "op_native", { minutes: 3 });
    add("eth_" + c, "eth_ethereum", "op_native", { minutes: 7 * 1440, destGas: true, feeUsd: 2.0, note: "L1 で証明と受け取りの 2 回の操作が要る" });
  }
  // Stargate: USDC は Ethereum・L2・Polygon、ETH は Ethereum と L2
  const sgUsdc = ["ethereum"].concat(evmL2, ["polygon"]), sgEth = ["ethereum"].concat(evmL2);
  for (const [tok, list] of [["usdc", sgUsdc], ["eth", sgEth]]) {
    for (const a of list) for (const b of list) {
      if (a === b) continue;
      add(tok + "_" + a, tok + "_" + b, "stargate", { feePct: 0.06, feeUsd: 0.5, minutes: 3, depthUsd: 1000000 });
    }
  }
  // Mayan: Solana と Ethereum・Arbitrum・Base の間（USDC どうしと、SOL ⇄ ETH）
  for (const c of ["ethereum", "arbitrum", "base"]) {
    const o = { feePct: 0.1, minutes: 1, depthUsd: 200000 };
    add("usdc_solana", "usdc_" + c, "mayan", Object.assign({}, o, { feeUsd: c === "ethereum" ? 3 : 0.5 }));
    add("usdc_" + c, "usdc_solana", "mayan", Object.assign({}, o, { feeUsd: 0.5 }));
    if (c !== "ethereum") {
      add("sol_solana", "eth_" + c, "mayan", Object.assign({}, o, { feeUsd: 0.5 }));
      add("eth_" + c, "sol_solana", "mayan", Object.assign({}, o, { feeUsd: 0.5 }));
    }
  }
  // 集約サービス＋ガスの補給: L2 と Polygon の USDC の間
  const agg = evmL2.concat(["polygon"]);
  for (const a of agg) for (const b of agg) {
    if (a === b) continue;
    add("usdc_" + a, "usdc_" + b, "aggregator", { feePct: 0.1, feeUsd: 0.3, minutes: 2, depthUsd: 200000, refuel: true, note: "補給の分（数ドル）は送る額から引かれる。下で使うブリッジにより、時間と流通量が変わる" });
  }
  // 同じチェーンの中の交換（DEX）
  const depthSwap = { ethereum: 5000000, arbitrum: 2000000, base: 2000000, optimism: 1000000, polygon: 500000, solana: 5000000 };
  for (const c of Object.keys(chains)) {
    const nat = chains[c].native.toLowerCase() + "_" + c, usdc = "usdc_" + c;
    add(usdc, nat, "dex", { feePct: 0.05, minutes: c === "ethereum" ? 0.5 : 0.1, depthUsd: depthSwap[c] });
    add(nat, usdc, "dex", { feePct: 0.05, minutes: c === "ethereum" ? 0.5 : 0.1, depthUsd: depthSwap[c] });
  }
  // ネイティブトークンが無くても替えられる交換（USDC → ネイティブ）。Optimism は入れていない（対応を確かめていない）
  for (const c of ["ethereum", "arbitrum", "base", "polygon", "solana"]) {
    add("usdc_" + c, chains[c].native.toLowerCase() + "_" + c, "intent", {
      feePct: 0.1, feeUsd: c === "ethereum" ? 2.0 : 0.05, minutes: c === "ethereum" ? 2 : 1, depthUsd: depthSwap[c] / 2, gasless: true,
      gaslessHow: "署名だけで頼み、ガス代は受け取る " + chains[c].native + " から引かれる（USDC の許可も署名で済む形）"
    });
  }

  window.CRYPTO_LAB_CHAINS = {
    asof: "2026-11-15",
    origin: "開発のセッションが手で入れた目安（各ブリッジの公式のページ・その時の相場とは照らし合わせていない）",
    chains, nodes, bridges, hops
  };
})(typeof window !== "undefined" ? window : globalThis);
