// Every rule for a project lives here as code, so CONTRIBUTING.md cannot drift from what is enforced.
//   node scripts/lint.mjs              check data/projects.json and assets/
//   node scripts/lint.mjs --selftest   every file in tests/bad/ and tests/bad-resources/ must break the rule its
//                                      name starts with; tests/good/ and tests/good-resources/ must pass
// The entry rules (release, bar) may be waived only by a flag on the project, so an exception is always
// visible in the data and in reports; refresh.mjs sets those flags.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, BAR, RBAR, QUOTE_WORDS, words, loadData, ours } from './lib.mjs';

// Words we do not use in our own titles, hooks and descriptions. Quotes from authors are not checked.
const HYPE = ['insane', 'mind-blowing', 'mind blowing', 'jaw-dropping', 'game-changer', 'game changer', 'revolutionary', 'unbelievable', 'unreal', 'groundbreaking', 'next-level', 'epic',
  '炸裂', '震撼', '颠覆', '史诗级', '王炸', '封神', '吊打', '逆天', '杀疯', '天花板', '绝绝子', 'yyds'];
const FLAGS = new Set(['pre-release', 'below-bar', 'post-unavailable', 'stats-unverified', 'link-broken', 'needs-review']);
const https = (u) => typeof u === 'string' && /^https:\/\/\S+$/.test(u);
const iso = (s) => typeof s === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?Z$/.test(s) && !Number.isNaN(Date.parse(s));
const both = (o) => o && typeof o.en === 'string' && o.en.trim() && typeof o.zh === 'string' && o.zh.trim();

