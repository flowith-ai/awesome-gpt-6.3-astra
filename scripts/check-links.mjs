// Open every link and picture in the READMEs, resources, changelog, category pages and CONTRIBUTING.md and say
// which ones fail.
//   node scripts/check-links.mjs              everything (about 3 minutes: X posts are read a few at a time)
//   node scripts/check-links.mjs --x 40       only 40 X posts, picked at random, when X is rate-limiting
// Rules on top of "it opens":
//   - every flowith.io link carries utm_source=github, utm_medium=awesome, utm_campaign=awesome-gpt-6-3-astra
//   - /community/<slug> must be a public community work (checked through the community API, since the page
//     itself is an app shell that answers 200 for anything)
//   - /community/x/<id> must be on the Trending on X board right now (the page goes blank once it drops off)
//   - x.com status links must exist and belong to the account in the link (checked through fxtwitter; x.com
//     refuses scripts); a profile link counts once one of that account's posts is confirmed
//   - covers (pbs.twimg.com) and videos (video.twimg.com) must answer
//   - #anchors and repo-relative files (and their #anchors) must exist
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, UTM, getJson, opens, pool } from './lib.mjs';

const args = process.argv.slice(2);
const xSample = args.includes('--x') ? Number(args[args.indexOf('--x') + 1]) : Infinity;
const EDGE = process.env.FLOWITH_EDGE || 'https://edge.flowith.io';
const FILES = ['README.md', 'README.zh-CN.md', 'RESOURCES.md', 'RESOURCES.zh-CN.md', 'INSIGHTS.md', 'INSIGHTS.zh-CN.md', 'CHANGELOG.md', 'CONTRIBUTING.md',
  'AGENTS.md', 'llms.txt', 'skills/gpt-6-3-astra-cases/SKILL.md',
  ...fs.readdirSync(path.join(ROOT, 'cases')).filter((f) => f.endsWith('.md')).sort().map((f) => `cases/${f}`),
  ...(fs.existsSync(path.join(ROOT, 'skills/gpt-6-3-astra-cases/recipes')) ? fs.readdirSync(path.join(ROOT, 'skills/gpt-6-3-astra-cases/recipes')).filter((f) => f.endsWith('.md')).sort().map((f) => `skills/gpt-6-3-astra-cases/recipes/${f}`) : [])];

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const texts = Object.fromEntries(FILES.map((f) => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]));
const anchorsOf = (file) => {
  const t = texts[file] ?? (fs.existsSync(path.join(ROOT, file)) ? fs.readFileSync(path.join(ROOT, file), 'utf8') : '');
  const ids = [...t.matchAll(/<a id="([^"]+)"><\/a>/g)].map((m) => m[1]);
  // GitHub also anchors every heading
  for (const m of t.matchAll(/^#+\s+(.+)$/gm)) ids.push(m[1].trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-'));
  return new Set(ids);
};

// Every (file, url) pair; each url is checked once.
const where = new Map();
for (const [file, text] of Object.entries(texts)) {
  const found = [...text.matchAll(/\]\(([^)\s]+)\)/g), ...text.matchAll(/\s(?:href|src)="([^"]+)"/g)].map((m) => decode(m[1]));
  for (const raw of found) {
    // GitHub-hosted forms and pages of this repo are checked by GitHub itself; skip them while it is private.
    if (raw.startsWith('https://github.com/flowith-ai/awesome-gpt-6.3-astra')) continue;
    // Raw files of this repo (llms.txt points at them) are checked as the local files they will be once pushed.
    const RAWP = 'https://raw.githubusercontent.com/flowith-ai/awesome-gpt-6.3-astra/main/';
    let key = raw.startsWith(RAWP) ? `local:${raw.slice(RAWP.length)}#` : raw;
    if (!/^https?:/.test(raw) && !key.startsWith('local:')) {
      const [rel, hash] = raw.split('#');
      key = `local:${rel ? path.posix.normalize(path.posix.join(path.posix.dirname(file), rel)) : file}#${hash ?? ''}`;
    }
    if (!where.has(key)) where.set(key, new Set());
    where.get(key).add(file);
  }
}

