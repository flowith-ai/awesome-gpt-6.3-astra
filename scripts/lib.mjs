// Shared by every script. No dependencies: Node 20+ only.
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const DATA = path.join(ROOT, 'data/projects.json');

// Every link back to Flowith carries these, plus utm_content = the project id (or the spot on the page).
export const UTM = { utm_source: 'github', utm_medium: 'awesome', utm_campaign: 'awesome-gpt-6-3-astra' };
export const BAR = { views: 200, likes: 10 };

export const loadData = () => JSON.parse(fs.readFileSync(DATA, 'utf8'));
export const saveData = (d) => fs.writeFileSync(DATA, JSON.stringify(d, null, 2) + '\n');
export const postId = (url) => String(url).match(/status\/(\d+)/)?.[1];
export const categoryOf = (data, id) => data.categories.find((c) => c.id === id);

export function flowithUrl(pathname, content) {
  const u = new URL(pathname, 'https://flowith.io');
  for (const [k, v] of Object.entries(UTM)) u.searchParams.set(k, v);
  if (content) u.searchParams.set('utm_content', content);
  return u.toString();
}

// Where a project sends people on Flowith (see CONTRIBUTING.md, "Links back to Flowith"), or nowhere. own and alike
// are kept for the data (our remake, the community works the board pairs with it); only best is shown on a card.
export function flowithLinks(p, data) {
  const f = p.flowith || {};
  const out = { own: null, alike: [] };
  const own = f.remake?.status === 'done' ? f.remake.slug : f.state === 'in' ? f.slug : null;
  const title = (s) => data.community?.[s]?.title;
  if (own) out.own = { slug: own, url: flowithUrl(`/community/${own}`, p.id), title: title(own) };
  // Only public community works we checked (data.community): a link never lands on a page that is gone.
  out.alike = (f.alike || []).filter((s) => s !== own && data.community?.[s]).map((s) => ({ slug: s, url: flowithUrl(`/community/${s}`, p.id), title: title(s) }));
  // The one link a card shows (Break Du, 12-14): the work's own page on Flowith's Trending on X board, and only while
  // it is on the board (data.board.live, read by refresh.mjs; check-links fails a board link that is off the board).
  // Not a paired community work: that sent people to a different case. The rest of the list reaches Flowith through
  // the README's top and bottom.
  out.board = (data.board?.live || []).includes(p.id) ? { url: flowithUrl(`/community/x/${p.id}`, p.id) } : null;
  out.best = out.board ? { kind: 'board', ...out.board } : null;
  return out;
}

// Resources (docs, style libraries, code, tools, guides, benchmarks, reading) have their own bar:
// what people save or star, since a resource is something you use rather than watch.
export const RBAR = { stars: 50, bookmarks: 200, likes: 500 };
// Quotes from other people's text (evidence, prompts) stay short: at most this many words.
export const QUOTE_WORDS = 25;
export const words = (s) => {
  const t = String(s || '').trim();
  const cjk = (t.match(/[぀-ヿ㐀-鿿가-힯]/g) || []).length;
  return t.replace(/[぀-ヿ㐀-鿿가-힯]/g, ' ').split(/\s+/).filter(Boolean).length + Math.ceil(cjk / 2);
};

// Where a resource sends people on Flowith: its own target if set, else its category's.
export function resourceUse(r, data) {
  const cat = (data.resourceCategories || []).find((c) => c.id === r.category) || {};
  const use = r.flowith?.path ? r.flowith : cat.use || { path: '/' };
  return { url: flowithUrl(use.path, r.id), en: use.en, zh: use.zh };
}

// Turn a post's text into a short quote: no t.co links, one line, cut on a word.
export function excerpt(text, max) {
  const clean = String(text || '').replace(/https?:\/\/t\.co\/\S+/g, '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  // Never end on half of an emoji: a lone surrogate is not valid text, and JSON readers such as jq reject it.
  const cut = clean.slice(0, max - 1).replace(/[\uD800-\uDBFF]$/, '');
  const at = Math.max(cut.lastIndexOf(' '), cut.lastIndexOf('，'), cut.lastIndexOf('。'));
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,.;:，。、]+$/, '') + '…';
}
export function firstSentence(text, max) {
  const clean = String(text || '').replace(/https?:\/\/t\.co\/\S+/g, '').replace(/\s+/g, ' ').trim();
  const m = clean.match(/^(.{12,}?[.!?。！？])(\s|$)/);
  return excerpt(m ? m[1] : clean, max);
}