export function lintProject(p, ctx) {
  const errs = [];
  const err = (rule, msg) => errs.push({ rule, msg: `${p?.id || '?'}: ${msg}` });
  if (!p || typeof p !== 'object') { err('parse', 'not an object'); return errs; }
  const flags = new Set(Array.isArray(p.flags) ? p.flags : []);
  if (!Array.isArray(p.flags) || p.flags.some((f) => !FLAGS.has(f))) err('flags', `flags must be a list of: ${[...FLAGS].join(', ')}`);
  if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(p.id || '')) err('id', 'id must be 3–61 lowercase letters, digits and dashes (it is also the board id)');
  if (!ctx.categories.has(p.category)) err('category', `category must be one of ${[...ctx.categories].join(', ')}`);
  if (typeof p.rank !== 'number' || !(p.rank > 0)) err('rank', 'rank (engagement order, 1 = hottest) must be a positive number');
  if (!ctx.sources[p.source]) err('source', `source must be one of ${Object.keys(ctx.sources).join(', ')}`);

  const x = p.x || {};
  const m = String(x.url || '').match(/^https:\/\/x\.com\/([A-Za-z0-9_]{1,15})\/status\/(\d+)$/);
  if (!m) err('x', 'x.url must look like https://x.com/<user>/status/<id>');
  else if ((x.handle || '').toLowerCase() !== '@' + m[1].toLowerCase()) err('x', `x.handle must be @${m[1]}`);
  if (!x.name) err('x', 'x.name (the author\'s display name) is required');
  if (!iso(x.posted)) err('x', 'x.posted must be an ISO time in UTC, like 2026-12-11T19:16:23Z');
  else if (Date.parse(x.posted) < Date.parse(ctx.release.at) && !flags.has('pre-release')) err('release', `posted before GPT-6.3 Astra was released (${ctx.release.at}) and not flagged pre-release`);

  if (!/(^|[^\d.])6\.3([^\d]|$)/.test(p.proof || '')) err('proof', 'proof must quote the post (or the author\'s reply) where it says 6.3');
  else if (words(p.proof) > QUOTE_WORDS) err('quote', `proof is a short quote of the sentence that says 6.3, at most ${QUOTE_WORDS} words (lib.mjs proofQuote cuts it)`);

  const s = p.stats || {};
  for (const k of ['views', 'likes', 'reposts']) if (!(s[k] === null && k === 'views') && (!Number.isInteger(s[k]) || s[k] < 0)) err('stats', `stats.${k} must be a whole number`);
  if (s.from === 'x') {
    if (!iso(s.at)) err('stats', 'numbers read from X need stats.at, the time they were read (ISO, UTC)');
    else if (iso(x.posted) && Date.parse(s.at) < Date.parse(x.posted)) err('stats', 'stats.at is before the post went up');
  } else if (!ctx.sources[s.from] || !flags.has('stats-unverified')) err('stats', 'numbers not read from X must name their source (stats.from) and carry the stats-unverified flag');
  if (Number.isInteger(s.likes) && (s.views ?? 0) < BAR.views && s.likes < BAR.likes && !flags.has('below-bar')) err('bar', `below the bar (${BAR.views.toLocaleString('en')} views or ${BAR.likes.toLocaleString('en')} likes) and not flagged below-bar`);

  for (const k of ['title', 'what']) if (!both(p[k])) err('text', `${k} needs both en and zh`);
  for (const k of ['title', 'what', 'proof']) for (const v of [p[k]?.en, p[k]?.zh, typeof p[k] === 'string' ? p[k] : null]) {
    if (typeof v === 'string' && !v.isWellFormed()) err('text', `${k} has half of an emoji (a lone surrogate); cut the text on whole characters`);
  }
  if (p.board?.export && !both(p.hook)) err('text', 'a project for the board needs a hook in en and zh');
  if (both(p.hook) && (p.hook.en.length > 90 || p.hook.zh.length > 40)) err('text', 'hook is a one-line card text: at most 90 characters in English, 40 in Chinese');
  if (p.note !== undefined && !both(p.note)) err('text', 'note (context such as the author\'s employer or early access) needs both en and zh');
  if (p.wording !== undefined && p.wording !== 'ours') err('text', 'wording is "ours" (title and what are our own words) or left out (they are a short quote of the post)');
  if (ours(p)) {
    // Our own words: no slogans ("Unreal" with a capital is the engine), and English that is English.
    const text = ['title', 'hook', 'what'].flatMap((k) => [p[k]?.en, p[k]?.zh]).filter(Boolean).join(' ').replace(/\bUnreal\b/g, '').toLowerCase();
    for (const w of HYPE) if (new RegExp(`(^|[^a-z])${w.replace(/[-]/g, '\\-')}([^a-z]|$)`).test(text)) err('hype', `"${w}" is a slogan word; say what it is instead`);
    for (const k of ['title', 'what']) if (/[぀-ヿ㐀-鿿가-힯]/.test(p[k]?.en || '')) err('text', `${k}.en has Chinese, Japanese or Korean characters; translate or romanize them`);
    for (const k of ['title', 'what']) if (p[k]?.zh && !/[㐀-鿿]/.test(p[k].zh)) err('text', `${k}.zh is not in Chinese`);
  } else {
    // Until someone rewrites them, title and what are the author's words: a short quote, like every other quote here.
    for (const k of ['title', 'what']) for (const v of [p[k]?.en, p[k]?.zh]) if (typeof v === 'string' && words(v) > QUOTE_WORDS) err('quote', `${k} is a quote of the post until it is rewritten (wording: "ours"), at most ${QUOTE_WORDS} words`);
  }

  if (!Array.isArray(p.tools) || p.tools.some((x) => typeof x !== 'string' || !x)) err('text', 'tools must be a list of names (empty when the author does not say)');
  if (p.vs != null && (!Array.isArray(p.vs) || p.vs.some((x) => typeof x !== 'string' || !x))) err('text', 'vs must be a list of the model names the post compares against');
  if (!Array.isArray(p.authorSays) || p.authorSays.some((c) => !both(c))) err('claims', 'authorSays is a list of {en, zh}: what the author says about their own work');
  else if (p.authorSays.some((c) => c.evidence != null && (typeof c.evidence !== 'string' || words(c.evidence) > QUOTE_WORDS))) err('quote', `authorSays evidence is the author's own words, at most ${QUOTE_WORDS} words`);
  if (flags.has('needs-review') && !both(p.reviewNote)) err('flags', 'needs-review needs a reviewNote in en and zh saying what to check');
  if (p.prompt != null && (typeof p.prompt !== 'string' || !p.prompt.trim() || words(p.prompt) > QUOTE_WORDS)) err('quote', `prompt is a short quote of the author's prompt, at most ${QUOTE_WORDS} words`);
  for (const k of ['links', 'related']) {
    if (!Array.isArray(p[k]) || p[k].some((l) => !both(l.label) || !https(l.url))) err('links', `${k} is a list of {label: {en, zh}, url: https}`);
  }
  // Other people's media is only ever referenced where X serves it, from these two fields, never copied or rehosted.
  const md = p.media || {};
  if (md.cover != null && !/^https:\/\/pbs\.twimg\.com\/\S+$/.test(md.cover)) err('media', 'media.cover must be X\'s own image address (pbs.twimg.com)');
  if (md.mp4 != null && !/^https:\/\/video\.twimg\.com\/\S+\.mp4(\?\S*)?$/.test(md.mp4)) err('media', 'media.mp4 must be X\'s own video address (video.twimg.com/….mp4)');
  const rest = JSON.stringify({ ...p, media: undefined });
  if (/(pbs|video)\.twimg\.com|r2-bucket\.flowith\.net\/community\/x\//.test(rest)) err('media', 'X media may appear only in media.cover and media.mp4; link the post anywhere else');

  const f = p.flowith || {};
  if (!['idea', 'in'].includes(f.state)) err('flowith', 'flowith.state must be idea or in');
  if (f.state === 'in' && !f.slug) err('flowith', 'flowith.state in needs the community slug');
  if (!Array.isArray(f.alike)) err('flowith', 'flowith.alike must be a list of community slugs (may be empty)');
  const rm = f.remake;
  if (rm !== undefined && !['wanted', 'planned', 'done'].includes(rm?.status)) err('remake', 'flowith.remake.status must be wanted, planned or done');
  if (rm?.status === 'done' && (!rm.slug || !/^https:\/\/github\.com\/flowith-ai\/[\w.-]+/.test(rm.repo || ''))) err('remake', 'a done remake needs its community slug and its flowith-ai repo');
  for (const slug of [f.slug, rm?.slug, ...(f.alike || [])].filter(Boolean)) {
    if (!ctx.community?.[slug]) err('community', `community work "${slug}" is not verified; run node scripts/refresh.mjs (it may not exist or not be public)`);
  }
  if (typeof p.board?.export !== 'boolean') err('board', 'board.export must be true or false');
  return errs;
}

