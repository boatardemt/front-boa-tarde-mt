#!/usr/bin/env node
// Submits recent article URLs to IndexNow (Bing, Yandex, Seznam).
// Runs on deploy and hourly via GitHub Actions.

const HOST = 'www.boatardemt.com';
const KEY = process.env.INDEXNOW_KEY ?? 'd28a5c68565c63b60c7dfc8650599c11';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;
const API_BASE = process.env.API_BASE ?? 'https://api.boatardemt.com';
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

async function fetchRecentUrls() {
  const res = await fetch(`${API_BASE}/api/articles?limit=20&page=1`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  const json = await res.json();
  const articles = json.data ?? json.articles ?? json ?? [];
  return articles
    .filter(a => a.slug)
    .map(a => `https://${HOST}/article/${a.slug}`);
}

async function submit(urlList) {
  const body = { host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList };
  const res = await fetch(INDEXNOW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
  return res.status;
}

(async () => {
  try {
    const urls = await fetchRecentUrls();
    if (!urls.length) { console.log('No URLs to submit.'); process.exit(0); }

    const staticUrls = [
      `https://${HOST}/`,
      `https://${HOST}/all`,
      `https://${HOST}/latest`,
    ];
    const all = [...new Set([...staticUrls, ...urls])];

    console.log(`Submitting ${all.length} URLs to IndexNow…`);
    all.forEach(u => console.log(' ', u));

    const status = await submit(all);
    if (status === 200 || status === 202) {
      console.log(`IndexNow accepted (HTTP ${status})`);
    } else {
      console.error(`IndexNow returned HTTP ${status}`);
      process.exit(1);
    }
  } catch (err) {
    console.error('IndexNow submit failed:', err.message);
    process.exit(1);
  }
})();