// A collected summary looks like 「GPT-6.3 Astra 3D/物理仿真案例（使用Blender；对比Opus 5.6；耗时/成本：12分钟，$4.20）：「…」」.
// Only the part in brackets says something the post's own quote does not; turn it into fields, keeping a tool,
// a compared model or "one shot" only when the post's own text names it. Times and costs are not kept: in
// comparison posts they were often the other model's, or a plan's price; the quote shows them in context.
export function fromSummary(summary, text) {
  const out = { tools: [], vs: [], authorSays: [], dropped: [] };
  const m = String(summary || '').match(/^(?:@\S+\s*的\s*)?GPT-6\.3 Astra .+?案例(?:（(.+?)）)?：「/);
  const flat = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  const raw = String(text || ''), body = flat(raw);
  // "Claude Fable" is often just "Fable 5.2"; "GPT-6.2" is often "6.2 Astra".
  const says = (s) => body.includes(flat(s))
    || (/^claude /i.test(s) && body.includes(flat(s.replace(/^claude /i, ''))))
    || (/^GPT-\d+\.\d+$/i.test(s) && new RegExp(`(^|[^\\d.])${s.slice(4).replace('.', '\\.')}(?![\\d])`).test(raw));
  const named = (list, into, tag) => {
    for (const s of list.split('/').map((x) => x.trim()).filter(Boolean)) {
      if (says(s)) into.push(s); else out.dropped.push(`${tag} (${s})`);
    }
  };
  for (const tag of (m?.[1] || '').split('；').filter(Boolean)) {
    let t;
    if ((t = tag.match(/^使用(.+)$/))) named(t[1], out.tools, tag);
    else if ((t = tag.match(/^对比(.+)$/))) named(t[1], out.vs, tag);
    else if (tag === '一次性生成' && /one[\s-]?shot|一次直出|一次生成|一次做|ワンショット|一発/i.test(raw)) out.authorSays.push({ en: 'Made in one go', zh: '一次做成' });
    else out.dropped.push(tag);
  }
  return out;
}

export const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36';
export const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

// One retry (more if asked) on a network error or a 5xx/429; never throws (status 0 = could not connect).
export async function getJson(url, tries = 2) {
  let last = { status: 0, body: null };
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      let body = null;
      try { body = await r.json(); } catch { /* not JSON */ }
      last = { status: r.status, body };
      if (r.status < 500 && r.status !== 429) return last;
    } catch (e) { last = { status: 0, body: null, error: e.message }; }
    await sleep(1500 * (i + 1));
  }
  return last;
}

// Does a URL answer? HEAD first, then a ranged GET for servers that refuse HEAD.
export async function opens(url) {
  for (const method of ['HEAD', 'GET']) {
    try {
      const r = await fetch(url, { method, headers: { 'User-Agent': UA, ...(method === 'GET' ? { Range: 'bytes=0-1023' } : {}) }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (r.body) r.body.cancel().catch(() => {});
      if (r.status < 400) return true;
      if (method === 'GET') return `HTTP ${r.status}`;
    } catch (e) { if (method === 'GET') return e.message; }
  }
  return 'no answer';
}

// Run fn over items, a few at a time, with a pause between starts (to stay under rate limits).
export async function pool(items, n, gapMs, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
      if (gapMs) await sleep(gapMs);
    }
  }));
  return out;
}

// What X says about a post right now, through the public fxtwitter API (no sign-in).
// cover: the thumbnail of the video the data already names (matched by its media id), else the first video's.
export async function xPost(url, { mp4 } = {}) {
  const id = postId(url) || url;
  const { status, body } = await getJson(`https://api.fxtwitter.com/status/${id}`, 3);
  const t = body?.tweet;
  if (status !== 200 || !t) return { id, error: status || 'no answer' };
  const vids = [...(t.media?.videos || []), ...(t.quote?.media?.videos || [])];
  const want = String(mp4 || '').match(/_video\/(\d+)\//)?.[1];
  const v = vids.find((x) => want && String(x.url || '').includes(`/${want}/`)) || vids[0];
  const best = v ? [...(v.formats || [])].filter((f) => f.container === 'mp4').sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0]?.url || v.url : null;
  return {
    id,
    url: `https://x.com/${t.author.screen_name}/status/${id}`,
    handle: '@' + t.author.screen_name,
    name: t.author.name,
    bio: t.author.description || '',
    posted: new Date(t.created_timestamp * 1000).toISOString().replace('.000Z', 'Z'),
    views: t.views ?? null, likes: t.likes, reposts: t.retweets, replies: t.replies,
    video: v ? { seconds: Math.round(v.duration * 10) / 10, width: v.width, height: v.height } : null,
    cover: v?.thumbnail_url || t.media?.photos?.[0]?.url || null,
    mp4: best ? best.replace(/\?tag=\d+$/, '') : null,
    text: t.text,
  };
}

