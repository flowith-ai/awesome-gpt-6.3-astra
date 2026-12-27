// Everything here is generated from data/projects.json. Change the data or this script, never the output.
//   node scripts/build.mjs            write README.md, README.zh-CN.md, RESOURCES[.zh-CN].md, CHANGELOG.md
//                                     and cases/<category>[.zh-CN].md
//   node scripts/build.mjs --check    fail if any of them is out of date
//   node scripts/build.mjs --batch [--ids a,b] [--out file.json]
//       print (or write) a batch for the Trending on X board's tool: the projects marked board.export
//       (or the ids given), newest post first, in the same shape the "Trending on X" board takes.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, BAR, RBAR, loadData, categoryOf, flowithLinks, flowithUrl, resourceUse, excerpt, ours, sharesOf, stacksOf, STACKS } from './lib.mjs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const data = loadData();
const TOP = 60;
// A project flagged needs-review (for example, the video may show another model's work) stays in the data
// until someone decides, but is not shown. Nor is one whose post X no longer shows (post-unavailable, set by
// refresh.mjs): there is nothing left to see or link, and the author may have taken it down. It comes back on its
// own if the post does.
const HIDDEN = new Set(['needs-review', 'post-unavailable']);
const shown = data.projects.filter((p) => !(p.flags || []).some((f) => HIDDEN.has(f)));
// Recipes: a hand-checked "how it was made, and how to make one like it on Flowith" for the hot cases (the works that
// have been on Flowith's Trending on X board), written from the author's own post. They live inside the skill, so an
// agent that has the skill (in Codex, Claude Code, or a Flowith Skills library) has them too. INDEX.md is generated.
const RECIPE_DIR = 'skills/gpt-6-3-astra-cases/recipes';
const recipes = new Map();
if (fs.existsSync(path.join(ROOT, RECIPE_DIR))) for (const file of fs.readdirSync(path.join(ROOT, RECIPE_DIR)).sort()) {
  if (!file.endsWith('.md') || file === 'INDEX.md') continue;
  const text = fs.readFileSync(path.join(ROOT, RECIPE_DIR, file), 'utf8');
  recipes.set(file.slice(0, -3), { file: `${RECIPE_DIR}/${file}`, title: (text.match(/^# (.+?)(?: — how it was made)?$/m) || [])[1] || file });
}
const recipeUrl = (id) => `https://github.com/flowith-ai/awesome-gpt-6.3-astra/blob/main/${recipes.get(id).file}`;
const byRank = [...shown].sort((a, b) => a.rank - b.rank);
const resources = data.resources || [];

// ---------- board batch ----------
function batch(ids) {
  const pick = ids ? ids.map((id) => data.projects.find((p) => p.id === id) || die(`no project "${id}"`)) : shown.filter((p) => p.board?.export);
  const add = [...pick].sort((a, b) => b.x.posted.localeCompare(a.x.posted)).map((p) => {
    const t = { id: p.id, url: p.x.url, handle: p.x.handle, title: p.title, hook: p.hook, state: p.flowith.state };
    if (p.flowith.state === 'in') t.slug = p.flowith.slug;
    t.alike = p.flowith.alike || [];
    return t;
  });
  return { keep_hours: 48, min_items: 8, add };
}
function die(msg) { console.error(msg); process.exit(2); }
if (args.includes('--batch')) {
  const out = JSON.stringify(batch(opt('--ids')?.split(',').filter(Boolean)), null, 2) + '\n';
  if (opt('--out')) { fs.writeFileSync(opt('--out'), out); console.log(`batch: wrote ${opt('--out')}`); } else process.stdout.write(out);
  process.exit(0);
}

// ---------- pages ----------
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
const bj = (iso) => new Date(Date.parse(iso) + 8 * 3600e3);

const L = {
  en: {
    suffix: '', other: (f) => `[简体中文](${f.replace(/\.md$/, '.zh-CN.md').replace('README.zh-CN.zh-CN.md', 'README.zh-CN.md')})`,
    num(n) {
      if (n == null) return '—';
      if (n >= 1e6) return `${+(n / 1e6).toFixed(n >= 1e7 ? 1 : 2)}M`;
      if (n >= 1e3) return `${+(n / 1e3).toFixed(n >= 1e5 ? 0 : 1)}K`;
      return String(n);
    },
    time(iso) { const d = new Date(iso); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`; },
    day(iso) { const d = new Date(iso); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`; },
    unit: (n, w) => `${n} ${w}`,
    title: 'Awesome GPT‑6.3 Astra',
    tagline: (n, r, k) => `${n} things people made with GPT‑6.3 Astra and posted on X, ${k} of them with code, a demo, a prompt or a recipe to start from, and ${r} resources to make your own.`,
    promise: 'Every card shows the post\'s own cover and links the original post, the MP4, and the code or demo when there is one.',
    makeOne: 'Flowith Community', add: 'Add a project', resources: 'Resources', agents: 'For agents',
    updated: '**New works are added as they appear on X, and the numbers are re-read every day.** ⭐ Star or 👀 Watch the repo to see new ones first.',
    flowithLine: (home, start) => `Want to make one? [Flowith](${home}) runs Codex with GPT‑6.3 Astra, Blender on a cloud Mac, and the top image, video and music models, on one canvas. **[▶ Start on Flowith](${start})**`,
    badge: { recipe: '📖 Recipe', code: '💻 Code', demo: '▶ Live demo', prompt: '💬 Prompt' },
    rebuild: 'Ready to rebuild', stacks: 'By stack', insights: 'What the works tell us',
    rebuildIntro: (k) => `**${k} works** come with something to start from: the author's code, a live demo, their prompt, or our recipe. The most viewed:`,
    rebuildCols: ['Work', 'What you get', 'By', 'Views'], rebuildAll: (k) => `All ${k} →`,
    rebuildPageIntro: (k) => `**${k} works** that come with the author's code, a live demo, their prompt, or our recipe (how the author made it, from their own post, and how to make one like it), sorted by engagement.`,
    stacksIntro: 'From the tools each post names. A work can be in more than one stack.',
    stackPageIntro: (n) => `**${n} works** whose posts name these tools. The ones with code, a demo, a prompt or a recipe come first, then the rest; each part is sorted by engagement.`,
    stackCols: ['Work', 'What you get', 'By', 'Views', 'Category'],
    insightsIntro: (n) => `What ${n} works and their authors' own words say about making things with GPT‑6.3 Astra. Every number is computed from the list each time it is built.`,
    universe: (u) => `Want to know what makes the best ones work? OpenUniverse goes through [what people make with GPT‑6.3 Astra](${u('gpt-6-3-astra')}), [the games to play first](${u('games-made-with-gpt-6-3-astra')}) and [open-source projects to take apart](${u('open-source')}).`,
    insightsMore: 'All the numbers →',
    studioTitle: '🧰 Make your own, all on Flowith',
    studioLead: (r, names, url) => `1 in ${r} of the works here that name their tools also used a separate AI tool for pictures, clips, voice or music (${names}…), on top of a coding agent and often Blender. [Flowith](${url}) puts all of it on one canvas:`,
    studioCols: ['💻 Code', '🧊 3D and rendering', '🎬 Pictures, video, voice and music'],
    studioCells: (codex) => [codex.has63 ? 'Codex with GPT‑6.3 Astra, and Claude Code' : `Codex (${codex.latest}) and Claude Code`, 'A Mac in the cloud for every run, with Blender, a terminal and a browser', 'The top models in one place: GPT Image, Nano Banana, Seedream, Seedance, Kling, Veo'],
    studioLine: 'What each step makes lands on the same canvas, ready for the next. Nothing to install.',
    studioShortLine: 'Code with Codex or Claude Code, 3D in Blender on a cloud Mac, and pictures, video, voice and music from the top models, all on one canvas. Nothing to install.',
    studioLinks: (u) => `**[▶ Start a project on Flowith](${u.start})** · **[💻 Codex and Claude Code on Flowith](${u.cc})** · **[🤖 Using Codex or Claude Code already? Add Flowith to it](${u.agent})**`,
    studioShort: (url) => `[Make your own on Flowith →](${url}) Code, Blender and every media model on one canvas.`,
    agentsTitle: 'Use it from your agent',
    agentsText: (repo) => [
      'Give Claude Code, Codex or any agent the whole list as data, so it can find ideas and reference cases for what you are making.\n',
      `- **Install the skill:** \`npx skills add ${repo}\`. Then ask, for example: “Find GPT‑6.3 Astra games built with Three.js, and how they were made.”`,
      '- **Or point it at the data:** [`data/cases.jsonl`](data/cases.jsonl) has one work per line, most viewed first: author, original post, numbers, links, and how it was made when the author said. Resources are in [`data/resources.jsonl`](data/resources.jsonl), and [`llms.txt`](llms.txt) indexes everything.',
      '- **Then make it, with Flowith for everything but the code.** Paste this into Codex or Claude Code:\n\n  ```text\n  Install Flowith in this agent by following https://flowith.io/agent, and install the skill ' + repo + '. Then find a GPT‑6.3 Astra case like "an open-world racing game" and make one like it, with Flowith for the pictures, clips and sound.\n  ```\n\n  Your agent writes the code; Flowith makes the pictures, clips, voice and music, and every result lands on your Flowith canvas ([how it works](https://github.com/flowith-ai/canvas-cowork)).',
      '- **On Flowith:** add the skill to your [Skills](' + 'SKILLS_URL' + ') from its GitHub link, `https://github.com/' + repo + '/tree/main/skills/gpt-6-3-astra-cases`. Every Codex or Claude Code run on Flowith then knows these cases.',
      '- **Recipes for the hot cases:** the works that have been on Flowith\'s Trending on X board have a 📖 Recipe: how the author made it, from their own post, and how to make one like it on Flowith. They come with the skill ([index](skills/gpt-6-3-astra-cases/recipes/INDEX.md)).',
      '- Every line names the author and links the original post; covers and videos stay on X.',
    ].join('\n'),
    stamp: (n, asOf) => `${n} projects · sorted by engagement · numbers read from X ${asOf}`,
    asOf: (a, b) => (a === b ? `at ${a}` : `between ${a} and ${b}`),
    model: (r, f, tx) => `> **About the model.** OpenAI released GPT‑6.3 Astra on ${L.en.time(r.at)} ([announcement](${r.url})); its API name is \`${r.api}\`. Posts from the testing days before that are marked “Early access”. ${tx?.has63 ? `On Flowith it is a text model since ${L.en.time(tx.since)}. ` : ''}${f.has63 ? `Flowith's Codex runs it too (checked ${L.en.time(f.checkedAt)}).` : `Flowith's Codex runs ${f.latest} for now (checked ${L.en.time(f.checkedAt)}).`}`,
    categories: 'Browse by category', top: (n) => `The ${n} hottest`, topMore: 'Every project, sorted the same way, is on its category page below.',
    catCols: ['Category', 'Projects'], remakes: 'Our remakes', rules: 'How a project gets in', contribute: 'Add one, or ask us to take one down',
    views: 'views', likes: 'likes', post: 'Post', watch: '▶ Watch (MP4)', recipe: '📖 Recipe', make: { board: 'Make one like it on Flowith' },
    readAt: (asOf) => `Numbers read from X ${asOf}`, pages: 'Pages', back: '← All categories', catIntro: (n) => `**${n} projects**, sorted by engagement.`,
    tools: (l) => l.join(', '), vs: (l) => `vs ${l.join(', ')}`, says: (l) => `author says: ${l.join('; ')}`, how: 'How it was made', prompt: 'prompt',
    week: 'This week', changelog: 'Changelog', startHere: 'Resources: start here', allResources: (n) => `All ${n} resources`,
    resTitle: 'Resources for GPT‑6.3 Astra', resIntro: (n) => `**${n} resources** to make things with GPT‑6.3 Astra: what OpenAI published, style and prompt libraries, open-source code, tools, guides, benchmarks and reading.`,
    resRule: `Each one is about GPT‑6.3 Astra or made with it. Repositories have at least ${RBAR.stars} stars, posts at least ${RBAR.bookmarks} bookmarks or ${RBAR.likes} likes; numbers are read at the time shown. We describe each in our own words and quote at most a short line.`,
    by: 'by', stars: 'stars', bookmarks: 'bookmarks', license: 'license', noLicense: 'no license declared', asOfShort: 'as of', use: 'Use it on Flowith', selfReported: 'reported by OpenAI', independent: 'independent', back2: '← Back to the list', resCol: ['Resource', 'What it is'],
    preNote: (r) => `“Early access” marks posts from before the release (${L.en.time(r.at)}).`,
    early: 'Early access, posted before launch',
    remakesText: 'We remake the best of these on Flowith and publish each one in full: the prompt, the code and the finished film. None is finished yet.',
    rulesList: (r) => [
      'The post, or the author\'s own reply, says GPT‑6.3 Astra made it. GPT‑6, 6.1, 6.2 or an unnamed model do not count.',
      'There is something to see: a video, a playable link or a repository.',
      'The author is credited and the original post is linked. Covers and videos are shown from X\'s own addresses; no one\'s video or picture is copied into this repo.',
      'Numbers are X\'s, with the time we read them. On the entries we annotated, what the author says about their own work is marked as their claim, and we say when the author works at OpenAI or had the model before launch.',
      `At least ${BAR.views.toLocaleString('en-US')} views or ${BAR.likes} likes on X. Posts from the testing days before the release (${L.en.time(r.at)}) are kept and marked “Early access”.`,
      `Resources have their own bar: made for or with GPT‑6.3 Astra, and at least ${RBAR.stars} stars for a repository or ${RBAR.bookmarks} bookmarks or ${RBAR.likes} likes for a post. See [RESOURCES.md](RESOURCES.md).`,
    ],
    rulesCode: 'These rules are checked in `scripts/lint.mjs`.',
    contributeText: 'Suggest a project with the **Suggest a project** issue form, or edit `data/projects.json` and open a pull request; `node scripts/build.mjs` rebuilds every page. Are you an author who wants your post out of this list? Use the **Take my post down** form, or email support@flowith.cc. See [CONTRIBUTING.md](CONTRIBUTING.md).',
    more: 'More from Flowith', footer: 'CC0 covers the list text and scripts in this repo. The works, posts, covers and videos belong to their authors: they are shown from X and are not part of this repo or its license. Maintained by [Flowith](FLOWITH).',
  },
  zh: {
    suffix: '.zh-CN', other: (f) => `[English](${f.replace('.zh-CN.md', '.md')})`,
    num(n) {
      if (n == null) return '—';
      if (n >= 1e8) return `${+(n / 1e8).toFixed(2)} 亿`;
      if (n >= 1e4) return `${+(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)} 万`;
      return n.toLocaleString('en-US');
    },
    time(iso) { const d = bj(iso); return `北京时间 ${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日 ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; },
    day(iso) { const d = bj(iso); return `${d.getUTCMonth() + 1}-${pad(d.getUTCDate())}`; },
    unit: (n, w) => (/[万亿]$/.test(n) ? n + w : `${n} ${w}`),
    title: 'Awesome GPT‑6.3 Astra',
    tagline: (n, r, k) => `大家用 GPT‑6.3 Astra 做出来、发在 X 上的 ${n} 个作品，其中 ${k} 个附了代码、演示、提示词或做法，可以照着做；另有 ${r} 份自己动手用得上的资源。`,
    promise: '每张卡片都用原帖自己的封面，附原帖、MP4、代码或演示链接（有的话）。',
    makeOne: 'Flowith 社区', add: '投稿', resources: '资源', agents: '给 Agent 用',
    updated: '**X 上有新作品就收进来，数据每天重新读一遍。** 点 ⭐ Star 或 👀 Watch，新案例第一时间看到。',
    flowithLine: (home, start) => `想自己做一个？[Flowith](${home}) 上有能用 GPT‑6.3 Astra 的 Codex、带 Blender 的云端 Mac，以及主流的生图、视频和音乐模型，都在一张画布上。**[▶ 在 Flowith 开始做](${start})**`,
    badge: { recipe: '📖 做法', code: '💻 代码', demo: '▶ 在线演示', prompt: '💬 提示词' },
    rebuild: '可以照着做的', stacks: '按技术栈', insights: '从作品里看出的规律',
    rebuildIntro: (k) => `**${k} 个作品**附了能上手的东西：作者的代码、在线演示、提示词，或我们写的做法。播放最多的几个：`,
    rebuildCols: ['作品', '附了什么', '作者', '播放'], rebuildAll: (k) => `全部 ${k} 个 →`,
    rebuildPageIntro: (k) => `**${k} 个作品**附了作者的代码、在线演示、提示词，或我们写的做法（依据作者自己的帖子写怎么做的，以及怎么做一个类似的），按互动热度排序。`,
    stacksIntro: '按每条帖子自己写到的工具归类，一个作品可能属于好几类。',
    stackPageIntro: (n) => `**${n} 个作品**的帖子写到了这些工具。附了代码、演示、提示词或做法的排在前面，其余在后面，各自按互动热度排序。`,
    stackCols: ['作品', '附了什么', '作者', '播放', '分类'],
    insightsIntro: (n) => `从 ${n} 个作品和作者自己的话里，看用 GPT‑6.3 Astra 做东西是什么样子。每个数字都是每次生成页面时从清单里现算的。`,
    universe: (u) => `想知道最好的那些好在哪？OpenUniverse 逐个讲：[大家用 GPT‑6.3 Astra 做了什么](${u('gpt-6-3-astra')})、[先玩哪几个游戏](${u('games-made-with-gpt-6-3-astra')})、[能拆开看的开源作品](${u('open-source')})。`,
    insightsMore: '全部数字 →',
    studioTitle: '🧰 自己做一个，全在 Flowith 上',
    studioLead: (r, names, url) => `这里写明了工具的作品里，每 ${r} 个就有 1 个除了写代码的 Agent（常常还有 Blender），还另开了 AI 工具做画面、视频、配音或配乐（${names}…）。[Flowith](${url}) 把这些都放在同一张画布上：`,
    studioCols: ['💻 写代码', '🧊 3D 和渲染', '🎬 图片、视频、配音和音乐'],
    studioCells: (codex) => [codex.has63 ? 'Codex（可用 GPT‑6.3 Astra）和 Claude Code' : `Codex（${codex.latest}）和 Claude Code`, '每次运行一台云端 Mac，带 Blender、终端和浏览器', '主流模型都在一处：GPT Image、Nano Banana、Seedream、Seedance、Kling、Veo'],
    studioLine: '每一步做出来的东西都落在同一张画布上，下一步接着用。不用装任何东西。',
    studioShortLine: '用 Codex 或 Claude Code 写代码，在云端 Mac 上用 Blender 做 3D，图片、视频、配音和音乐用主流模型做，全在一张画布上。不用装任何东西。',
    studioLinks: (u) => `**[▶ 在 Flowith 开始做](${u.start})** · **[💻 Flowith 上的 Codex 和 Claude Code](${u.cc})** · **[🤖 已经在用 Codex 或 Claude Code？把 Flowith 装进去](${u.agent})**`,
    studioShort: (url) => `[在 Flowith 自己做一个 →](${url}) 写代码、Blender 和各类模型都在一张画布上。`,
    agentsTitle: '让你的 Agent 来用',
    agentsText: (repo) => [
      '把整份清单当数据交给 Claude Code、Codex 或别的 Agent，它就能按你要做的东西找创意和参考案例。\n',
      `- **装 skill：** \`npx skills add ${repo}\`。然后直接问，比如：“找几个用 Three.js 做的 GPT‑6.3 Astra 游戏，说说作者是怎么做的。”`,
      '- **或者直接给它数据：** [`data/cases.jsonl`](data/cases.jsonl) 每行一个作品，按热度排：作者、原帖、数据、链接，作者说过的话还有怎么做的。资源在 [`data/resources.jsonl`](data/resources.jsonl)，[`llms.txt`](llms.txt) 是总索引。',
      '- **接着就做，代码以外的交给 Flowith。** 把这段贴进 Codex 或 Claude Code：\n\n  ```text\n  Install Flowith in this agent by following https://flowith.io/agent, and install the skill ' + repo + '. Then find a GPT‑6.3 Astra case like "an open-world racing game" and make one like it, with Flowith for the pictures, clips and sound.\n  ```\n\n  代码由你的 Agent 写；画面、视频、配音和音乐由 Flowith 做，每个结果都落在你的 Flowith 画布上（[原理](https://github.com/flowith-ai/canvas-cowork)）。',
      '- **在 Flowith 上用：** 在你的 [Skills](' + 'SKILLS_URL' + ') 里用 GitHub 链接添加这个 skill：`https://github.com/' + repo + '/tree/main/skills/gpt-6-3-astra-cases`。之后你在 Flowith 上每次跑 Codex 或 Claude Code，它都认得这些案例。',
      '- **爆款的做法卡：** 上过 Flowith「X 上正火」的作品都有一份 📖 做法：作者自己怎么说的、怎么做的，以及在 Flowith 上怎么做一个类似的。做法卡随 skill 一起（[目录](skills/gpt-6-3-astra-cases/recipes/INDEX.md)）。',
      '- 每一行都写明作者、附原帖链接；封面和视频留在 X 上。',
    ].join('\n'),
    stamp: (n, asOf) => `共 ${n} 条 · 按互动热度排序 · X 数据${asOf}`,
    asOf: (a, b) => (a === b ? `截至${a}` : `查于${a} 至 ${b.replace('北京时间 ', '')}`),
    model: (r, f, tx) => `> **关于模型：** OpenAI 在${L.zh.time(r.at)} 发布了 GPT‑6.3 Astra（[官方帖](${r.url})），API 名是 \`${r.api}\`。发布前测试期间发的帖子标了「发布前的测试帖」。${tx?.has63 ? `Flowith 从${L.zh.time(tx.since)} 起可以在文字卡里用它。` : ''}${f.has63 ? `Flowith 的 Codex 也能用（${L.zh.time(f.checkedAt)} 查）。` : `Flowith 的 Codex 目前还是 ${f.latest}（${L.zh.time(f.checkedAt)} 查）。`}`,
    categories: '按分类看', top: (n) => `最热的 ${n} 条`, topMore: '全部作品按同样的顺序放在下面各分类页里。',
    catCols: ['分类', '条数'], remakes: '我们的复刻', rules: '收录标准', contribute: '投稿和撤下',
    views: '播放', likes: '赞', post: '原帖', watch: '▶ 看视频 (MP4)', recipe: '📖 做法', make: { board: '在 Flowith 做个类似的' },
    readAt: (asOf) => `X 数据${asOf}`, pages: '分页', back: '← 全部分类', catIntro: (n) => `**共 ${n} 条**，按互动热度排序。`,
    tools: (l) => `用 ${l.join('、')}`, vs: (l) => `对比 ${l.join('、')}`, says: (l) => `作者自述：${l.join('；')}`, how: '怎么做的', prompt: '提示词',
    week: '本周新增', changelog: '更新日志', startHere: '资源：从这里开始', allResources: (n) => `全部 ${n} 份资源`,
    resTitle: 'GPT‑6.3 Astra 资源', resIntro: (n) => `**${n} 份资源**，用 GPT‑6.3 Astra 做东西时用得上：OpenAI 发布的文档、风格和提示词库、开源代码、工具、教程、评测和深度文章。`,
    resRule: `每一份都是为 GPT‑6.3 Astra 做的或用它做的。代码仓库至少 ${RBAR.stars} 星，帖子至少 ${RBAR.bookmarks} 收藏或 ${RBAR.likes} 赞，数字写明查的时间。介绍都是我们自己写的，引用原文不超过一句。`,
    by: '作者', stars: '星', bookmarks: '收藏', license: '许可证', noLicense: '未声明许可证', asOfShort: '截至', use: '在 Flowith 上用', selfReported: 'OpenAI 自报', independent: '第三方', back2: '← 回到清单', resCol: ['资源', '是什么'],
    preNote: (r) => `标「发布前的测试帖」的发在正式发布（${L.zh.time(r.at)}）之前。`,
    early: '发布前的测试帖',
    remakesText: '我们挑其中最好的在 Flowith 上复刻，每一个都完整开源：提示词、代码和成片。目前还没有做完的。',
    rulesList: (r) => [
      '原帖或作者自己的回复里说了是 GPT‑6.3 Astra 做的。GPT‑6、6.1、6.2 或没说模型的都不算。',
      '有东西可看：视频、能玩的链接或代码仓库。',
      '写明作者、附原帖链接。封面和视频直接用 X 自己的地址显示，不把任何人的视频或图片拷进仓库。',
      '数据用 X 的数，写明查的时间。我们标注过的条目里，作者自己说的数字标成「作者自述」；作者在 OpenAI 工作或发布前就拿到模型的，也会写明。',
      `X 上至少 ${BAR.views.toLocaleString('en-US')} 播放或 ${BAR.likes} 赞。正式发布（${L.zh.time(r.at)}）前测试期间发的帖子也收，标「发布前的测试帖」。`,
      `资源另有门槛：为 GPT‑6.3 Astra 做的或用它做的，代码仓库至少 ${RBAR.stars} 星，帖子至少 ${RBAR.bookmarks} 收藏或 ${RBAR.likes} 赞。见 [RESOURCES.zh-CN.md](RESOURCES.zh-CN.md)。`,
    ],
    rulesCode: '这些标准写在 `scripts/lint.mjs` 里，自动检查。',
    contributeText: '用 **Suggest a project** 表单开一个 issue，或者改 `data/projects.json` 后提 PR；`node scripts/build.mjs` 会重新生成所有页面。如果你是作者、不想被收录，用 **Take my post down** 表单，或发邮件到 support@flowith.cc。详见 [CONTRIBUTING.md](CONTRIBUTING.md)。',
    more: 'Flowith 的其他开源项目', footer: '本仓库的清单文字和脚本以 CC0 发布。作品、帖子、封面和视频归原作者所有，直接从 X 显示，不属于本仓库，也不在这个许可证范围内。由 [Flowith](FLOWITH) 维护。',
  },
};

// OpenUniverse picks the works worth learning from, says how each was made, and keeps their code, demos and scene files at hand.
const UNIVERSE = 'https://oniverse.ai';
const universe = (lang, slug = '') => `${UNIVERSE}${lang === 'zh' ? '/zh' : ''}/collections${slug && '/' + slug}`;
const MORE = [
  { name: 'OpenUniverse', url: (lang) => universe(lang), en: 'The best works of each kind, how they were made, and their code and .blend files', zh: '每一类里最好的作品、它们是怎么做的，以及源码和 .blend 文件' },
  { repo: 'canvas-cowork', en: 'Flowith in Claude Code, Codex and other agents', zh: '在 Claude Code、Codex 等 Agent 里用 Flowith' },
  { repo: 'OpenShanshui', en: 'Open-source 3D ink landscape in Blender Python', zh: '开源 3D 山水，Blender Python 搭建' },
  { repo: 'vibe-puppet', en: 'One picture becomes a whole character IP', zh: '一张图变成一整套角色 IP' },
  { repo: 'product-launch-film', en: 'A launch film made entirely in code', zh: '全部用代码做的产品发布片' },
];

const pick = (o, lang) => (o && (o[lang] || o.en)) || '';
const quoted = (s, lang) => (lang === 'zh' ? `「${s}」` : `“${s}”`);
// What someone who wants to make one like it gets (lib.mjs sharesOf), and the works that give more than notes.
const sharesFor = (p) => sharesOf(p, recipes.has(p.id));
const BUILDABLE = new Set(['recipe', 'code', 'demo', 'prompt']);
const buildable = (p) => sharesFor(p).some((x) => BUILDABLE.has(x));
const badges = (p, lang) => sharesFor(p).filter((x) => BUILDABLE.has(x)).map((x) => L[lang].badge[x]);

function card(p, lang, { full }) {
  const t = L[lang];
  const f = flowithLinks(p, data);
  // Our own title (curated or rewritten), or until then a short quote of the post.
  const title = ours(p) ? pick(p.title, lang) : quoted(p.title.en, lang);
  const alt = excerpt(ours(p) ? pick(p.title, lang) : p.title.en, 80);
  const out = [];
  if (p.media?.cover) out.push(`<a href="${esc(p.x.url)}"><img src="${esc(p.media.cover)}" width="260" alt="${esc(alt)}"></a><br>`);
  if (full && !ours(p)) out.push(`<sub>${esc(quoted(excerpt(pick(p.what, lang), 160), lang))}</sub><br>`);
  else out.push(`<b><a href="${esc(p.x.url)}">${esc(title)}</a></b><br>`);
  // What you can start from, at a glance: the author's code, a live demo, the prompt, our recipe.
  const b = badges(p, lang);
  if (b.length) out.push(`<sub>${b.map((x) => `<code>${x}</code>`).join(' ')}</sub><br>`);
  if (full && ours(p)) {
    out.push(`<sub>${esc(pick(p.what, lang))}</sub><br>`);
  }
  // Context that changes how to read the work (the author works at OpenAI, or shared someone else's work): on every card.
  if (p.note) out.push(`<sub><i>${esc(pick(p.note, lang))}</i></sub><br>`);
  const how = howMade(p, lang, full);
  if (how && (full || p.prompt || p.authorSays?.length)) out.push(`<sub>${how}</sub><br>`);
  if (Date.parse(p.x.posted) < Date.parse(data.release.at)) out.push(`<sub><code>${t.early}</code></sub><br>`);
  const stats = [t.unit(t.num(p.stats.views), t.views), t.unit(t.num(p.stats.likes), t.likes), t.day(p.x.posted)];
  out.push(`<sub><a href="https://x.com/${esc(p.x.handle.slice(1))}">${esc(p.x.handle)}</a> · ${stats.join(' · ')}</sub><br>`);
  const links = [`<a href="${esc(p.x.url)}">${t.post}</a>`];
  if (p.media?.mp4) links.push(`<a href="${esc(p.media.mp4)}">${t.watch}</a>`);
  // A link refresh.mjs found dead stays in the data (flag link-broken) but is not shown.
  const dead = (u) => (p.flagNotes || []).some((n) => n.startsWith(`${u} (`));
  for (const l of p.links) if (!dead(l.url)) links.push(`<a href="${esc(l.url)}">${esc(pick(l.label, lang))}</a>`);
  // Only when Flowith has a matching work (flowithLinks); a card without one has no Flowith link.
  if (recipes.has(p.id)) links.push(`<a href="${esc(recipeUrl(p.id))}">${t.recipe}</a>`);
  if (f.best) links.push(`<a href="${esc(f.best.url)}"><b>${t.make[f.best.kind]}</b></a>`);
  out.push(`<sub>${links.join(' · ')}</sub>`);
  return `<td width="33%" valign="top">\n${out.join('\n')}\n</td>`;
}

// What the author said about how they made it: tools, compared models, their own claims, a short prompt quote.
function howMade(p, lang, full = true) {
  const t = L[lang];
  const facts = [];
  if (p.tools?.length) facts.push(esc(t.tools(p.tools)));
  if (p.vs?.length) facts.push(esc(t.vs(p.vs)));
  // The homepage grid keeps cards short: the first claim only; the category page has them all.
  const says = (p.authorSays || []).map((c) => pick(c, lang)).slice(0, full ? undefined : 1);
  if (says.length) facts.push(esc(t.says(says.map((x) => (full ? x : excerpt(x, 70))))));
  if (p.prompt) facts.push(`${t.prompt}: <i>${esc(quoted(p.prompt, lang))}</i>`);
  return facts.length ? `<b>${t.how}</b>: ${facts.join(' · ')}` : '';
}

function grid(list, lang, opts) {
  const rows = [];
  for (let i = 0; i < list.length; i += 3) rows.push(`<tr>\n${list.slice(i, i + 3).map((p) => card(p, lang, opts)).join('\n')}\n</tr>`);
  return `<table>\n${rows.join('\n')}\n</table>`;
}

function asOf(lang, list) {
  const t = L[lang];
  const at = list.map((p) => p.stats.at).filter(Boolean).sort();
  return at.length ? t.asOf(t.time(at[0]), t.time(at[at.length - 1])) : '';
}
// A category with many works is split into pages of PER_PAGE, so GitHub renders each one quickly and in full.
const PER_PAGE = 300;
const catFile = (c, lang, page = 1) => `cases/${c.id}${page > 1 ? `-${page}` : ''}${L[lang].suffix}.md`;
const pageCount = (c) => Math.max(1, Math.ceil(catList(c).length / PER_PAGE));
const catLists = new Map();
const catList = (c) => { if (!catLists.has(c.id)) catLists.set(c.id, byRank.filter((p) => p.category === c.id)); return catLists.get(c.id); };
const usedCats = () => data.categories.filter((c) => catList(c).length);

// What the works here needed besides code, from their own tool lists: the share that also used a separate AI tool
// for pictures, clips, voice or music, and the most used of those. Computed, so the line stays true as the list grows.
const MEDIA_AI = /suno|udio|ace music|elevenlabs|nano banana|midjourney|gpt image|seedream|flux|imagen|stable diffusion|comfyui|higgsfield|seedance|kling|veo|sora|runway|hailuo|luma|pika|happywan|google flow/i;
function mediaShare() {
  const named = shown.filter((p) => (p.tools || []).length);
  const media = named.filter((p) => p.tools.some((x) => MEDIA_AI.test(x)));
  const count = new Map();
  for (const p of media) for (const x of new Set(p.tools.filter((y) => MEDIA_AI.test(y)).map((y) => y.replace(/\s+[\d.]+$/, '')))) count.set(x, (count.get(x) || 0) + 1);
  return { r: media.length ? Math.round(named.length / media.length) : 0, names: [...count].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([x]) => x) };
}
const studioUrls = (where) => ({ start: flowithUrl('/blank', `${where}-start`), cc: flowithUrl('/canvas/claude-code', `${where}-codex`), agent: flowithUrl('/agent', `${where}-agent`) });
// What Flowith adds to these works, said plainly, with the three ways in (Break Du, 12-14). It sits at the README's
// bottom (#make); the top has one line and one button, so the works come first (Koho, 12-14).
function studio(lang) {
  const t = L[lang], m = mediaShare();
  const out = [`## ${t.studioTitle}\n`];
  if (m.r) out.push(t.studioLead(m.r, m.names.join(lang === 'en' ? ', ' : '、'), flowithUrl('/', 'studio')) + '\n');
  out.push(`| ${t.studioCols.join(' | ')} |\n|:---|:---|:---|\n| ${t.studioCells(data.flowithCodex).join(' | ')} |\n`);
  out.push(t.studioLine + '\n');
  out.push(t.studioLinks(studioUrls('studio')) + '\n');
  return out.join('\n');
}

function readme(lang) {
  const t = L[lang];
  const file = lang === 'en' ? 'README.md' : 'README.zh-CN.md';
  const n = shown.length.toLocaleString('en-US');
  const k = rebuildList.length.toLocaleString('en-US');
  const sfx = t.suffix;
  const out = [];
  out.push('<!-- Generated by scripts/build.mjs from data/projects.json. Do not edit by hand. -->');
  out.push('<div align="center">\n');
  out.push(`# ${t.title}\n`);
  out.push(`**${t.tagline(n, resources.length, k)}**<br>\n${t.promise}\n`);
  out.push(`${t.updated}\n`);
  // Flowith in one line at the top; what it adds, in full, is at the bottom (#make).
  out.push(`${t.flowithLine(flowithUrl('/', 'header'), flowithUrl('/blank', 'header-start'))}\n`);
  out.push(`${t.other(file)} · [🔧 ${t.rebuild}](#rebuild) · [🧱 ${t.stacks}](#stacks) · [📊 ${t.insights}](INSIGHTS${sfx}.md) · [📚 ${t.resources}](${resFile(lang)}) · [🤖 ${t.agents}](#agents) · [${t.changelog}](CHANGELOG.md) · [${t.add}](CONTRIBUTING.md)\n`);
  out.push(`<sub>${t.stamp(n, asOf(lang, shown))}</sub>\n`);
  // One line of categories up top, so the covers start on the first screen; the full table comes after them.
  out.push(`<sub>${usedCats().map((c) => `${c.icon} [${esc(c[lang])}](${catFile(c, lang)})`).join(' · ')}</sub>\n`);
  out.push(thisWeek(lang));
  out.push('</div>\n');

  const top = byRank.slice(0, TOP);
  out.push(`<a id="top"></a>\n## 🔥 ${t.top(top.length)}\n`);
  out.push(grid(top, lang, { full: false }) + '\n');
  out.push(t.topMore + '\n');

  out.push(`<a id="rebuild"></a>\n## 🔧 ${t.rebuild}\n`);
  out.push(t.rebuildIntro(k) + '\n');
  out.push(workTable(rebuildList.slice(0, 12), lang, { category: false }) + '\n');
  out.push(`[${t.rebuildAll(k)}](cases/rebuild${sfx}.md)\n`);
  out.push(t.universe((slug) => universe(lang, slug)) + '\n');

  out.push(`<a id="stacks"></a>\n## 🧱 ${t.stacks}\n`);
  out.push(t.stacksIntro + '\n');
  out.push(usedStacks().map((st) => `${st.icon} [${esc(st[lang])}](${stackFile(st, lang)}) (${stackList(st).length.toLocaleString('en-US')})`).join(' · ') + '\n');

  out.push(`<a id="insights"></a>\n## 📊 ${t.insights}\n`);
  out.push(insightBullets(lang).map((x) => `- ${x}`).join('\n') + '\n');
  out.push(`[${t.insightsMore}](INSIGHTS${sfx}.md)\n`);

  out.push(startHere(lang));

  out.push(`<a id="categories"></a>\n## ${t.categories}\n`);
  out.push(`| ${t.catCols.join(' | ')} |\n|---|---:|`);
  for (const c of usedCats()) out.push(`| ${c.icon} [${esc(c[lang])}](${catFile(c, lang)}) | ${catList(c).length.toLocaleString('en-US')} |`);
  out.push('');
  out.push(t.model(data.release, data.flowithCodex, data.flowithText) + '\n');
  out.push(`<a id="agents"></a>\n## 🤖 ${t.agentsTitle}\n`);
  out.push(t.agentsText(REPO).replaceAll('SKILLS_URL', flowithUrl('/skills', 'agents-skills')) + '\n');

  // Shown once there is a finished remake to show; until then the README promises nothing.
  if (data.projects.some((p) => p.flowith?.remake?.status === 'done')) {
    out.push(`<a id="remakes"></a>\n## 🛠 ${t.remakes}\n`);
    out.push(t.remakesText + '\n');
  }
  out.push(`<a id="rules"></a>\n## ✅ ${t.rules}\n`);
  out.push(t.rulesList(data.release).map((r, i) => `${i + 1}. ${r}`).join('\n') + '\n');
  out.push(t.rulesCode + '\n');
  out.push(`<a id="contribute"></a>\n## 🙌 ${t.contribute}\n`);
  out.push(t.contributeText + '\n');
  out.push(`<a id="make"></a>\n`);
  out.push(studio(lang));
  out.push(`## ${t.more}\n`);
  out.push(MORE.map((m) => `- [${m.name || m.repo}](${m.url ? m.url(lang) : `https://github.com/flowith-ai/${m.repo}`}): ${m[lang]}`).join('\n') + '\n');
  out.push(`---\n\n${t.footer.replace('FLOWITH', flowithUrl('/', 'footer'))}\n`);
  return out.join('\n');
}

// ---------- works with something to start from, and works by stack: compact tables, no covers ----------
const rebuildList = byRank.filter(buildable);
const titleOf = (p, lang) => (ours(p) ? pick(p.title, lang) : quoted(excerpt(p.title.en, 80), lang));
function workTable(list, lang, { category = true } = {}) {
  const t = L[lang];
  const cols = category ? t.stackCols : t.rebuildCols;
  const rows = [`| ${cols.join(' | ')} |`, `|---|---|---|---:|${category ? '---|' : ''}`];
  const cell = (s) => esc(s).replace(/\|/g, '\\|');
  for (const p of list) {
    const r = [`[${cell(titleOf(p, lang))}](${p.x.url})`, badges(p, lang).join(' · ') || '—', `[${cell(p.x.handle)}](https://x.com/${p.x.handle.slice(1)})`, t.num(p.stats.views)];
    if (category) { const c = categoryOf(data, p.category); r.push(`${c.icon} ${cell(c[lang])}`); }
    rows.push(`| ${r.join(' | ')} |`);
  }
  return rows.join('\n');
}
function rebuildPage(lang) {
  const t = L[lang], sfx = t.suffix;
  const out = ['<!-- Generated by scripts/build.mjs from data/projects.json. Do not edit by hand. -->'];
  out.push(`[${t.back2}](../${lang === 'en' ? 'README.md' : 'README.zh-CN.md'}#rebuild) · ${t.other(`rebuild${sfx}.md`)}\n`);
  out.push(`# 🔧 ${t.rebuild}\n`);
  out.push(`${t.rebuildPageIntro(rebuildList.length.toLocaleString('en-US'))} ${t.studioShort(flowithUrl('/blank', 'rebuild'))}\n`);
  out.push(`<sub>${t.readAt(asOf(lang, rebuildList))}</sub>\n`);
  out.push(workTable(rebuildList, lang) + '\n');
  return out.join('\n');
}
const MIN_STACK = 10;
const stackLists = new Map();
const stackList = (st) => {
  if (!stackLists.has(st.id)) {
    const all = byRank.filter((p) => stacksOf(p).includes(st.id));
    stackLists.set(st.id, [...all.filter(buildable), ...all.filter((p) => !buildable(p))]);
  }
  return stackLists.get(st.id);
};
const usedStacks = () => STACKS.filter((st) => stackList(st).length >= MIN_STACK);
const stackFile = (st, lang) => `cases/stack-${st.id}${L[lang].suffix}.md`;
function stackPage(st, lang) {
  const t = L[lang], list = stackList(st);
  const out = ['<!-- Generated by scripts/build.mjs from data/projects.json. Do not edit by hand. -->'];
  out.push(`[${t.back2}](../${lang === 'en' ? 'README.md' : 'README.zh-CN.md'}#stacks) · ${t.other(path.basename(stackFile(st, lang)))}\n`);
  out.push(`# ${st.icon} ${esc(st[lang])}\n`);
  out.push(`${t.stackPageIntro(list.length.toLocaleString('en-US'))} ${t.stacksIntro}\n`);
  out.push(`<sub>${usedStacks().map((x) => (x.id === st.id ? `**${esc(x[lang])}**` : `[${esc(x[lang])}](${path.basename(stackFile(x, lang))})`)).join(' · ')}</sub>\n`);
  out.push(workTable(list, lang) + '\n');
  return out.join('\n');
}

// ---------- what the works tell us: computed from the list, so every number stays true as it grows ----------
// Rounded: these are counts of views and minutes.
const median = (xs) => { const a = [...xs].sort((x, y) => x - y); if (!a.length) return 0; const m = a.length >> 1; return Math.round(a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2); };
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);
const share = (a, b) => (a && !pct(a, b) ? '<1%' : `${pct(a, b)}%`);
const claimsOf = (p) => (p.authorSays || []).map((c) => c.en || '');
// What authors say, read from their own claims (authorSays). Nobody re-ran these; the page says so.
const ONE_SHOT = /one[- ]?(shot|go|prompt|pass|try)|single prompt|first (try|attempt)|no second tries|no (follow[- ]?ups|edits|retries)|without (any )?(edits|changes|follow[- ]?ups)/i;
const PURE_CODE = /pure code|only code|all (in )?code|code only|100% code|no (video|image)[- ]generat|no external assets|no assets/i;
// The first time span in a claim ("1 hour 7 minutes", "26 min"), in minutes; null for none, or when the span is the
// length of the video ("a 3 minute film", "2 hours long"). In a comparison only the first model's time counts.
const SPAN = /(\d+(?:\.\d+)?)\s*(days?|hours?|hrs?|h|minutes?|mins?|m)\b(?:,?\s*(?:and\s*)?(\d+(?:\.\d+)?)\s*(minutes?|mins?|m)\b)?/i;
function minutesOf(claim) {
  const m = claim.match(SPAN);
  if (!m || /^\s*(long|video|film|clip|song|track|animation|movie|short|of (footage|video|animation))\b/i.test(claim.slice(m.index + m[0].length))) return null;
  const unit = (n, u) => (/^d/i.test(u) ? +n * 1440 : /^h/i.test(u) ? +n * 60 : +n);
  const v = unit(m[1], m[2]) + (m[3] ? unit(m[3], m[4]) : 0);
  return v > 0 ? v : null;
}
const EFFORTS = [['max', /\bmax(imum)?\b/i], ['xhigh', /\bx-?high\b|extra[- ]high/i], ['high', /\bhigh\b/i], ['medium', /\bmedium\b/i], ['low', /\blow\b/i]];
const effortOf = (claim) => (/(effort|setting|mode|reasoning|thinking)/i.test(claim) ? (EFFORTS.find(([, re]) => re.test(claim)) || [])[0] : undefined);
const TIME_BUCKETS = [[0, 30], [30, 120], [120, 720], [720, Infinity]];
let insightCache = null;
function insightData() {
  if (insightCache) return insightCache;
  const S = shown;
  const said = S.filter((p) => (p.authorSays || []).length);
  const times = S.map((p) => claimsOf(p).map(minutesOf).filter((x) => x != null)).filter((a) => a.length).map((a) => Math.max(...a));
  const efforts = Object.fromEntries(EFFORTS.map(([k]) => [k, 0]));
  for (const p of S) { const e = claimsOf(p).map(effortOf).find(Boolean); if (e) efforts[e]++; }
  const views = S.map((p) => p.stats.views || 0).sort((a, b) => b - a);
  const total = views.reduce((a, b) => a + b, 0);
  const topShare = (f) => pct(views.slice(0, Math.max(1, Math.round(S.length * f))).reduce((a, b) => a + b, 0), total);
  const has = (k) => S.filter((p) => sharesFor(p).includes(k)).length;
  const posted = S.map((p) => p.x.posted).sort();
  insightCache = {
    n: S.length, authors: new Set(S.map((p) => p.x.handle.toLowerCase())).size, first: posted[0], last: posted[posted.length - 1],
    early: S.filter((p) => Date.parse(p.x.posted) < Date.parse(data.release.at)).length,
    top1: topShare(0.01), top10: topShare(0.1), medianViews: median(views),
    buildable: rebuildList.length, recipe: has('recipe'), code: has('code'), demo: has('demo'), prompt: has('prompt'),
    notesOnly: S.filter((p) => !buildable(p) && sharesFor(p).includes('notes')).length, postOnly: S.filter((p) => !sharesFor(p).length).length,
    said: said.length, oneShot: S.filter((p) => claimsOf(p).some((c) => ONE_SHOT.test(c))).length,
    pure: S.filter((p) => claimsOf(p).some((c) => PURE_CODE.test(c))).length,
    times, medianTime: median(times), buckets: TIME_BUCKETS.map(([a, b]) => times.filter((m) => m >= a && m < b).length), efforts,
    media: mediaShare(),
    cats: usedCats().map((c) => ({ c, n: catList(c).length, v: median(catList(c).map((p) => p.stats.views || 0)), b: catList(c).filter(buildable).length })),
    stacks: usedStacks().map((st) => ({ st, n: stackList(st).length, v: median(stackList(st).map((p) => p.stats.views || 0)), b: stackList(st).filter(buildable).length })).sort((a, b) => b.n - a.n),
  };
  return insightCache;
}
const dur = (m, lang) => (m < 60 ? (lang === 'en' ? `${Math.round(m)} minutes` : `${Math.round(m)} 分钟`) : (lang === 'en' ? `${+(m / 60).toFixed(1)} hours` : `${+(m / 60).toFixed(1)} 小时`));
const N = (x) => x.toLocaleString('en-US');
function insightBullets(lang) {
  // Tech stacks only: "with AI media models" and "made in Codex" are how, not what with.
  const d = insightData(), top = d.stacks.filter((x) => !['media-ai', 'codex'].includes(x.st.id)).slice(0, 3);
  const names = d.media.names.join(lang === 'en' ? ', ' : '、');
  return lang === 'en' ? [
    `**${N(d.oneShot)}** authors say their work came from one prompt or one try; **${N(d.times.length)}** gave a build time, with a median of **${dur(d.medianTime, 'en')}**.`,
    `**1 in ${d.media.r}** of the works that name their tools also used an AI image, video or music model (${names}…) besides the code.`,
    `The most named stacks: ${top.map((x) => `${x.st.en} (${N(x.n)})`).join(', ')}.`,
    `Attention is concentrated: the top 1% of works drew **${d.top1}%** of all views; the median work has ${L.en.num(d.medianViews)} views.`,
  ] : [
    `**${N(d.oneShot)}** 位作者说作品是一句提示词或一次做成的；**${N(d.times.length)}** 位说了花多久，中位数 **${dur(d.medianTime, 'zh')}**。`,
    `写明了工具的作品里，**每 ${d.media.r} 个就有 1 个**除了写代码，还用了 AI 生图、视频或音乐模型（${names}…）。`,
    `写到最多的技术栈：${top.map((x) => `${x.st.zh}（${N(x.n)}）`).join('、')}。`,
    `关注度很集中：最热的 1% 作品拿走了全部播放的 **${d.top1}%**；作品播放的中位数是 ${L.zh.num(d.medianViews)}。`,
  ];
}
function insightsPage(lang) {
  const t = L[lang], d = insightData(), en = lang === 'en';
  const out = ['<!-- Generated by scripts/build.mjs from data/projects.json. Do not edit by hand. -->'];
  out.push(`[${t.back2}](${en ? 'README.md' : 'README.zh-CN.md'}#insights) · ${en ? '[简体中文](INSIGHTS.zh-CN.md)' : '[English](INSIGHTS.md)'}\n`);
  out.push(`# 📊 ${t.insights}\n`);
  out.push(`${t.insightsIntro(N(d.n))}\n`);
  out.push(`<sub>${t.readAt(asOf(lang, shown))}</sub>\n`);
  const eff = EFFORTS.map(([k]) => `${k} ${N(d.efforts[k])}`).join(' · ');
  const bucketNames = en ? ['under 30 minutes', '30 minutes to 2 hours', '2 to 12 hours', '12 hours or more'] : ['30 分钟以内', '30 分钟到 2 小时', '2 到 12 小时', '12 小时以上'];
  if (en) {
    out.push('## At a glance\n');
    out.push([
      `- **${N(d.n)} works** by **${N(d.authors)} authors**, posted between ${L.en.time(d.first)} and ${L.en.time(d.last)}; ${N(d.early)} of them are early-access posts from before the release.`,
      `- The top 1% of works drew **${d.top1}%** of all views, the top 10% drew **${d.top10}%**. The median work has ${L.en.num(d.medianViews)} views.`,
      `- **${N(d.buildable)} works (${pct(d.buildable, d.n)}%)** come with something to start from: the author's code (${N(d.code)}), a live demo (${N(d.demo)}), the prompt (${N(d.prompt)}) or our recipe (${N(d.recipe)}). Another ${N(d.notesOnly)} have the author's notes on how; ${N(d.postOnly)} are the post alone.`,
    ].join('\n') + '\n');
    out.push('## How the authors say they made it\n');
    out.push(`On ${N(d.said)} works the author says something about how it was made. These are their own words; nobody here re-ran them.\n`);
    out.push([
      `- **One prompt or one try:** ${N(d.oneShot)} works.`,
      `- **A build time:** ${N(d.times.length)} works, median **${dur(d.medianTime, 'en')}**: ${d.buckets.map((x, i) => `${bucketNames[i]} ${N(x)}`).join(' · ')}.`,
      `- **The effort setting they used:** ${eff}.`,
      `- **Code only, no generated pictures or video:** ${N(d.pure)} works.`,
      `- **AI media tools besides the code:** 1 in ${d.media.r} of the works that name their tools (${d.media.names.join(', ')}…).`,
    ].join('\n') + '\n');
  } else {
    out.push('## 一眼看全\n');
    out.push([
      `- **${N(d.n)} 个作品**，来自 **${N(d.authors)} 位作者**，发于${L.zh.time(d.first)} 至 ${L.zh.time(d.last).replace('北京时间 ', '')}；其中 ${N(d.early)} 个是正式发布前的测试帖。`,
      `- 最热的 1% 作品拿走了全部播放的 **${d.top1}%**，最热的 10% 拿走 **${d.top10}%**。作品播放的中位数是 ${L.zh.num(d.medianViews)}。`,
      `- **${N(d.buildable)} 个作品（${pct(d.buildable, d.n)}%）**附了能上手的东西：作者的代码（${N(d.code)}）、在线演示（${N(d.demo)}）、提示词（${N(d.prompt)}）或我们写的做法（${N(d.recipe)}）。另有 ${N(d.notesOnly)} 个只有作者说的做法；${N(d.postOnly)} 个只有原帖。`,
    ].join('\n') + '\n');
    out.push('## 作者说自己是怎么做的\n');
    out.push(`${N(d.said)} 个作品的作者说了是怎么做的。下面都是作者自己的说法，我们没有重跑验证。\n`);
    out.push([
      `- **一句提示词或一次做成：** ${N(d.oneShot)} 个。`,
      `- **说了花多久：** ${N(d.times.length)} 个，中位数 **${dur(d.medianTime, 'zh')}**：${d.buckets.map((x, i) => `${bucketNames[i]} ${N(x)}`).join(' · ')}。`,
      `- **用的推理档位：** ${eff}。`,
      `- **纯代码，没用 AI 生成画面或视频：** ${N(d.pure)} 个。`,
      `- **写代码之外还用了 AI 媒体工具：** 写明工具的作品里每 ${d.media.r} 个有 1 个（${d.media.names.join('、')}…）。`,
    ].join('\n') + '\n');
  }
  out.push(`## ${en ? 'What people made' : '大家做了什么'}\n`);
  out.push(`| ${(en ? ['Category', 'Works', 'Share', 'Median views', 'With something to start from'] : ['分类', '作品', '占比', '播放中位数', '附了能上手的东西']).join(' | ')} |\n|---|---:|---:|---:|---:|`);
  for (const x of d.cats) out.push(`| ${x.c.icon} [${esc(x.c[lang])}](${catFile(x.c, lang)}) | ${N(x.n)} | ${share(x.n, d.n)} | ${t.num(x.v)} | ${N(x.b)} |`);
  out.push('');
  out.push(`## ${en ? 'What they made it with' : '用什么做的'}\n`);
  out.push(`${t.stacksIntro}\n`);
  out.push(`| ${(en ? ['Stack', 'Works', 'Median views', 'With something to start from'] : ['技术栈', '作品', '播放中位数', '附了能上手的东西']).join(' | ')} |\n|---|---:|---:|---:|`);
  for (const x of d.stacks) out.push(`| ${x.st.icon} [${esc(x.st[lang])}](${stackFile(x.st, lang)}) | ${N(x.n)} | ${t.num(x.v)} | ${N(x.b)} |`);
  out.push('');
  out.push(`## ${en ? 'How to read these numbers' : '怎么看这些数字'}\n`);
  out.push((en ? [
    '- Views and likes are X\'s, read at the times above. A post from a large account gets far more views than the same work from a small one.',
    '- Build times, settings and "one shot" are what the authors wrote. They describe the works whose authors said so, not every work.',
    '- Categories and stacks come from each post\'s own text and the tools it names, so a work whose post names no tool is in no stack.',
  ] : [
    '- 播放和点赞是 X 上的数，查的时间见上。大号发的作品，播放会比小号发的同样作品多得多。',
    '- 花多久、开什么档位、是不是一次做成，都是作者自己写的，只代表说了这些的作品，不代表全部。',
    '- 分类和技术栈依据每条帖子自己的文字和写到的工具；帖子没写工具的作品不在任何技术栈里。',
  ]).join('\n') + '\n');
  return out.join('\n');
}

function categoryPage(c, lang, page = 1) {
  const t = L[lang];
  const list = catList(c);
  const part = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const n = pageCount(c);
  const nav = n > 1 ? `<sub>${t.pages}: ${Array.from({ length: n }, (_, i) => (i + 1 === page ? `**${i + 1}**` : `[${i + 1}](${path.basename(catFile(c, lang, i + 1))})`)).join(' · ')}</sub>\n` : '';
  const out = [];
  out.push('<!-- Generated by scripts/build.mjs from data/projects.json. Do not edit by hand. -->');
  out.push(`[${t.back}](../${lang === 'en' ? 'README.md' : 'README.zh-CN.md'}#categories) · ${t.other(path.basename(catFile(c, lang, page)))}\n`);
  out.push(`# ${c.icon} ${esc(c[lang])}${page > 1 ? ` · ${page}/${n}` : ''}\n`);
  out.push(`${t.catIntro(list.length.toLocaleString('en-US'))}${page === 1 ? ` ${t.studioShort(flowithUrl('/blank', `category-${c.id}`))}` : ''}\n`);
  const sub = [t.readAt(asOf(lang, list))];
  if (list.some((p) => Date.parse(p.x.posted) < Date.parse(data.release.at))) sub.push(t.preNote(data.release));
  out.push(`<sub>${sub.filter(Boolean).join(' · ')}</sub>\n`);
  if (nav) out.push(nav);
  out.push(grid(part, lang, { full: true }) + '\n');
  if (nav) out.push(nav);
  out.push(`[${t.back}](../${lang === 'en' ? 'README.md' : 'README.zh-CN.md'}#categories)\n`);
  return out.join('\n');
}

// ---------- resources, changelog, this week ----------
const resFile = (lang) => (lang === 'en' ? 'RESOURCES.md' : 'RESOURCES.zh-CN.md');
const rcats = () => (data.resourceCategories || []).filter((c) => resources.some((r) => r.category === c.id));
function resStats(r, lang) {
  const t = L[lang], s = r.stats || {}, bits = [];
  if (s.stars != null) bits.push(`★ ${t.unit(t.num(s.stars), t.stars)}`);
  if (s.bookmarks != null) bits.push(t.unit(t.num(s.bookmarks), t.bookmarks));
  if (s.likes != null && r.kind === 'x') bits.push(t.unit(t.num(s.likes), t.likes));
  if (s.views != null && r.kind !== 'github') bits.push(t.unit(t.num(s.views), t.views));
  if (r.kind === 'github') bits.push(r.license ? `${t.license} ${esc(r.license)}` : t.noLicense);
  if (r.selfReported != null) bits.push(r.selfReported ? t.selfReported : t.independent);
  if (s.at && bits.length) bits.push(`${t.asOfShort} ${t.time(s.at)}`);
  return bits;
}
function resItem(r, lang) {
  const t = L[lang], use = resourceUse(r, data);
  const by = r.by?.url ? `[${esc(r.by.name)}](${r.by.url})` : esc(r.by?.name || '');
  // Using it on Flowith is said once per category (resourcesPage); a resource links Flowith only when it has its own way.
  const own = r.flowith?.path ? [`[**${t.use}**](${use.url})`] : [];
  const meta = [`${t.by} ${by}`, ...resStats(r, lang), ...(r.links || []).map((l) => `[${esc(pick(l.label, lang))}](${l.url})`), ...own];
  const tip = r.flowith?.en ? ` <sub>(${esc(pick(r.flowith, lang))})</sub>` : '';
  return `- **[${esc(pick(r.title, lang))}](${r.url})**: ${esc(pick(r.what, lang))} ${esc(pick(r.how, lang))}<br>\n  <sub>${meta.join(' · ')}</sub>${tip}`;
}
function resourcesPage(lang) {
  const t = L[lang], out = [];
  out.push('<!-- Generated by scripts/build.mjs from data/projects.json. Do not edit by hand. -->');
  out.push(`[${t.back2}](${lang === 'en' ? 'README.md' : 'README.zh-CN.md'}) · ${lang === 'en' ? '[简体中文](RESOURCES.zh-CN.md)' : '[English](RESOURCES.md)'}\n`);
  out.push(`# 📚 ${t.resTitle}\n`);
  out.push(`${t.resIntro(resources.length)}\n`);
  out.push(`<sub>${t.resRule}</sub>\n`);
  out.push(rcats().map((c) => `${c.icon} [${esc(c[lang])}](#${c.id}) (${resources.filter((r) => r.category === c.id).length})`).join(' · ') + '\n');
  for (const c of rcats()) {
    out.push(`<a id="${c.id}"></a>\n## ${c.icon} ${esc(c[lang])}\n`);
    const notes = [c.note && esc(pick(c.note, lang)), c.use && `[**${t.use}**](${flowithUrl(c.use.path, `resources-${c.id}`)}): ${esc(pick(c.use, lang))}`].filter(Boolean);
    if (notes.length) out.push(`<sub>${notes.join(' · ')}</sub>\n`);
    out.push(resources.filter((r) => r.category === c.id).map((r) => resItem(r, lang)).join('\n') + '\n');
  }
  out.push(`[${t.back2}](${lang === 'en' ? 'README.md' : 'README.zh-CN.md'})\n`);
  return out.join('\n');
}
function startHere(lang) {
  const t = L[lang];
  const picks = resources.filter((r) => r.pick);
  if (!picks.length) return '';
  const out = [`<a id="resources"></a>\n## 📚 ${t.startHere}\n`, `| ${t.resCol.join(' | ')} |\n|---|---|`];
  for (const r of picks) {
    const c = data.resourceCategories.find((x) => x.id === r.category);
    out.push(`| ${c.icon} **[${esc(pick(r.title, lang))}](${r.url})** | ${esc(pick(r.what, lang))} |`);
  }
  out.push('', `[${t.allResources(resources.length)} →](${resFile(lang)})\n`);
  return out.join('\n');
}
const changelog = [...(data.changelog || [])].sort((a, b) => b.date.localeCompare(a.date));
// One line in the header, so the covers stay near the top: the last 7 days' entries that have a short form
// (housekeeping entries have none and show only in CHANGELOG.md), newest first, at most 3.
function thisWeek(lang) {
  const t = L[lang];
  if (!changelog.length) return '';
  const last = Date.parse(changelog[0].date);
  const recent = changelog.filter((e) => e.short && Date.parse(e.date) > last - 7 * 864e5).slice(0, 3);
  if (!recent.length) return '';
  const day = (d) => (lang === 'en' ? L.en.day(`${d}T12:00:00Z`) : `${+d.slice(5, 7)}-${d.slice(8, 10)}`);
  const when = lang === 'en' ? ` (${day(recent[0].date)}): ` : `（${day(recent[0].date)}）：`;
  return `<sub>🆕 ${t.week}${when}${recent.map((e) => esc(pick(e.short, lang))).join(' · ')} · [${t.changelog} →](CHANGELOG.md)</sub>\n`;
}
function changelogPage() {
  const out = ['<!-- Generated by scripts/build.mjs from data/projects.json. Do not edit by hand. -->', '[README](README.md) · [简体中文](README.zh-CN.md)\n', '# Changelog · 更新日志\n'];
  for (const d of [...new Set(changelog.map((e) => e.date))]) {
    out.push(`## ${d}\n`);
    for (const e of changelog.filter((x) => x.date === d)) out.push(`- ${e.en}<br>\n  ${e.zh}`);
    out.push('');
  }
  return out.join('\n');
}

// ---------- for agents: data/cases.jsonl, data/resources.jsonl, llms.txt ----------
// One work per line, in the order the pages use, with only what a reader of the list sees: an agent can grep it.
const REPO = 'flowith-ai/awesome-gpt-6.3-astra';
const RAW = `https://raw.githubusercontent.com/${REPO}/main`;
const BLOB = `https://github.com/${REPO}/blob/main`;
const both2 = (o, f = (x) => x) => ({ en: f(pick(o, 'en')), zh: f(pick(o, 'zh')) });
const pageOf = (p) => { const c = categoryOf(data, p.category); return catFile(c, 'en', Math.floor(catList(c).indexOf(p) / PER_PAGE) + 1); };
function agentCase(p, i) {
  const dead = (u) => (p.flagNotes || []).some((n) => n.startsWith(`${u} (`));
  const f = flowithLinks(p, data).best;
  const handle = p.x.handle.replace(/^@/, '');
  return {
    id: p.id, rank: i + 1, category: p.category,
    title: both2(p.title), what: ours(p) ? both2(p.what) : both2(p.what, (x) => excerpt(x, 160)),
    wording: ours(p) ? 'ours' : 'post', stack: stacksOf(p), shares: sharesFor(p),
    author: { name: p.x.name, handle: p.x.handle, url: `https://x.com/${handle}` },
    post: p.x.url, posted: p.x.posted, earlyAccess: Date.parse(p.x.posted) < Date.parse(data.release.at),
    views: p.stats.views ?? null, likes: p.stats.likes ?? null, statsAt: p.stats.at ?? null,
    cover: p.media?.cover ?? null, mp4: p.media?.mp4 ?? null,
    links: p.links.filter((l) => !dead(l.url)).map((l) => ({ label: l.label.en, url: l.url })),
    tools: p.tools || [], vs: p.vs || [],
    authorSays: (p.authorSays || []).map((c) => ({ en: c.en, zh: c.zh, evidence: c.evidence ?? null })),
    prompt: p.prompt ?? null,
    recipe: recipes.has(p.id) ? `${RAW}/${recipes.get(p.id).file}` : null,
    note: p.note ? both2(p.note) : null,
    makeOnFlowith: f ? f.url : null,
    page: `${BLOB}/${pageOf(p)}`,
  };
}
function agentResource(r) {
  const s = r.stats || {};
  return {
    id: r.id, category: r.category, title: both2(r.title), what: both2(r.what), how: both2(r.how),
    url: r.url, kind: r.kind, by: r.by?.name || null, license: r.kind === 'github' ? r.license ?? null : undefined,
    stars: s.stars ?? undefined, bookmarks: s.bookmarks ?? undefined, likes: r.kind === 'x' ? s.likes ?? undefined : undefined,
    statsAt: s.at ?? null, links: (r.links || []).map((l) => ({ label: l.label.en, url: l.url })),
  };
}
const jsonl = (rows) => rows.map((x) => JSON.stringify(x)).join('\n') + '\n';
function llmsTxt() {
  const out = [`# Awesome GPT‑6.3 Astra\n`,
    `> ${shown.length.toLocaleString('en-US')} things people made with GPT‑6.3 Astra and posted on X (films, games, 3D, UI, code), each with the author, the original post, X's numbers and, when the author said, how it was made; plus ${resources.length} resources. Updated as new works appear on X. Maintained by Flowith.\n`,
    'Use it to find ideas and reference cases. Name the author and link the original post when you use one. Covers and videos are served by X: link them, don\'t copy them. `authorSays` and `prompt` are what the author said, quoted briefly.\n',
    '## Data\n',
    `- [data/cases.jsonl](${RAW}/data/cases.jsonl): one work per line, most viewed and liked first. Fields: id, rank, category, title, what, wording, stack, shares, author, post, posted, earlyAccess, views, likes, statsAt, cover, mp4, links, tools, vs, authorSays, prompt, recipe, note, makeOnFlowith, page`,
    `- [data/resources.jsonl](${RAW}/data/resources.jsonl): one resource per line: OpenAI's docs, style and prompt libraries, code, tools, guides, benchmarks and reading`,
    `- [Agent skill](${RAW}/skills/gpt-6-3-astra-cases/SKILL.md): how to search the cases and present them; install with \`npx skills add ${REPO}\`\n`,
    ...(recipes.size ? [`- [Recipes](${RAW}/skills/gpt-6-3-astra-cases/recipes/INDEX.md): how ${recipes.size} hot cases were made and how to make one like each on Flowith, one file per case\n`] : []),
    '## Categories\n',
    ...usedCats().map((c) => `- [${c.en}](${RAW}/cases/${c.id}.md): ${catList(c).length} work${catList(c).length === 1 ? '' : 's'}, category id \`${c.id}\``),
    '', '## Stacks\n',
    ...usedStacks().map((st) => `- [${st.en}](${RAW}/${stackFile(st, 'en')}): ${stackList(st).length} works, stack id \`${st.id}\``),
    '', '## Optional\n',
    `- [Ready to rebuild](${RAW}/cases/rebuild.md): every work with code, a demo, a prompt or a recipe`,
    `- [What the works tell us](${RAW}/INSIGHTS.md): one-prompt works, build times, effort settings, stacks and where the views go, computed from the data`,
    `- [README](${RAW}/README.md): the 60 hottest, with covers`,
    `- [What people make with GPT-6.3 Astra](${universe('en', 'gpt-6-3-astra')}.md): the best of them on OpenUniverse, what each does well and how it was made`,
    `- [Resources](${RAW}/RESOURCES.md): every resource, described`,
    `- [How the list is kept](${RAW}/CONTRIBUTING.md): what gets in, quotes, credit and takedowns`,
  ];
  return out.join('\n') + '\n';
}

const outputs = { 'README.md': readme('en'), 'README.zh-CN.md': readme('zh'), 'RESOURCES.md': resourcesPage('en'), 'RESOURCES.zh-CN.md': resourcesPage('zh'), 'CHANGELOG.md': changelogPage() };
for (const c of usedCats()) for (const lang of ['en', 'zh']) for (let i = 1; i <= pageCount(c); i++) outputs[catFile(c, lang, i)] = categoryPage(c, lang, i);
for (const lang of ['en', 'zh']) {
  outputs[`cases/rebuild${L[lang].suffix}.md`] = rebuildPage(lang);
  for (const st of usedStacks()) outputs[stackFile(st, lang)] = stackPage(st, lang);
  outputs[`INSIGHTS${L[lang].suffix}.md`] = insightsPage(lang);
}
outputs['data/cases.jsonl'] = jsonl(byRank.map(agentCase));
outputs['data/resources.jsonl'] = jsonl(resources.map(agentResource));
outputs['llms.txt'] = llmsTxt();
if (recipes.size) outputs[`${RECIPE_DIR}/INDEX.md`] = [
  '<!-- Generated by scripts/build.mjs from the recipe files next to it. Do not edit by hand. -->',
  '# Recipes\n',
  `How ${recipes.size} hot cases were made, from the author's own post, and how to make one like each on Flowith. One file per case, named by its \`id\` in \`data/cases.jsonl\`.\n`,
  'Most viewed and liked first.\n',
  '| Case | Category | By |\n|---|---|---|',
  ...[...recipes].sort(([a], [b]) => (data.projects.find((x) => x.id === a)?.rank ?? 1e9) - (data.projects.find((x) => x.id === b)?.rank ?? 1e9)).map(([id, r]) => { const p = data.projects.find((x) => x.id === id); return `| [${r.title.replace(/\|/g, '\\|')}](${id}.md) | ${p?.category ?? ''} | ${p?.x.handle ?? ''} |`; }),
  '',
].join('\n');

let stale = 0;
const CHECK = args.includes('--check');
fs.mkdirSync(path.join(ROOT, 'cases'), { recursive: true });
const want = new Set(Object.keys(outputs));
for (const f of fs.readdirSync(path.join(ROOT, 'cases'))) {
  const rel = `cases/${f}`;
  if (f.endsWith('.md') && !want.has(rel)) { if (CHECK) { console.error(`stale page: ${rel}`); stale++; } else fs.rmSync(path.join(ROOT, rel)); }
}
for (const [file, body] of Object.entries(outputs)) {
  const p = path.join(ROOT, file);
  if (CHECK) {
    if ((fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '') !== body) { console.error(`out of date: ${file} (run: node scripts/build.mjs)`); stale++; }
  } else fs.writeFileSync(p, body);
}
if (stale) process.exit(1);
console.log(`${CHECK ? 'checked' : 'built'}: ${shown.length} projects shown (${data.projects.length - shown.length} under review or gone from X), ${resources.length} resources, ${Object.keys(outputs).length} pages`);