// A resource is described in our own words; from other people's text only a short quote (evidence) is kept.
export function lintResource(r, ctx) {
  const errs = [];
  const err = (rule, msg) => errs.push({ rule, msg: `resource ${r?.id || '?'}: ${msg}` });
  if (!/^[a-z0-9][a-z0-9-]{2,60}$/.test(r.id || '')) err('id', 'id must be 3–61 lowercase letters, digits and dashes');
  if (!ctx.rcats.has(r.category)) err('category', `category must be one of ${[...ctx.rcats].join(', ')}`);
  if (!/^\d{4}-\d\d-\d\d$/.test(r.added || '')) err('id', 'added must be a date like 2026-12-12');
  for (const k of ['title', 'what', 'how']) if (!both(r[k])) err('text', `${k} needs both en and zh`);
  if (!https(r.url)) err('links', 'url must be https');
  if (!Array.isArray(r.links) || r.links.some((l) => !both(l.label) || !https(l.url))) err('links', 'links is a list of {label: {en, zh}, url: https}');
  if (!r.by?.name) err('credit', 'by.name (the author or publisher) is required');
  if (r.by?.url != null && !https(r.by.url)) err('credit', 'by.url must be https');
  if (typeof r.evidence !== 'string' || !/6\.3/.test(r.evidence)) err('proof', 'evidence must quote where it says GPT-6.3 (Astra)');
  else if (words(r.evidence) > QUOTE_WORDS) err('quote', `evidence is a quote of at most ${QUOTE_WORDS} words`);
  const ours = ['title', 'what', 'how'].flatMap((k) => [r[k]?.en, r[k]?.zh]).filter(Boolean).join(' ').toLowerCase();
  for (const w of HYPE) if (new RegExp(`(^|[^a-z])${w.replace(/[-]/g, '\\-')}([^a-z]|$)`).test(ours)) err('hype', `"${w}" is a slogan word; say what it is instead`);
  const s = r.stats || {};
  if (!['github', 'x', 'web'].includes(r.kind)) err('kind', 'kind must be github, x or web');
  if (r.kind === 'github') {
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(r.url || '')) err('links', 'a github resource links the repository itself');
    if (!('license' in r) || (r.license !== null && typeof r.license !== 'string')) err('license', 'license is the SPDX id, or null when the repository declares none');
    if (!Number.isInteger(s.stars)) err('stats', 'stats.stars is required for a repository');
    else if (s.stars < RBAR.stars && !(r.flags || []).includes('below-bar')) err('bar', `under ${RBAR.stars} stars and not flagged below-bar`);
  }
  if (r.kind === 'x') {
    if (!/^https:\/\/x\.com\/[A-Za-z0-9_]{1,15}\/status\/\d+$/.test(r.url || '')) err('links', 'an x resource links the post itself');
    if (!Number.isInteger(s.bookmarks) || !Number.isInteger(s.likes)) err('stats', 'stats.bookmarks and stats.likes are required for a post');
    else if (s.bookmarks < RBAR.bookmarks && s.likes < RBAR.likes && !(r.flags || []).includes('below-bar')) err('bar', `under ${RBAR.bookmarks} bookmarks and ${RBAR.likes} likes and not flagged below-bar`);
  }
  if (r.kind === 'web' && !r.by?.name) err('credit', 'a web resource names its publisher');
  if ((r.kind === 'github' || r.kind === 'x') && !iso(s.at)) err('stats', 'stats.at (when the numbers were read) is required');
  if (r.category === 'benchmarks' && typeof r.selfReported !== 'boolean') err('benchmark', 'a benchmark says whether the score is reported by OpenAI (selfReported)');
  if (r.flowith?.path != null && !/^\/[\w\-/]*$/.test(r.flowith.path)) err('flowith', 'flowith.path is a path on flowith.io');
  if (!Array.isArray(r.flags) || r.flags.some((f) => !FLAGS.has(f))) err('flags', `flags must be a list of: ${[...FLAGS].join(', ')}`);
  if (/(pbs|video)\.twimg\.com/.test(JSON.stringify(r))) err('media', 'resources link pages, not X media files');
  return errs;
}

