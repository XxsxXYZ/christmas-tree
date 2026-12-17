# 🎄 手势交互 3D 照片圣诞树

一棵由金色/暖白发光粒子、拍立得照片和一颗带封面大图的五角星组成的 3D 圣诞树。
可以用摄像头手势控制，也可以用鼠标/触屏操控。纯前端、无后端、无数据库、无 API Key，摄像头画面只在浏览器本地处理。

> 基于 GitHub 开源项目 [moleculemmeng020425/christmas-tree](https://github.com/moleculemmeng020425/christmas-tree)（MIT）改造，保留了原项目的粒子形态与手势识别核心逻辑，并补齐了金色暖白树、树顶封面、飘雪、点击放大、照片自动扫描、移动端竖屏与鼠标/触屏备用交互。

## 在线体验

- **主站（GitHub Pages，推荐）**：<https://xxsxxyz.github.io/christmas-tree/>
- **短链（Surge，自动跳转至主站）**：<https://merry-photo-tree.surge.sh>

> 手机上首次打开会请求摄像头权限；不允许也完全不影响看照片、拖拽旋转和缩放。摄像头必须在 `https://` 或 `localhost` 下才能使用。

## 效果与功能

- **金色圣诞树**：桌面端 15,000 个、手机端 8,500 个金色/暖白粒子，Bloom 辉光、深夜星空、渐变夜空、飘雪、暖色彩灯、礼物盒与彩球。
- **树顶五角星封面**：`top.jpg` 显示在树顶发光五角星正中；树顶星会一直朝向镜头，点它同样可以放大查看。
- **拍立得照片**：树身照片每一张生成一张卡片，聚合时照片朝向镜头且只显示正面一半，不在轮廓边缘留侧立薄片；转头即可看到另一侧。
- **点击放大**：点击任意照片卡或树顶封面打开大图，显示完整原图；再点任意位置、右上角 `×` 或按 `Esc` 关闭。
- **手势控制**：

  | 手势 | 效果 |
  | --- | --- |
  | ✊ 握拳 `Closed_Fist` | 所有粒子和照片聚合成完整圣诞树 |
  | 🖐 张开手掌 `Open_Palm` | 圣诞树炸裂成漫天飞舞的粒子与照片，形成旋转星河 |
  | 👋 手掌左右移动 | 手向左，树向左转；手向右，树向右转；手回到中间即停 |
  | 没有手/没有摄像头 | DEBUG 预览会提示状态；鼠标/触屏拖拽旋转、滚轮/双指缩放始终可用 |

- **DEBUG 预览**：右下角 `DEBUG` 按钮打开本地摄像头画面，叠加手部骨架与识别状态；`LIVE TRACKING` 面板只是预览，开关它不会重复申请摄像头。
- **移动端适配**：竖屏、横屏、平板、桌面都有独立布局；处理刘海安全区；手机自动降低粒子数/雪量/像素比。
- **文案可改**：标题和祝福语集中在 `src/content.ts`。
- **照片只有文件夹是配置**：照片数量不写死，开发服务器和每次构建都会自动扫描 `public/photos/`。

## 本地运行

环境要求：Node.js 18+（推荐 20/22/24）和 npm。

```bash
npm install
npm run dev       # 本地开发，默认 http://localhost:5173/
npm run build     # 生产构建，输出到 dist/
npm run preview   # 本地预览生产构建
npm run lint      # 可选：ESLint 检查
```

> Windows PowerShell 如果提示“无法加载 npm.ps1”，可以直接用 `npm.cmd install` / `npm.cmd run dev`，或在 CMD 中执行。

## 以后只换照片怎么做（最短版）

1. 打开 `public/photos/`。
2. 把**树顶封面大图**覆盖保存为 `top.jpg`。
3. 把**树身照片**按顺序保存为 `1.jpg`、`2.jpg`、`3.jpg`……（删掉照片后编号可以不连续，程序会自动跳过空号）。
4. 本地预览：`npm run dev`（照片变动会自动刷新页面，不需要重启）。
5. 发布上线：`npm run build` 后按下面任意一种方式部署；如果使用本项目的 GitHub Pages，直接提交并推送即可自动发布。

**不需要修改任何照片数量常量或环境变量。** 照片数量、排序、卡片数量全部自动生成。

照片建议：

- 正方形或 4:3，单张 ≤ 500KB；支持 `.jpg` / `.jpeg` / `.png` / `.webp` / `.avif`，树顶封面优先使用 `top.jpg`（也兼容 `top.png` 等）。
- 卡片窗口是正方形，4:3 等非正方形照片会**居中裁切（cover）**展示，不会拉伸；点击放大时看到的是完整原图。
- `top.jpg` 只用于树顶五角星，不会重复出现在树身。
- 超过 500KB、命名不符合规则、同编号重复文件、缺少 `top.jpg` 等情况，构建终端会打印警告，页面也会出现可关闭的提示；未按规则命名的图片会被忽略。
- `public/photos/` 里当前保留的是上游仓库的 32 张相同人物占位图（`top.jpg` 与 `1.jpg`–`31.jpg`），正式分享前请替换成你有权使用的照片。

## 自定义祝福语和画面参数

编辑 `src/content.ts` 即可修改页面标题、顶部祝福语、统计标签和操作提示：

```ts
export const SITE_TITLE = 'Merry Christmas';
export const BLESSING_TEXT = 'Merry Christmas & Happy New Year ✨';
```

想调整粒子数量、颜色、树的大小、树顶星大小等，改 `src/config.ts` 里的 `CONFIG`（一般不需要）。手势映射和摄像头逻辑在 `src/components/GestureController.tsx`。

## 部署：拿到永久 HTTPS 链接

项目已经为四个平台准备好配置，所有平台的构建命令都是 `npm run build`，发布目录都是 `dist/`，不需要任何环境变量或 API Key。Vite 使用 `base: './'`，所以放在 GitHub Pages 的子路径下也能正常加载全部资源和照片。

### 1. GitHub Pages（本项目当前主站）

当前仓库已经包含 `.github/workflows/deploy-pages.yml`。把代码推送到自己的 GitHub 仓库的 `main` 分支后：

1. 打开仓库 **Settings → Pages**。
2. 把 **Build and deployment → Source** 设为 **GitHub Actions**。
3. 打开 **Actions**，等待 `Deploy to GitHub Pages` 工作流完成。
4. 网址为 `https://<你的用户名>.github.io/<仓库名>/`。之后每次 `git push` 都会自动重新构建和发布。

> 免费 GitHub 账号部署 Pages 需要公开仓库；如果之后要放个人隐私照片，请先确认自己接受照片随仓库公开，或改用 Vercel/Netlify 连接私有仓库。

### 2. Vercel

**网页方式（最稳）**

1. 先把本项目推送到你自己的 GitHub 仓库。
2. 打开 <https://vercel.com/new>，用 GitHub 登录并 Import 这个仓库。
3. Framework Preset 会自动识别为 **Vite**；Build Command 为 `npm run build`，Output Directory 为 `dist`（项目里的 `vercel.json` 也已写好）。
4. 点击 **Deploy**，完成后得到 `https://<项目名>.vercel.app`。以后每次推送主分支会自动部署。

**命令行方式（不经过 GitHub）**

```bash
npm install -g vercel
vercel login
npm run build
vercel --prod
```

首次执行 `vercel` 时按提示选择项目目录和设置即可，最终会输出 HTTPS 链接。

### 3. Netlify

**网页导入 GitHub（自动部署）**

1. 打开 <https://app.netlify.com/start>，用 GitHub 登录并选择仓库。
2. Build command 填 `npm run build`，Publish directory 填 `dist`（项目里的 `netlify.toml` 也已写好）。
3. 点击 **Deploy site**，得到 `https://<项目名>.netlify.app`。

**临时快速上传**：执行 `npm run build` 后，把整个 `dist/` 文件夹拖到 <https://app.netlify.com/drop>。

**命令行方式**

```bash
npm install -g netlify-cli
netlify login
npm run build
netlify deploy --prod --dir=dist
```

### 4. Surge（短链 / 备用）

本机已有一个可用的 Surge 账号，凭据保存在本地 `deploy/surge-account.json`（已加入 `.gitignore`，**不要提交或发给别人**）。`npm run deploy:surge` 会执行完整的 `dist/` 上传：

```bash
npm run build
npm run deploy:surge                 # 发布到 merry-photo-tree.surge.sh
npm run deploy:surge -- 你的域名.surge.sh
```

当前 `https://merry-photo-tree.surge.sh` 是一个自动跳转到 GitHub Pages 主站的短链（从国内网络向 Surge 上传完整 31MB 项目只有约 10KB/s，完整上传要半小时以上，所以主站放在 GitHub Pages，Surge 只承载一个很小的跳转页）。如果运行上面的完整上传命令，该短链会被替换为完整站点，之后访问速度取决于 Surge CDN 到你所在地区的网络。

如果换了台电脑想部署到 Surge：先 `npm install`，再执行 `npx surge login`（或 `npx surge token` 获取 token 并设置环境变量 `SURGE_TOKEN`），然后运行 `npm run deploy:surge`。`deploy/surge-account.example.json` 是本地凭据文件格式示例。

### 部署后的自检

- 打开页面看到完整金色圣诞树、树顶五角星封面和照片卡片。
- 允许摄像头后，右下角状态变为“手势识别就绪”，打开 `DEBUG` 能看到本地画面和手部骨架。
- 拒绝摄像头后，状态显示“摄像头未授权”，鼠标拖拽能旋转、滚轮能缩放、点击照片能放大。
- 手机竖屏打开：标题、状态、树、提示和按钮不重叠、不横向滚动。

## 项目结构

```text
.
├── public/
│   ├── photos/                     # 只改这里：top.jpg + 1.jpg、2.jpg…
│   ├── mediapipe/wasm/             # 本站自带的 MediaPipe WASM（CDN 不可用时兜底）
│   ├── models/gesture_recognizer.task
│   └── favicon.svg
├── src/
│   ├── App.tsx                    # 页面骨架、UI、灯箱状态
│   ├── App.css / index.css        # 视觉样式与响应式布局
│   ├── content.ts                 # ★ 标题、祝福语、操作提示
│   ├── config.ts                  # 颜色、粒子数量、相机等视觉参数
│   ├── photos.ts                  # 自动扫描结果 → 可用图片 URL
│   ├── types.ts
│   ├── vite-env.d.ts
│   ├── components/
│   │   ├── GestureController.tsx  # MediaPipe 手势 + DEBUG 摄像头面板
│   │   └── PhotoLightbox.tsx      # 点击放大
│   └── scene/
│       ├── Experience.tsx         # 相机、OrbitControls、星空、灯光、Bloom
│       ├── Foliage.tsx            # 金色/暖白粒子树（原项目粒子核心）
│       ├── PhotoOrnaments.tsx     # 树身拍立得（懒加载、正反双面、点击）
│       ├── TopStar.tsx            # 发光五角星 + 封面大图
│       ├── Snowfall.tsx           # 飘雪
│       ├── ChristmasElements.tsx  # 礼物盒/彩球/糖果杖
│       ├── FairyLights.tsx        # 彩灯
│       ├── textures.ts            # 纹理缓存、正方形裁切
│       └── shapes.ts              # 圆角相框与径向光斑
├── vite-plugins/photo-manifest.ts # 自动扫描 public/photos 的 Vite 插件
├── scripts/deploy-surge.mjs       # Surge 一键发布
├── deploy/surge-account.example.json
├── .github/workflows/deploy-pages.yml
├── vite.config.ts
├── vercel.json / netlify.toml
└── package.json
```

## 工作原理（给维护者）

- **照片自动扫描**：`vite-plugins/photo-manifest.ts` 在开发服务器启动、照片增删改、以及每次 `npm run build` 时扫描 `public/photos/`，生成虚拟模块 `virtual:photos`。应用运行时读取该清单，因此代码里没有 `TOTAL_NUMBERED_PHOTOS` 或 `VITE_TOTAL_PHOTOS`。
- **开发自动刷新**：`npm run dev` 期间向 `public/photos/` 添加、替换、删除图片，开发服务器会自动刷新页面。
- **缓存刷新**：每张照片 URL 带内容哈希参数 `?v=xxxx`，替换同名照片后重新构建不会拿到旧缓存。
- **懒加载**：只有转向镜头这一侧的照片（以及打开大图时）才会真正发起图片加载；散开成星河时才加载全部。内容相同的照片按哈希去重，只下载一次。
- **本地推理 + CDN 加速**：模型推理完全在浏览器本地进行，视频和识别结果不上传。`public/mediapipe/` 和 `public/models/` 各自保留一份完整资源作为兜底；构建部署后，WASM 优先从版本锁定的 unpkg 读取（失败/20 秒超时后回退本站），模型同时从 Google Storage 和本站下载（本站晚 1.5 秒启动）、谁先完成用谁。本地开发（`npm run dev`）只用本站资源。摄像头被拒绝时不会请求模型/WASM。GPU delegate 不可用时自动回退 CPU。更新 `@mediapipe/tasks-vision` 时记得同步修改 `GestureController.tsx` 里的 `MEDIAPIPE_VERSION`。
- **手势顺序**：先申请摄像头，再加载模型；`DEBUG` 开关只改变预览面板显隐，不会重新初始化摄像头。
- **手势方向**：MediaPipe 读取的是未镜像的原始帧，而预览画面做了镜像，所以手腕 `x > 0.5`（手在物理左侧）时增大方位角，让树跟着向左转。
- **竖屏相机**：竖屏/方形/横屏分别使用不同相机距离；同一类布局内的地址栏高度变化不会重置用户视角。

## 已验证

- `npm run build`、`npm run lint` 通过；`npm run preview` 与子路径静态托管（模拟 GitHub Pages `/christmas-tree/`）均可加载全部资源。
- GitHub Pages 在线站与 Surge 短链均已实际打开验证：在线站使用真实 MediaPipe 模型 + 虚拟摄像头手势视频识别出 `Open_Palm`（散开）和 `Closed_Fist`（聚合）；DEBUG 预览、手部骨架和状态文案正常。
- 拒绝摄像头权限时不会请求模型/WASM；鼠标拖拽、滚轮缩放、点击照片放大均正常。
- Playwright 检查了 1920×1080、1440×900、1366×768、1280×720、1024×768、768×1024、390×844、360×740、320×568、844×390 横屏等尺寸，无横向滚动和主要控件重叠。

## 说明与限制

- 手势识别会受光线、手掌朝向和摄像头角度影响；识别不到时请把手掌正对镜头、保持约 30–60cm 距离。
- 拒绝或没有摄像头时，形态切换仍可用右下角的“散成星河 / 聚合成树”按钮，旋转/缩放用鼠标或触屏。
- 本项目不包含后端、数据库、账号系统、统计或上传接口；没有 API Key。构建后首次开启手势识别时会从公共 CDN 获取 MediaPipe WASM/模型（失败自动改回本站自带的同一份文件）；摄像头画面和识别结果始终只在浏览器本地处理，不会上传到这些 CDN 或任何服务器。CDN 较慢或被网络屏蔽时，首次开启手势可能需要等待十几秒到数十秒；期间看照片、旋转、缩放和手动按钮都正常。
- 免费托管平台的链接不会主动过期，但平台政策可能变化；长期公开分享建议绑定自己的域名并保留源码仓库。
- `public/photos/` 初始占位图沿用上游仓库，仅用于演示；正式分享前请替换。

## 许可证与致谢

- 原项目：[moleculemmeng020425/christmas-tree](https://github.com/moleculemmeng020425/christmas-tree)，README 声明 MIT；上游仓库没有单独的 `LICENSE` 文件，本项目补充了标准的 [MIT License](LICENSE)，并保留原作者版权声明。
- MediaPipe Tasks Vision（Apache-2.0）：<https://github.com/google-ai-edge/mediapipe>。`public/mediapipe/` 中的 WASM 来自 npm 包 `@mediapipe/tasks-vision@0.10.22-rc.20250304`，手势模型来自 Google MediaPipe 官方模型。
- React、Three.js、@react-three/fiber、@react-three/drei、@react-three/postprocessing、maath 等依赖见 `package.json`，均通过 npm 安装。

圣诞快乐！🎄✨
