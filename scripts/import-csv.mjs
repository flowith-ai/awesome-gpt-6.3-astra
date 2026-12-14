// Merge a collected list of posts (CSV) into data/projects.json. The CSV itself stays out of the repo.
//   node scripts/import-csv.mjs <cases.csv> [--source dk-1212] [--added 2026-12-12]
// Columns: rank, category, author_name, author_handle, author_url, tweet_url, video_url, code_repo_url,
//          demo_or_other_url, likes, retweets, replies, views, created_at_cst, summary_zh, tweet_text
// - A post already in the data (same status id) keeps everything it has; the CSV only fills what is missing
//   (category, rank, mp4, code and demo links).
// - New posts get a short quote of the author's own words (at most 25 words) as their title and text in both
//   languages, shown in quotes until someone rewrites them in our words (wording: "ours"; see CONTRIBUTING.md). Tools
//   the post's own text names (Three.js, Blender, Suno…) are added to tools (lib.mjs toolsInText). From
//   summary_zh only the bracketed tags are kept: tools, models compared, and the author's own time and cost
//   (dropped when the number is not in the post). Run node scripts/refresh.mjs next to set flags.
// Then run node scripts/refresh.mjs for numbers, covers and exact times.
import fs from 'node:fs';
import { loadData, saveData, postId, firstSentence, fromSummary, proofQuote, quoteWords, toolsInText, QUOTE_WORDS } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const file = args.find((a) => a.endsWith('.csv'));
if (!file) { console.error('usage: node scripts/import-csv.mjs <cases.csv> [--source id] [--added YYYY-MM-DD]'); process.exit(2); }
const SOURCE = opt('--source', 'dk-1212');
const ADDED = opt('--added', '2026-12-12');

function parseCsv(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (ch === '"') q = false; else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.length > 1);
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

const cstToUtc = (s) => new Date(s.replace(' ', 'T') + ':00+08:00').toISOString().replace('.000Z', 'Z');
const num = (s) => (s === '' ? null : Number(String(s).replace(/,/g, '')));
const kebab = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const link = (en, zh, url) => ({ label: { en, zh }, url });

const data = loadData();
const rows = parseCsv(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
const byCsvName = new Map(data.categories.map((c) => [c.csv, c.id]));
const byPost = new Map(data.projects.map((p) => [postId(p.x.url), p]));
const taken = new Set(data.projects.map((p) => p.id));
let added = 0, merged = 0;
const droppedTags = [];
const unknownCats = new Set();

for (const r of rows) {
  const pid = postId(r.tweet_url);
  const category = byCsvName.get(r.category);
  if (!category) { unknownCats.add(r.category); continue; }
  const linksOf = (cell, en, zh) => cell.split('|').map((u) => u.trim()).filter(Boolean).map((u) => (
    /github\.com/.test(u) ? link('Code', '代码', u) : /youtube\.com|youtu\.be/.test(u) ? link('YouTube', 'YouTube', u) : link(en, zh, u)));
  const extra = [...linksOf(r.code_repo_url, 'Code', '代码'), ...linksOf(r.demo_or_other_url, 'Demo', '演示')];
  const old = byPost.get(pid);
  if (old) {
    old.category = category;
    old.rank = Number(r.rank);
    old.media = { cover: old.media?.cover ?? null, mp4: old.media?.mp4 || r.video_url || null };
    for (const l of extra) if (!old.links.some((x) => x.url === l.url)) old.links.push(l);
    old.flags ??= [];
    merged++;
    continue;
  }
  const handle = r.author_handle.replace(/^@/, '');
  let id = `${kebab(handle)}-${pid.slice(-6)}`;
  while (taken.has(id)) id += '-x';
  taken.add(id);
  const posted = cstToUtc(r.created_at_cst);
  const tags = fromSummary(r.summary_zh, r.tweet_text);
  if (tags.dropped.length) droppedTags.push(`${id}: ${tags.dropped.join('；')}`);
  const views = num(r.views), likes = num(r.likes);
  const p = {
    id, category, rank: Number(r.rank), added: ADDED, source: SOURCE,
    x: { url: `https://x.com/${handle}/status/${pid}`, handle: '@' + handle, name: r.author_name || handle, posted },
    stats: { views, likes, reposts: num(r.retweets), replies: num(r.replies), at: null, from: SOURCE },
    video: null,
    media: { cover: null, mp4: r.video_url || null },
    // The sentence that says 6.3, so the proof is the author's own words; everything quoted stays short.
    proof: proofQuote(r.tweet_text),
    title: { en: quoteWords(firstSentence(r.tweet_text, 90), QUOTE_WORDS), zh: quoteWords(firstSentence(r.tweet_text, 90), QUOTE_WORDS) },
    what: { en: quoteWords(r.tweet_text, QUOTE_WORDS), zh: quoteWords(r.tweet_text, QUOTE_WORDS) },
    tools: [...tags.tools, ...toolsInText(r.tweet_text, tags.tools)], vs: tags.vs, authorSays: tags.authorSays, links: extra, related: [],
    flowith: { state: 'idea', alike: [] },
    board: { export: false },
    flags: [],
    caveats: '',
  };
  data.projects.push(p);
  added++;
}

// Curated projects the CSV does not have: give them a category from their old type and a rank by likes.
const TYPE_TO_CATEGORY = { '3d': '3d', video: 'av', game: 'games', explainer: 'av', demo: 'visuals', more: 'more' };
const csvLikes = rows.map((r) => num(r.likes) || 0);
for (const p of data.projects) {
  if (p.type) { p.category ??= TYPE_TO_CATEGORY[p.type] || 'more'; delete p.type; }
  if (p.rank == null) p.rank = csvLikes.filter((l) => l > (p.stats.likes || 0)).length + 0.5;
  p.source ??= 'curated';
  p.flags ??= [];
  p.media ??= { cover: null, mp4: null };
}
data.projects.sort((a, b) => a.rank - b.rank);
saveData(data);
if (droppedTags.length) console.log(`tags not kept (not in the post's text):\n  ${droppedTags.join('\n  ')}`);
console.log(`import: ${rows.length} rows, ${added} new, ${merged} merged into existing; ${data.projects.length} projects now`);
if (unknownCats.size) { console.error(`unknown categories (add them to data.categories): ${[...unknownCats].join(', ')}`); process.exitCode = 1; }