const fails = [];
const fail = (url, why) => fails.push(`${url} → ${why}  (in ${[...where.get(url)].slice(0, 3).join(', ')}${where.get(url).size > 3 ? ', …' : ''})`);
const urls = [...where.keys()];
const kind = (u) => {
  if (u.startsWith('local:')) return 'local';
  const h = new URL(u).hostname;
  if (h === 'flowith.io') return 'flowith';
  if (h === 'x.com') return /\/status\/\d+/.test(u) ? 'post' : 'profile';
  if (/^(pbs|video)\.twimg\.com$/.test(h)) return 'media';
  return 'web';
};
const groups = {};
for (const u of urls) (groups[kind(u)] ??= []).push(u);

// local files and anchors
for (const u of groups.local || []) {
  const [file, hash] = u.slice(6).split('#');
  if (!fs.existsSync(path.join(ROOT, file))) fail(u, 'no such file');
  else if (hash && !anchorsOf(file).has(hash)) fail(u, 'no such anchor');
}

// flowith.io
const FLOWITH_PAGES = [/^\/$/, /^\/blank$/, /^\/community$/, /^\/community\/[a-z0-9-]+$/, /^\/community\/x\/[a-z0-9-]+$/, /^\/canvas\/claude-code\/?$/, /^\/agent$/, /^\/skills$/];
let board;
const slugs = new Map();
await pool(groups.flowith || [], 4, 0, async (url) => {
  const u = new URL(url);
  for (const [k, v] of Object.entries(UTM)) if (u.searchParams.get(k) !== v) fail(url, `missing ${k}=${v}`);
  if (!u.searchParams.get('utm_content')) fail(url, 'missing utm_content');
  // The Flowith app sends any path it does not have (such as /models) to /blank, so only these are allowed.
  if (!FLOWITH_PAGES.some((re) => re.test(u.pathname))) fail(url, 'not a page Flowith has (unknown paths land on /blank)');
  const m = u.pathname.match(/^\/community\/(x\/)?([^/]+)$/);
  if (m && m[1]) {
    board ??= (await getJson(`${EDGE}/hub/remix`)).body?.trends?.items?.map((i) => i.id) || [];
    if (!board.includes(m[2])) fail(url, 'not on the Trending on X board now');
  } else if (m) {
    if (!slugs.has(m[2])) slugs.set(m[2], getJson(`${EDGE}/hub/projects/${m[2]}`));
    const r = await slugs.get(m[2]);
    if (r.status !== 200 || r.body?.project?.visibility !== 'public') fail(url, `community work not found (${r.status})`);
  } else { const ok = await opens(url); if (ok !== true) fail(url, ok); }
});

// X posts: all of them, or a random sample
const posts = groups.post || [];
const picked = xSample >= posts.length ? posts : [...posts].sort(() => Math.random() - 0.5).slice(0, xSample);
const authors = new Set();
const allAuthors = new Set(posts.map((u) => new URL(u).pathname.split('/')[1].toLowerCase()));
await pool(picked, 3, 350, async (url) => {
  const [, user, , id] = new URL(url).pathname.split('/');
  const r = await getJson(`https://api.fxtwitter.com/status/${id}`, 3);
  if (r.status !== 200 || !r.body?.tweet) fail(url, `post not found (${r.status})`);
  else if (r.body.tweet.author.screen_name.toLowerCase() !== user.toLowerCase()) fail(url, 'post belongs to another account');
  else authors.add(user.toLowerCase());
});
let profilesSkipped = 0;
for (const url of groups.profile || []) {
  const user = new URL(url).pathname.split('/')[1].toLowerCase();
  if (authors.has(user)) continue;
  if (picked !== posts && allAuthors.has(user)) { profilesSkipped++; continue; } // their posts were not in the sample
  const r = await getJson(`https://api.fxtwitter.com/${user}`);
  if (r.status !== 200 || !r.body?.user) fail(url, `account not confirmed (no post of theirs checked; profile lookup ${r.status})`);
}

// covers, videos and everything else
await pool([...(groups.media || []), ...(groups.web || [])], 8, 0, async (url) => {
  const ok = await opens(url);
  if (ok !== true) fail(url, ok);
});

if (fails.length) console.error(fails.map((f) => '✗ ' + f).join('\n'));
const count = Object.entries(groups).map(([k, v]) => `${k} ${k === 'post' && picked !== posts ? `${picked.length}/${v.length}` : v.length}`).join(', ');
console.log(`links: ${urls.length} checked across ${FILES.length} files (${count}${profilesSkipped ? `; ${profilesSkipped} profiles not sampled` : ''}), ${fails.length} failed`);
process.exit(fails.length ? 1 : 0);
