# 你的灵魂老家在哪座城市

48 道生活化单选题的趣味人格测试：六维计分，匹配全球 47 座城市，结果页可截图 / 下载分享卡片。

纯静态单页应用，**没有后端、没有数据库、没有任何 API 调用**，所有数据与逻辑都在这一个工程里。

---

## 1. 目录结构

```
soul-city-site/
├── public/                     # 站点源文件（部署内容就是它，或 build 后的 dist/）
│   ├── index.html              # 页面结构：封面 / 答题 / 计算中 / 结果 四个视图
│   ├── favicon.svg
│   └── assets/
│       ├── css/
│       │   └── styles.css      # 全部样式（变量、封面、答题、结果、海报、响应式）
│       └── js/
│           ├── data.js         # 数据层：六维定义、48 道题、47 座城市、计分与匹配算法
│           └── app.js          # 交互层：视图切换、答题进程、结果渲染、分享卡片、存档
├── build.js                    # 构建：public/ → dist/（原样复制，不压缩不改写）
├── server.js                   # 零依赖本地预览服务器
├── package.json
├── vercel.json                 # Vercel 构建配置
├── .gitignore
└── README.md
```

页面用原生 JS 实现，**没有 React / Vue / 任何组件框架**，因此不存在 `.jsx` / `.tsx` 组件文件，也没有 npm 运行时依赖。

---

## 2. 各功能对应的代码位置

| 功能 | 文件 | 关键内容 |
| --- | --- | --- |
| 48 道题目 | `data.js` | `var QUESTIONS`，每题带板块 `b`、题干 `q`、四个选项（文案 / 维度 / 权重） |
| 47 座城市结果数据 | `data.js` | `var CITIES`，每城含中英文名、地区、绰号、六维向量 `v`、专属文案 `line`、标签、性格特点、匹配理由、隐藏优势、趣味彩蛋 |
| 六维人格计算 | `data.js` | `computeScores()`：按维度累加加权分，`raw / 6.2` 归一化并 clamp 到 ±1；`AXIS_W` 为六维权重 |
| 城市匹配算法 | `data.js` | `matchCity()`：余弦相似度为主、欧氏距离兜底；匹配度 `55 + 43*sim`，clamp 60–97；`second` 为“第二故乡” |
| 测试进度保存 / 继续作答 | `app.js` | `saveProgress()` / `loadProgress()`，键 `soulcity.progress.v2`（localStorage，仅本机浏览器） |
| 结果生成 | `app.js` | `finish()` → `renderResult()`，渲染匹配度环形、六维条、四段文案、第二故乡 |
| 分享卡片 | `app.js` | `drawPoster()`：Canvas 1080×1560 手绘海报；`savePoster()` 通过 `toBlob` + `<a download>` 下载 PNG |
| 复制文案 | `app.js` | `copyText()`：优先 `navigator.clipboard`，失败回落 `execCommand('copy')`；`shareText()` 生成文案 |

---

## 3. 平台依赖核查

| 检查项 | 结论 |
| --- | --- |
| 后端服务 | **无**。没有任何 `fetch` / XHR / 服务端接口调用 |
| 数据库 | **无**。题目、城市、文案全部内联在 `data.js` |
| 登录 / 用户体系 | **无**。首页标注“无需登录” |
| 豆包平台接口 | **无**。已移除原字体 CDN（`miaoda.feishu.cn`），代码中不含 `doubao` / `feishu` / `lark` 任何引用 |
| 外部资源 | 仅 Google Fonts（Noto Serif SC / Noto Sans SC）。属于可选美化资源，加载失败自动回退到系统字体栈，**不影响任何功能** |
| 浏览器本地能力 | `localStorage`（进度）、`Canvas`（分享卡片）、`Clipboard API` + `execCommand` 兜底（复制）、`Blob` 下载（保存图片）。Cloudflare Pages / Vercel 均为 HTTPS，四项能力都可用 |
| 动态数据 | 无。结果完全由本地算法算出 |

---

## 4. 功能自测记录（拆分后实测）

- 完整答完 48 题 → 结果页正常（城市、匹配度、第二故乡、3 个标签、四段文案、六维条齐全）
- 答题中途刷新页面 → 首页出现“继续作答”，点击后回到原题号
- 分享卡片：Canvas 输出 1080×1560，PNG 数据正常
- 复制文案：点击后出现“已复制，去粘贴吧”
- “再测一次”：回到第 01/48 题，选项重新生成
- 390px 宽度下封面与答题页无横向溢出
- 浏览器控制台无报错

---

## 5. 本地运行

需要 Node.js ≥ 18（仅用于构建脚本和预览服务器，产物本身是纯静态）。

```bash
npm run dev       # 预览 http://localhost:4173（直接服务 public/）
npm run build     # 生成 dist/
npm run preview   # 预览构建产物 http://localhost:4173
```

不想用 Node 也可以：任意静态服务器指向 `public/` 即可，例如 `python3 -m http.server 4173 --directory public`。

---

## 6. 部署

### Cloudflare Pages

- 连接 Git 仓库（或直接 `npx wrangler pages deploy dist`）
- Build command：`npm run build`
- Build output directory：`dist`
- Node 版本：18 或 20（`package.json` 已声明 `engines.node >= 18`）
- 无需环境变量、无需 KV / D1 / R2 等任何 Cloudflare 产品

### Vercel

```bash
npm i -g vercel
vercel --prod
```

`vercel.json` 已配置 `buildCommand: npm run build`、`outputDirectory: dist`、`framework: null`，导入仓库后默认即可用。

### 其它静态托管

把 `dist/` 整个目录上传即可（index.html 在根目录，无需额外路由规则）。

---

## 7. 说明

- 当前版本是 **47 座城市**（早期沟通里提到的 44 座已扩充为 47：新增汕尾、澳门、台北等）。
- 题目、结果文案、UI 样式、评分逻辑与线上版本完全一致，拆分只做文件组织，没有改动任何内容。
- 结果为趣味内容，非专业心理诊断；城市形象仅为创作设定。

---

## 8. 移动端选项状态修复（2026-11-27）

- 选项按钮各自记录所属题号（`data-qi`），换题动画期间点击旧选项会被丢弃，不会把答案写到新题上。
- 每道题渲染时按 `state.answers[当前题]` 重建选项，新题默认全部未选中；返回上一题按存档恢复选中。
- `:hover` / `:active` 样式收进 `@media (hover:hover) and (pointer:fine)`，触摸设备不再残留上一题的悬停高亮；同时关闭 `-webkit-tap-highlight-color`。
- 新题绘制完成后立即解除答题锁（原先要等 560ms），避免连点时“点了没反应”。
- 计分与匹配逻辑未改动，同答案复算结果一致（西雅图 74% / 第二故乡布拉格 66%）。