function lintAssets(data) {
  const errs = [];
  const dir = path.join(ROOT, 'assets');
  if (!fs.existsSync(dir)) return errs;
  const done = new Set(data.projects.filter((p) => p.flowith?.remake?.status === 'done').map((p) => p.id));
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  for (const file of walk(dir)) {
    const rel = path.relative(dir, file);
    const [top, id] = rel.split(path.sep);
    if (top === 'brand') continue; // Flowith's own marks
    if (top !== 'remakes' || !done.has(id)) errs.push({ rule: 'media', msg: `assets/${rel}: files here may only come from our own finished remakes (assets/remakes/<id>/)` });
  }
  return errs;
}

export function lintData(data) {
  const errs = [];
  const ctx = { release: data.release, community: data.community, categories: new Set(data.categories.map((c) => c.id)), sources: data.sources || {} };
  for (const c of data.categories) {
    if (!c.id || !c.en || !c.zh || !c.icon) errs.push({ rule: 'category', msg: `category ${c.id}: needs id, icon, en and zh` });
    // A category has no Flowith default: a card links Flowith only to a work that matches it (CONTRIBUTING.md).
    if ('flowith' in c) errs.push({ rule: 'flowith', msg: `category ${c.id}: categories have no Flowith default; pair works with flowith.alike` });
  }
  const seen = new Map();
  for (const p of data.projects) {
    errs.push(...lintProject(p, ctx));
    for (const [k, v] of [['id', p.id], ['post', p.x?.url?.split('/status/')[1]]]) {
      if (!v) continue;
      if (seen.has(k + v)) errs.push({ rule: 'duplicate', msg: `${p.id}: same ${k} as ${seen.get(k + v)}` });
      else seen.set(k + v, p.id);
    }
  }
  for (const id of data.board?.live || []) if (!data.projects.some((p) => p.id === id)) errs.push({ rule: 'board', msg: `board.live has unknown id ${id}` });
  const rctx = { rcats: new Set((data.resourceCategories || []).map((c) => c.id)) };
  for (const c of data.resourceCategories || []) {
    if (!c.id || !c.en || !c.zh || !c.icon) errs.push({ rule: 'category', msg: `resource category ${c.id}: needs id, icon, en and zh` });
    if (!c.use?.path || !both(c.use)) errs.push({ rule: 'flowith', msg: `resource category ${c.id}: use needs a path and en/zh text` });
  }
  const rseen = new Set();
  for (const r of data.resources || []) {
    errs.push(...lintResource(r, rctx));
    for (const k of [r.id, r.url]) { if (rseen.has(k)) errs.push({ rule: 'duplicate', msg: `resource ${r.id}: ${k} appears twice` }); rseen.add(k); }
  }
  for (const e of data.changelog || []) {
    if (!/^\d{4}-\d\d-\d\d$/.test(e.date || '') || !both(e)) errs.push({ rule: 'changelog', msg: `changelog entries need a date and en/zh text` });
    // The short form is what the README header shows under "This week"; housekeeping entries leave it out.
    if (e.short !== undefined && !both(e.short)) errs.push({ rule: 'changelog', msg: `changelog ${e.date}: short needs en and zh` });
  }
  return errs;
}

