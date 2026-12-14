# Contributing

[中文说明在下面](#中文)

## What gets in

A project is listed when all of these hold. `scripts/lint.mjs` checks each one, so this page and the checks cannot drift apart.

| # | Rule | Field it is checked on |
|---|---|---|
| 1 | Made with **GPT‑6.3 Astra**, and the post or the author's own reply says so. GPT‑6, 6.1, 6.2 or an unnamed model do not count. | `proof` quotes the words that say 6.3 |
| 2 | Posted on or after the release (2026-12-11 19:11 UTC), or else marked **Early access**: posts from the testing days before it are kept with the `pre-release` flag and shown as “Early access, posted before launch”. | `x.posted`, `flags` |
| 3 | At least **200 views or 10 likes** on X when we read it. | `stats` |
| 4 | Something to see: a video, a playable link or a repository. A claim without the work does not count. | `media`, `links` |
| 5 | The author is credited and the original post is linked. | `x.url`, `x.handle`, `x.name` |
| 6 | Nobody's video or picture is copied into this repo. Covers and videos are shown from X's own addresses (`pbs.twimg.com`, `video.twimg.com`), and only from `media.cover` and `media.mp4`. Files in `assets/` come only from our own finished remakes, under `assets/remakes/<id>/`. | `media` |
| 7 | Numbers are X's, with the time we read them. What the author says about their own work (hours, shots, prompts, "one shot") goes in `authorSays` and is shown as their claim. | `stats.at`, `authorSays` |
| 8 | Context that matters is shown: when the author's X bio says they work at OpenAI, or they had the model before launch, the entry says so. | `note` |
| 9 | Plain words in what we write. Say what it is; no slogans ("insane", "game-changer", 炸裂, 王炸 …). Quotes from authors are left as they wrote them. | `title`, `hook`, `what` |
| 10 | Quotes stay short: `proof` is the sentence that says 6.3, and any quote of the post is at most 25 words. | `proof`, `title`, `what` |

### Flags

A post that misses rule 2 or 3 is listed only with a flag that says so, so an exception is always visible in the data. `scripts/refresh.mjs` sets these flags and writes why in `flagNotes`; lint fails on any miss without its flag.

| Flag | Meaning |
|---|---|
| `pre-release` | Posted before the release time; the card says “Early access, posted before launch” |
| `below-bar` | Under 200 views and under 10 likes |
| `post-unavailable` | X no longer shows the post. The work is not shown until the post is back |
| `stats-unverified` | Numbers come from the list, not read from X |
| `link-broken` | A code or demo link does not open |
| `needs-review` | Set by hand: someone should look at it |

### How it was made

A card says how a work was made only with what the author said, in the post or their own reply, and labels it as their claim. Nothing is guessed. The fields:

- `tools`: tools the post names (Blender, three.js, Codex …).
- `vs`: models the post compares against.
- `authorSays`: the author's own claims about time, cost, number of prompts, settings, "one shot", each as `{en, zh}`.
- `prompt`: a short quote of the prompt, at most 25 words, only when the author shared it.

### Title and description

`title` and `what` are ours: a plain title that says what the work is, and one sentence on what it is and what the author says about how it was made, in English and in Chinese. Such an entry carries `"wording": "ours"`. A post that was just imported has no `wording` yet: its title and description are a short quote of the post (at most 25 words), shown in quotes on the cards until someone rewrites them. Lint checks that our English has no CJK characters, our Chinese is Chinese, and neither uses slogans.

### What you can start from, and stacks

Both are computed, never typed in (`scripts/lib.mjs`):

- **What you get** (`sharesOf`): our recipe, the author's code (a repository), a live demo, the author's prompt, or only the author's notes on how. Cards show the first four as badges; `cases/rebuild.md` lists every work that has one of them.
- **Stacks** (`STACKS`): the tools a work names, grouped the way a builder looks for them (Three.js, Blender, WebGL and shaders, game engines, native code, Python, video made in code, HTML and SVG, AI media models, Codex). A stack with at least 10 works gets a page, `cases/stack-<id>.md`.

## Resources

Resources are things you use to make something with GPT‑6.3 Astra: what OpenAI published, style and prompt libraries, the open-source code behind works, tools, guides, benchmarks and in-depth reading. They live in `resources` in the same data file, in the categories listed in `resourceCategories`.

| # | Rule | Field |
|---|---|---|
| R1 | It is made for GPT‑6.3 Astra or with it, and says so. | `evidence` quotes where it says 6.3 |
| R2 | A repository has at least **50 stars**; a post on X at least **200 bookmarks or 500 likes**; a web page names its publisher. Numbers carry the time they were read. | `stats`, `stats.at`, `by` |
| R3 | The author or publisher is credited and the original is linked. A repository states its license, or "no license declared". | `by`, `url`, `license` |
| R4 | We describe it in our own words: what it is and how to use it, one or two sentences each. From other people's text we quote at most 25 words, with a link. No files are copied into this repo. | `what`, `how`, `evidence` |
| R5 | A benchmark says whether the score comes from OpenAI itself or from an independent run. | `selfReported` |
| R6 | Each resource category says once how to use it on Flowith, linked with `utm_content=resources-<category>`. A resource links Flowith itself only when it has its own way (`flowith.path`, `utm_content=<id>`). | `resourceCategories[].use`, `flowith.path` |

`node scripts/refresh.mjs` re-reads stars, licenses, bookmarks and likes and checks that pages still open; anything that drops under the bar is flagged `below-bar` instead of silently staying.

## Pages

`node scripts/build.mjs` writes every page from the data:

- `README.md` (English, the default) and `README.zh-CN.md`: what is new this week, the 60 hottest as a three-column grid of covers, the works you can rebuild, the stacks, what the works tell us, resources to start with, and the category table. Flowith gets one line at the top and its full section at the bottom.
- `cases/<category>.md` and `cases/<category>.zh-CN.md`: every project in that category, sorted the same way (`rank`, 1 = most engagement), 300 to a page; later pages are `cases/<category>-2.md` and so on.
- `RESOURCES.md` and `RESOURCES.zh-CN.md`: every resource, by category.
- `cases/rebuild.md` and `cases/stack-<id>.md` (and `.zh-CN.md`): compact tables, no covers. The stack pages put the works you can rebuild first.
- `INSIGHTS.md` and `INSIGHTS.zh-CN.md`: what the works and their authors' own words say (how many were one prompt, build times, effort settings, stacks, where the views go), computed on every build.
- `CHANGELOG.md`: from `changelog` in the data, newest first.

Each card: the post's cover, linked to the post; how it was made, when the author said; the author and numbers; the post, the MP4, any code or demo link; and, only when Flowith has a matching work, **Make the same on Flowith** or **Make one like it on Flowith**.

The numbers are refreshed every day by `.github/workflows/daily-refresh.yml` (it reads X and GitHub, re-checks links, rebuilds, and commits only if every check passes).

## Suggest a project

The easy way: open an issue with the **Suggest a project** form and paste the post link.

As a pull request:

1. Add an object to `projects` in [`data/projects.json`](data/projects.json). Copy an existing one. `id` is lowercase with dashes; it is also the id on Flowith's Trending on X board, so do not change it later. `category` is one of the ids in `categories`.
2. Run, with Node 20 or later (no install needed):

   ```sh
   node scripts/refresh.mjs      # reads numbers, cover and video from X, checks links, sets flags
   node scripts/lint.mjs         # the rules above
   node scripts/build.mjs        # rebuilds both READMEs and every cases/ page
   node scripts/check-links.mjs  # opens every link and picture
   ```

3. Open the pull request. Do not edit the pages by hand: `node scripts/build.mjs --check` fails when they do not match the data.

To merge a collected list (CSV with `rank, category, author_handle, tweet_url, video_url, code_repo_url, demo_or_other_url, likes, retweets, replies, views, created_at_cst, summary_zh, tweet_text`), run `node scripts/import-csv.mjs <file.csv> --source <id>` and then `refresh.mjs`. Keep the CSV out of the repo; add its `<id>` to `sources`.

## Take my post down

If you made something listed here and want it out, open an issue with the **Take my post down** form, or email support@flowith.cc with the post link. We may ask you to confirm from the X account that posted it. We remove the entry, and its card on Flowith's Trending on X board if it is there, within 48 hours of seeing the request. No reason needed.

## Links back to Flowith

The list reaches Flowith in three places, and nowhere else:

1. **The top and the bottom of the README** say what Flowith adds to works like these (code with Codex or Claude Code, Blender on a cloud Mac, and the top models for pictures, video, voice and music, on one canvas), with three ways in: start on Flowith, Codex and Claude Code on Flowith, or add Flowith to the agent you already use. The share of works that used a separate AI tool for media is computed from `tools`, so the line stays true.
2. **A card links Flowith only while its work is on Flowith's Trending on X board**: "Make one like it on Flowith", to that work's own page there (`flowith.io/community/x/<id>`). `refresh.mjs` reads the board, and `check-links.mjs` fails a link to a work that has left it. No card links a different work, and there is no category default (`flowithLinks` in `scripts/lib.mjs`).
3. **Each category page** has one line to start on Flowith.

Links go only to pages the Flowith app has (`check-links.mjs` keeps a list): it sends unknown paths such as `/models` to the home page. Every flowith.io link is labelled as Flowith; there are no pop-ups or tracking pixels.

Every flowith.io link carries `utm_source=github&utm_medium=awesome&utm_campaign=awesome-gpt-6-3-astra` and `utm_content=<id>` (or `studio-*`, `footer-*`, `category-<id>`, `resources-<category>`, `header`), so we can tell which part brought whom. `check-links.mjs` fails on any flowith.io link without them.

## Recipes

The works that have been on Flowith's Trending on X board get a recipe: `skills/gpt-6-3-astra-cases/recipes/<id>.md`, inside the skill, so an agent that has the skill has the recipes too. The card links it (📖 Recipe), `data/cases.jsonl` gives its address in `recipe`, and `recipes/INDEX.md` is generated.

A recipe has four parts, in order: **The idea**, **What it's built with**, **How the author made it**, **Make one like it on Flowith** (with a starter prompt). It is written from the author's own post (and the code they linked): every quote is the author's exact words, at most 25 words, and nothing is added that the post doesn't support. It credits the author, links the post, and says it is a reference, not the author's tutorial. The Flowith part names only what Flowith has. `lint.mjs` checks the parts, the credit and the length; quotes are checked against the post when the recipe is written. When an author asks us to take their work down, its recipe goes with it.

## For agents

`node scripts/build.mjs` also writes `data/cases.jsonl` (one shown work per line, in page order, with only what the pages show), `data/resources.jsonl` and `llms.txt`. The skill in [`skills/gpt-6-3-astra-cases/`](skills/gpt-6-3-astra-cases/SKILL.md) reads `data/cases.jsonl` from GitHub (`npx skills add flowith-ai/awesome-gpt-6.3-astra`); when you change `agentCase` in `scripts/build.mjs`, change the field table in the skill too. [`AGENTS.md`](AGENTS.md) tells coding agents how to change the list.

## One data file, two places

`data/projects.json` feeds this repo and Flowith's **Trending on X** board. The `id`, `title`, `hook`, `state`, `slug` and `alike` fields are the board's own fields. For maintainers:

```sh
node scripts/build.mjs --batch --out batch.json          # projects with board.export: true, newest first
node scripts/build.mjs --batch --ids a,b --out batch.json  # or just these
```

Projects built on someone's likeness, broadcast footage or a franchise stay off the board (`board.export: false`).

---

<a id="中文"></a>

## 中文

### 收录标准

全部写在 `scripts/lint.mjs` 里自动检查，这里只是说明。

1. 是用 **GPT‑6.3 Astra** 做的，并且原帖或作者自己的回复里这么说了。GPT‑6、6.1、6.2 或没说模型的都不算。`proof` 字段原样引用说 6.3 的那句话。
2. 发在模型发布（2026-12-11 19:11 UTC，北京时间 12-12 03:11）之后；发布前测试期间发的也收，带 `pre-release` 标记，卡片上标「发布前的测试帖」。
3. 查数据时 X 上至少 **200 播放或 10 赞**。
4. 有东西可看：视频、能玩的链接或代码仓库。只有说法没有作品的不收。
5. 写明作者，附原帖链接。
6. 不把任何人的视频或图片拷进仓库。封面和视频直接用 X 自己的地址（`pbs.twimg.com`、`video.twimg.com`）显示，只能写在 `media.cover` 和 `media.mp4` 里。`assets/` 里的文件只来自我们自己做完的复刻，放在 `assets/remakes/<id>/`。
7. 数据用 X 的数，写明查的时间。作者自己说的数字（花了几小时、几个镜头、几句提示词、「一次做成」）放进 `authorSays`，页面上标「作者自述」。
8. 作者的 X 简介写着在 OpenAI 工作，或者发布前就拿到了模型，条目里用 `note` 写明。
9. 我们自己写的部分说人话，说清楚是什么，不写口号（炸裂、王炸、颠覆、insane……）。引用作者原话时保留原样。
10. 引用都要短：`proof` 只留说 6.3 的那一句，引用帖子原文不超过 25 个词。

### 标记

不满足第 2、3 条的条目必须带上对应标记，例外在数据里一眼能看到。`scripts/refresh.mjs` 自动打标记，原因写在 `flagNotes` 里；缺标记时 lint 会报错。标记有：`pre-release`（发在模型发布前，卡片上标「发布前的测试帖」）、`below-bar`（不到 200 播放也不到 10 赞）、`post-unavailable`（X 上看不到了；帖子恢复之前不展示）、`stats-unverified`（数字来自清单，没从 X 读到）、`link-broken`（代码或演示链接打不开）、`needs-review`（手动标：要人看一下）。

### 怎么做的

卡片上的「怎么做的」只写作者自己说过的（原帖或作者自己的回复），标成「作者自述」，不猜。字段：`tools`（帖子里点名的工具）、`vs`（对比的模型）、`authorSays`（作者自己说的用时、花费、几句提示词、设置、「一次做成」）、`prompt`（作者公开的提示词，只引不超过 25 个词的短句）。

### 标题和简介

`title` 和 `what` 是我们自己写的：标题说清楚做的是什么，简介一句话讲它是什么、作者说是怎么做的，中英文各一份，这样的条目带 `"wording": "ours"`。刚导入、还没改写的条目没有 `wording`，标题和简介是原帖的短摘录（不超过 25 个词），卡片上加引号显示，等人改写。lint 会检查：英文里没有中日韩文字，中文确实是中文，两种语言都不用口号词。

### 能照着做的程度和技术栈

两者都是算出来的，不手填（`scripts/lib.mjs`）：

- **附了什么**（`sharesOf`）：我们写的做法、作者的代码（仓库）、在线演示、作者的提示词，或者只有作者说的做法。前四种在卡片上显示成标记；`cases/rebuild.zh-CN.md` 列出所有带其中一种的作品。
- **技术栈**（`STACKS`）：按作品点名的工具归类（Three.js、Blender、WebGL 和 Shader、游戏引擎、原生代码、Python、用代码做视频、HTML 和 SVG、AI 媒体模型、Codex）。满 10 个作品的技术栈有自己的页面 `cases/stack-<id>.zh-CN.md`。

### 资源

资源是用 GPT‑6.3 Astra 做东西时用得上的东西：OpenAI 发布的文档、风格和提示词库、作品背后的开源代码、工具、教程、评测和深度文章。放在同一个数据文件的 `resources` 里，分类见 `resourceCategories`。

1. 必须是为 GPT‑6.3 Astra 做的或用它做的，并且写明了。`evidence` 原样引用说 6.3 的那句。
2. 代码仓库至少 **50 星**；X 帖子至少 **200 收藏或 500 赞**；网页要写明发布方。数字写明查的时间。
3. 写明作者或发布方，附原链接。仓库写清许可证，没有的标「未声明许可证」。
4. 用我们自己的话写一两句「这是什么、怎么用」。引用别人的原文不超过 25 个英文词，附链接。不往仓库里拷任何文件。
5. 评测写明分数是 OpenAI 自报还是第三方跑的（`selfReported`）。
6. 每个资源分类说一次怎么在 Flowith 上用，链接带 `utm_content=resources-<分类>`。单份资源只有自己有专门用法时（`flowith.path`）才单独链 Flowith。

`refresh.mjs` 每天重新读星数、许可证、收藏和赞，检查网页还能不能打开；掉到门槛以下的打 `below-bar` 标记。

### 页面

`node scripts/build.mjs` 从数据生成全部页面：`README.md`（英文，默认）和 `README.zh-CN.md` 放本周新增、最热的 60 条（三列封面网格）、可以照着做的、技术栈、从作品里看出的规律、资源入门和分类目录（Flowith 在顶部只占一行，完整介绍在底部）；`cases/rebuild.md`、`cases/stack-<id>.md` 是不带封面的紧凑表格；`INSIGHTS.md` 和 `INSIGHTS.zh-CN.md` 每次生成时从数据现算；`RESOURCES.md` 和 `RESOURCES.zh-CN.md` 放全部资源；`CHANGELOG.md` 是更新日志；`cases/<分类>.md` 和 `cases/<分类>.zh-CN.md` 放该分类全部条目，按 `rank`（互动热度，1 最高）排，每页 300 条，后面的页是 `cases/<分类>-2.md` 等。每张卡片：原帖封面（点开是原帖）、作者和数据、原帖 / MP4 / 代码或演示链接，以及 Flowith 上有对应作品时的「在 Flowith 做同款」或「在 Flowith 做个类似的」。

### 投稿

开一个 issue，选 **Suggest a project** 表单，贴上帖子链接就行。也可以直接改 `data/projects.json` 提 PR，然后依次跑 `refresh.mjs`、`lint.mjs`、`build.mjs`、`check-links.mjs`（Node 20 以上，不用装依赖）。页面都是生成的，不要手改。

合并整理好的清单（CSV）：`node scripts/import-csv.mjs <文件.csv> --source <来源 id>`，再跑 `refresh.mjs`。CSV 本身不进仓库，来源 id 写进 `sources`。

### 撤下

作者不想被收录的，用 **Take my post down** 表单开 issue，或者把帖子链接发到 support@flowith.cc。我们可能请你用发帖的那个 X 账号确认一下。看到后 48 小时内删掉这一条；如果它也在 Flowith「X 上正火」板块上，一起撤下。不需要理由。

### 怎么带回 Flowith

清单只在三个地方链到 Flowith：① README 开头和末尾，讲清楚 Flowith 能给这类作品补上什么（Codex 或 Claude Code 写代码、云端 Mac 上的 Blender、图片视频配音音乐的主流模型，全在一张画布上），给三个入口：在 Flowith 开始做、Flowith 上的 Codex 和 Claude Code、把 Flowith 装进你在用的 Agent；「另开 AI 工具做素材」的比例按 `tools` 现算。② 卡片只在作品正在 Flowith「X 上正火」板块上时才链，写「在 Flowith 做个类似的」，指向这件作品在板块上自己的页面（`flowith.io/community/x/<id>`）；`refresh.mjs` 读板块，下榜了 `check-links.mjs` 会报错。不链别的作品，不按分类兜底。③ 每个分类页有一句在 Flowith 开始做的入口。链接只指向 Flowith 真有的页面（Flowith 会把 `/models` 这类不存在的地址送回首页），都写明是 Flowith，不弹窗、不加追踪像素。所有 flowith.io 链接都带 `utm_source=github&utm_medium=awesome&utm_campaign=awesome-gpt-6-3-astra`，外加 `utm_content`（`<id>`、`studio-*`、`footer-*`、`category-<分类>`、`resources-<分类>` 或 `header`）。

### 做法卡

上过 Flowith「X 上正火」的作品有一份做法卡：`skills/gpt-6-3-astra-cases/recipes/<id>.md`，放在 skill 里，装了 skill 的 Agent 也就有了做法卡。卡片上链接它（📖 做法），`data/cases.jsonl` 的 `recipe` 字段给出地址，`recipes/INDEX.md` 自动生成。做法卡分四段，顺序固定：这是什么、用什么做的、作者怎么做的、在 Flowith 上做一个类似的（附起手提示词）。只依据作者自己的帖子（和他附的代码）：引用都是作者原话、不超过 25 个词，帖子里没有的不写。写明作者、附原帖，并说明这是参考、不是作者的官方教程。Flowith 那一段只写 Flowith 真有的东西。`lint.mjs` 检查四段、署名和长度；引用在写做法卡时对照原帖检查。作者要求撤下作品时，做法卡一起撤。

### 给 Agent 用

`node scripts/build.mjs` 同时生成 `data/cases.jsonl`（每行一个展示中的作品，顺序和页面一致，只放页面上有的内容）、`data/resources.jsonl` 和 `llms.txt`。[`skills/gpt-6-3-astra-cases/`](skills/gpt-6-3-astra-cases/SKILL.md) 里的 skill 从 GitHub 读 `data/cases.jsonl`（`npx skills add flowith-ai/awesome-gpt-6.3-astra`）；改了 `scripts/build.mjs` 里的 `agentCase`，skill 里的字段表也要一起改。[`AGENTS.md`](AGENTS.md) 告诉编程 Agent 怎么改这份清单。

### 和板块共用一份数据

`data/projects.json` 里的 `id`、`title`、`hook`、`state`、`slug`、`alike` 就是板块的字段。`node scripts/build.mjs --batch --out batch.json` 导出板块批次，交给板块的发布工具。涉及真人肖像、比赛转播画面或他人 IP 的不上板块（`board.export: false`）。
