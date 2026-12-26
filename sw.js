// みちすけ（Issue #150）の Service Worker。しらせ番の sw.js を元にした（2026-12-09）。
// 外側のファイルを取っておき、配ったサイトにつながらなくても起動できるようにする（相談は AI に送るので、つながっているときだけ）。
// 取っておくのは同じ住所の下の FILES と、開いたときに読んだ同じ住所のファイル（6 つのルートのデータと、🗺 図と絞り込みで読む本体の画面〔#188〕。置き場が公開の repo と開発の repo で違うので FILES には書かない）。
// Anthropic の API への送信（ほかの住所）には手を出さない。裏では何もしない。
// FILES や中身を変えたら VERSION を上げる（core.js の APP_VERSION も同じ文字に）。
"use strict";
const VERSION = "crypto_lab_michi-v10";   // core.js の APP_VERSION と同じにする
const FILES = ["./", "index.html", "claude_models.js", "core.js", "app.js", "style.css", "routes.css", "manifest.webmanifest", "icon.svg", "icon-maskable.svg"];

// ルートのデータと本体の画面は FILES に無いので、前の版の取り置きにある住所を新しく取り直して入れる（前の取り置きは activate で消すため、
// 更新のすぐあとにつながらない所で開くと「データを読めませんでした」になった。#201）。取れなければ前の中身を写す。どちらも駄目でも入れ替えは止めない
async function carryData(c) {
  for (const k of await caches.keys()) {
    if (!k.startsWith("crypto_lab_michi-") || k === VERSION) continue;
    const old = await caches.open(k);
    const reqs = (await old.keys()).filter((r) => /\/(data|src)\/[^/]+$/.test(new URL(r.url).pathname));
    await Promise.all(reqs.map(async (r) => {
      const now = await fetch(r.url, { cache: "reload" }).catch(() => null);
      const res = now && now.ok ? now : await old.match(r);
      if (res) await c.put(r.url, res);
    }));
  }
}

self.addEventListener("install", (e) => {
  // 取り置きに入れるファイルは、HTTP の取り置きを通さずにネットから取る（古い中身のまま新しい版の取り置きができるのを防ぐ）
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))).then(() => carryData(c).catch(() => {}))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("crypto_lab_michi-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.searchParams.has("fresh")) return;   // 「最新か確かめる」の読み出しは取り置きを通さない
  e.respondWith(
    caches.open(VERSION).then((c) =>
      c.match(req, { ignoreSearch: true }).then((hit) => {
        const fresh = fetch(req)
          .then((res) => { if (res.ok) c.put(req, res.clone()); return res; })
          // つながらないとき: 取り置きがあればそれを返す。ページを開くときだけ index.html で代える（データのファイルを index.html で代えない）
          .catch(() => hit || (req.mode === "navigate" ? c.match("index.html") : Response.error()));
        if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
        return fresh;
      })
    )
  );
});