if (process.argv.includes('--selftest')) {
  const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/context.json'), 'utf8'));
  let caught = 0, problems = 0;
  for (const f of fs.readdirSync(path.join(ROOT, 'tests/bad')).filter((n) => n.endsWith('.json'))) {
    const want = f.split('--')[0];
    const p = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/bad', f), 'utf8'));
    const got = lintData({ ...base, projects: [p] }).map((e) => e.rule);
    if (got.includes(want)) caught++; else { problems++; console.error(`selftest: ${f} should break "${want}" but got [${got.join(', ') || 'nothing'}]`); }
  }
  // Resources: tests/bad-resources/<rule>--*.json must break <rule>; tests/good-resources/ must pass.
  for (const [dir, bad] of [['bad-resources', true], ['good-resources', false]]) {
    for (const f of fs.readdirSync(path.join(ROOT, 'tests', dir)).filter((n) => n.endsWith('.json'))) {
      const r = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', dir, f), 'utf8'));
      const got = lintData({ ...base, projects: [], resources: [r] }).map((e) => e.rule);
      if (bad && got.includes(f.split('--')[0])) caught++;
      else if (!bad && !got.length) continue;
      else { problems++; console.error(`selftest: tests/${dir}/${f} ${bad ? `should break "${f.split('--')[0]}"` : 'should pass'} but got [${got.join(', ') || 'nothing'}]`); }
    }
  }
  for (const f of fs.readdirSync(path.join(ROOT, 'tests/good')).filter((n) => n.endsWith('.json'))) {
    const p = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/good', f), 'utf8'));
    const errs = lintData({ ...base, projects: [p] });
    if (errs.length) { problems++; console.error(`selftest: tests/good/${f} should pass:\n` + errs.map((e) => '  ' + e.msg).join('\n')); }
  }
  console.log(`selftest: ${caught} bad fixtures caught, ${problems} problems`);
  process.exit(problems ? 1 : 0);
}

// Recipes (skills/gpt-6-3-astra-cases/recipes/<id>.md): one per shown work, credit and post first, the four parts in
// order, short. Quotes are checked against the post when a recipe is written (it needs the post's text).
function lintRecipes(data) {
  const dir = path.join(ROOT, 'skills/gpt-6-3-astra-cases/recipes'), out = [];
  if (!fs.existsSync(dir)) return out;
  const PARTS = ['## The idea', "## What it's built with", '## How the author made it', '## Make one like it on Flowith'];
  for (const file of fs.readdirSync(dir).filter((n) => n.endsWith('.md') && n !== 'INDEX.md')) {
    const id = file.slice(0, -3), p = data.projects.find((x) => x.id === id), text = fs.readFileSync(path.join(dir, file), 'utf8');
    const err = (msg) => out.push({ rule: 'recipe', msg: `recipes/${file}: ${msg}` });
    if (!p) { err('no project with this id'); continue; }
    if ((p.flags || []).includes('needs-review')) err('its work is held back for review');
    if (!text.startsWith('# ')) err('must start with "# <title>"');
    if (!text.includes(p.x.url) || !text.toLowerCase().includes(`x.com/${p.x.handle.slice(1).toLowerCase()}`)) err('must link the original post and the author on X');
    if (!/not the author's tutorial/.test(text)) err('must say it is a reference, not the author\'s tutorial');
    let at = -1;
    for (const h of PARTS) { const i = text.indexOf(h); if (i <= at) { err(`parts missing or out of order (${h})`); break; } at = i; }
    if (text.length > 3000) err(`too long (${text.length} characters; keep it under 3,000)`);
    if (!text.isWellFormed()) err('has a broken character');
  }
  return out;
}

const data = loadData();
const errs = [...lintData(data), ...lintAssets(data), ...lintRecipes(data)];
if (errs.length) console.error(errs.slice(0, 60).map((e) => `✗ [${e.rule}] ${e.msg}`).join('\n') + (errs.length > 60 ? `\n… and ${errs.length - 60} more` : ''));
const flagged = {};
for (const p of data.projects) for (const f of p.flags || []) flagged[f] = (flagged[f] || 0) + 1;
console.log(`lint: ${data.projects.length} projects, ${(data.resources || []).length} resources, ${errs.length} problems; flagged ${JSON.stringify(flagged)}`);
process.exit(errs.length ? 1 : 0);
