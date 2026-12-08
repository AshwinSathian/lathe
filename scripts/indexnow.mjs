// Tells IndexNow search engines (Bing, which also feeds ChatGPT and Copilot search, plus Yandex, Seznam and Naver) that pages changed.
// Run after a deploy. The key file in public proves the site owns the request.
import { readFileSync } from "node:fs";
const KEY = "e5434b36219186fcbe23e608de6e46f2", HOST = "lathe.ashwinsathian.com"; // gitleaks:allow The key is public: it is served at /<key>.txt for verification.
const urlList = [...readFileSync("dist/sitemap-0.xml", "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const res = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList }) });
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urlList.length} URLs`);
if (!res.ok && res.status !== 202) process.exit(1);