// ---------- wording, depth and stacks (shared by build, lint, import and refresh) ----------

// Whose words a project's title and description are. Curated entries and rewritten ones (wording: 'ours') are ours:
// a plain description in English and Chinese. Anything else is a short excerpt of the author's post, shown in quotes,
// until someone rewrites it.
export const ours = (p) => p.source === 'curated' || p.wording === 'ours';

// Cut a quote to at most n words (CJK characters count half a word, as words() does), on whole characters, with an
// ellipsis where text was cut. around: a pattern the quote must keep (the "6.3" in a proof).
export function quoteWords(text, n = QUOTE_WORDS, around = null) {
  const clean = String(text || '').replace(/https?:\/\/t\.co\/\S+/g, '').replace(/\s+/g, ' ').trim();
  if (words(clean) <= n) return clean;
  const chars = [...clean];
  const hit = around ? clean.search(around) : 0;
  let at = hit > 0 ? [...clean.slice(0, hit)].length : 0;
  let a = at, b = at;
  // Grow a window around the match, a character at a time, right first, while it stays within n words.
  for (let grew = true; grew;) {
    grew = false;
    if (b < chars.length && words(chars.slice(a, b + 1).join('')) <= n) { b++; grew = true; }
    if (a > 0 && words(chars.slice(a - 1, b).join('')) <= n) { a--; grew = true; }
  }
  // Don't end or start in the middle of a Latin word.
  const latin = (c) => /[A-Za-z0-9'’]/.test(c || '');
  while (b < chars.length && b > at + 1 && latin(chars[b]) && latin(chars[b - 1])) b--;
  while (a > 0 && a < at && latin(chars[a - 1]) && latin(chars[a])) a++;
  const build = (x, y) => {
    let s = chars.slice(x, y).join('').trim().replace(/[\uD800-\uDBFF]$/, '');
    if (x > 0) s = '…' + s.replace(/^[\s,.;:，。、]+/, '');
    if (y < chars.length) s = s.replace(/[\s,.;:，。、]+$/, '') + '…';
    return s;
  };
  // An ellipsis next to a CJK character counts as a word of its own: shrink until the quote with them fits.
  while (words(build(a, b)) > n && b > at + 1) b--;
  while (words(build(a, b)) > n && a < at) a++;
  return build(a, b);
}

// The author's own sentence that says 6.3, cut to a short quote.
export function proofQuote(text) {
  const clean = String(text || '').replace(/https?:\/\/t\.co\/\S+/g, '').replace(/\s+/g, ' ').trim();
  // A Latin full stop ends a sentence only before a space (the one in "6.3" does not); a CJK one always does.
  const parts = clean.split(/(?<=[.!?])\s+|(?<=[。！？])\s*/);
  const VERSION = /(^|[^\d.])6\.3([^\d]|$)/;
  return quoteWords(parts.find((s) => VERSION.test(s)) || clean, QUOTE_WORDS, /6\.3/);
}

// Tools a post names in its own text, as canonical names. Only names that can't be ordinary words: "Unity", "Rust"
// and "Unreal" count only with a capital, and nothing is guessed from what a video looks like.
const TOOL_WORDS = [
  ['Three.js', /\bthree\.?js\b|react[- ]three[- ]fiber/i], ['WebGPU', /\bwebgpu\b/i], ['WebGL', /\bwebgl\b/i],
  ['GLSL', /\bglsl\b/i], ['Shadertoy', /\bshadertoy\b/i], ['Blender', /\bblender\b/i],
  ['Unreal Engine', /\bUnreal\b|\bUE5\b/], ['Unity', /\bUnity\b/], ['Godot', /\bgodot\b/i],
  ['C++', /(^|[^A-Za-z])C\+\+/], ['Rust', /\bRust\b/], ['Zig', /\bZig\b/], ['Python', /\bpython\b/i], ['Pygame', /\bpygame\b/i],
  ['p5.js', /\bp5\.?js\b/i], ['Remotion', /\bremotion\b/i], ['FFmpeg', /\bffmpeg\b/i], ['Manim', /\bmanim\b/i],
  ['HyperFrames', /\bhyperframes\b/i], ['SVG', /\bsvg\b/i], ['SwiftUI', /\bswiftui\b/i], ['Codex', /\bcodex\b/i],
  ['Suno', /\bsuno\b/i], ['Nano Banana', /nano ?banana/i], ['Seedance', /\bseedance\b/i], ['Seedream', /\bseedream\b/i],
  ['ElevenLabs', /\beleven ?labs\b/i], ['Higgsfield', /\bhiggsfield\b/i], ['Midjourney', /\bmidjourney\b/i],
  ['Kling', /\bkling\b/i], ['Veo', /\bveo ?\d/i], ['GPT Image', /\bgpt[- ]?image\b/i], ['Tripo', /\btripo\b/i], ['Meshy', /\bmeshy\b/i],
];
export function toolsInText(text, have = []) {
  const known = have.map((t) => t.toLowerCase().replace(/[^a-z0-9+]/g, ''));
  const out = [];
  for (const [name, re] of TOOL_WORDS) {
    if (!re.test(String(text || ''))) continue;
    const k = name.toLowerCase().replace(/[^a-z0-9+]/g, '');
    if (known.some((h) => h.includes(k) || k.includes(h))) continue;
    out.push(name);
    known.push(k);
  }
  return out;
}

// Stacks: the tools a work names, grouped the way a builder looks for them. build.mjs makes a page for each stack
// that has enough works. A work is in a stack when one of its tools matches.
export const STACKS = [
  { id: 'threejs', icon: '🧊', en: 'Three.js', zh: 'Three.js', re: /three\.?js|react three fiber|\br3f\b/i },
  { id: 'blender', icon: '🟠', en: 'Blender', zh: 'Blender', re: /blender|\bcycles\b|\beevee\b/i },
  { id: 'gpu', icon: '🎛️', en: 'WebGL, WebGPU and shaders', zh: 'WebGL、WebGPU 和 Shader', re: /webgl|webgpu|\bglsl\b|\bhlsl\b|\bwgsl\b|shader|\bmetal\b|opengl|moderngl/i },
  { id: 'engines', icon: '🕹️', en: 'Game engines (Unreal, Unity, Godot)', zh: '游戏引擎（Unreal、Unity、Godot）', re: /unreal|\bunity\b|godot/i },
  { id: 'native', icon: '⚙️', en: 'C++, Rust and other native code', zh: 'C++、Rust 等原生代码', re: /^c\+\+$|^c$|\brust\b|\bzig\b|assembly|\bcuda\b|\bswift(ui)?\b/i },
  { id: 'python', icon: '🐍', en: 'Python', zh: 'Python', re: /python|numpy|pygame|opencv/i },
  { id: 'code-video', icon: '🎞️', en: 'Video made in code (FFmpeg, Remotion, Manim)', zh: '用代码做视频（FFmpeg、Remotion、Manim）', re: /ffmpeg|remotion|manim|hyperframes|motion canvas/i },
  { id: 'web', icon: '🌐', en: 'HTML, SVG and p5.js', zh: 'HTML、SVG 和 p5.js', re: /^html|\bsvg\b|p5\.?js|\bcss\b|react(?! three)|next\.js|tailwind/i },
  { id: 'media-ai', icon: '🎨', en: 'With AI image, video, 3D or music models', zh: '配合 AI 生图、视频、3D 或音乐模型', re: /suno|udio|ace music|elevenlabs|nano banana|midjourney|gpt image|seedream|flux|imagen|stable diffusion|comfyui|higgsfield|seedance|kling|veo|sora|runway|hailuo|luma|pika|happywan|google flow|tripo|meshy/i },
  { id: 'codex', icon: '💻', en: 'Made in Codex', zh: '在 Codex 里做的', re: /^codex/i },
];
export const stacksOf = (p) => STACKS.filter((s) => (p.tools || []).some((t) => s.re.test(t))).map((s) => s.id);

// What a work gives someone who wants to make one like it, best first. recipe: our step-by-step reference; code: the
// author's repository; demo: a live page to open; prompt: the author's prompt; notes: the author said how (tools,
// time, settings). A link to OpenAI's own pages or to a video is not a demo.
export function sharesOf(p, hasRecipe = false) {
  const out = [];
  const live = (p.links || []).filter((l) => !/youtube\.com|youtu\.be|\/\/([^/]*\.)?openai\.com\//.test(l.url) && !(p.flagNotes || []).some((n) => n.startsWith(`${l.url} (`)));
  if (hasRecipe) out.push('recipe');
  if (live.some((l) => /github\.com|gitlab\.com|huggingface\.co|codepen\.io|codesandbox\.io/.test(l.url) || l.label?.en === 'Code')) out.push('code');
  if (live.some((l) => !/github\.com|gitlab\.com/.test(l.url) && l.label?.en !== 'Code')) out.push('demo');
  if (p.prompt) out.push('prompt');
  if ((p.authorSays || []).length || (p.tools || []).length) out.push('notes');
  return out;
}
