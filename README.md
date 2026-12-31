# 方寸工具箱 · Fangcun Toolbox

> 顺手的小工具，都在方寸之间。

一个**纯本地、离线可用的中文小工具集合**：原生 HTML + CSS + JavaScript，零框架、零构建、零后端、零追踪。所有计算和文件处理都在浏览器里完成，不上传任何数据。

## 功能

- **26 个工具**，覆盖文本、开发、图片、计算四类（v1.1 新增：正则测试、进制转换、颜色转换、JWT 解码、CSV 转 JSON / Markdown、单位换算、图片加水印）
- **纯本地**：无后端、无数据库、无统计、无外部 CDN / 字体 / 网络请求
- **双击即用**：直接打开 `index.html` 即可（`file://` 下可用）；也可以部署到 GitHub Pages
- **搜索、分类筛选、收藏、最近使用**（保存在浏览器 localStorage）
- **深色 / 浅色主题**、移动端响应式、键盘可达（按 `/` 聚焦搜索）
- **核心逻辑与界面分离**，纯函数由 Node 内置测试覆盖（`node --test`）
- **PWA**：`manifest` + Service Worker，可安装、离线访问（http/https 下）
- **单文件构建**：一个 HTML 文件包含全部功能，方便分享与分发

## 界面预览

![首页（浅色）](screenshots/home-light.png)

| 深色主题 | 文本对比 |
| --- | --- |
| ![深色主题首页](screenshots/home-dark.png) | ![文本对比](screenshots/tool-diff.png) |

| JSON 格式化 | 贷款计算 |
| --- | --- |
| ![JSON 格式化](screenshots/tool-json.png) | ![贷款计算](screenshots/tool-loan.png) |

| 正则表达式测试 | 单位换算 |
| --- | --- |
| ![正则表达式测试](screenshots/tool-regex.png) | ![单位换算](screenshots/tool-units.png) |

<img src="screenshots/mobile-home.png" alt="移动端首页" width="300"> <img src="screenshots/mobile-text-stats.png" alt="移动端文本统计" width="300">

## 工具清单

| 分类 | 工具 | 说明 |
| --- | --- | --- |
| 文本 | 文本统计 | 字符、非空白字符、汉字、英文单词、数字、行数、UTF-8 字节数，实时统计 |
| 文本 | 文本对比 | 行级 diff，高亮新增 / 删除行，可忽略首尾空白与大小写，结果可复制 / 下载 |
| 文本 | 文本脱敏 | 手机号、身份证号、邮箱、银行卡号一键打码，可逐项开关 |
| 文本 | 命名与大小写转换 | 全大写 / 全小写 / Title Case / Sentence case / camelCase / PascalCase / snake_case / kebab-case / CONSTANT_CASE |
| 文本 | 人民币大写 | 金额转财务规范中文大写，支持负数、千分位、¥ / RMB 前缀 |
| 文本 | 列表去重排序 | 逐行去重、按中文规则排序（数字按数值比较）、去空白、去空行 |
| 文本 | CSV 转 JSON / Markdown | 解析 CSV（引号、引号内换行与逗号、`""` 转义、BOM、多种分隔符），输出 JSON 对象数组或 Markdown 表格 |
| 开发 | JSON 格式化 | 美化 / 压缩 / 校验；保留长整数、重复键、转义与 `1.0e3` 写法 |
| 开发 | Base64 编解码 | UTF-8 文本编码 / 解码，支持中文与表情，非法输入给出中文提示 |
| 开发 | URL 编解码 | 组件模式（encodeURIComponent）/ 完整地址模式（encodeURI），可选 `+` 视为空格 |
| 开发 | 时间戳转换 | 秒 / 毫秒时间戳与日期时间互转，输出本地、UTC、ISO 8601 与星期 |
| 开发 | UUID 生成 | 批量生成 RFC 4122 v4 UUID，可大写、可去连字符 |
| 开发 | 密码生成器 | 自定义长度与字符类别，密码学安全随机数，可排除易混淆字符 |
| 开发 | 哈希计算 | MD5 / SHA-256，纯 JS 同步实现，按 UTF-8 编码 |
| 开发 | 二维码生成 | 文本 / 网址转二维码，可调容错级别、尺寸、前景色 / 背景色，下载 PNG |
| 开发 | 正则表达式测试 | 测试正则匹配与替换：高亮匹配、列出位置与分组（含命名分组）、支持 `$1` / `$<name>` 替换，可切换 g / i / m / s / u 标志 |
| 开发 | 进制转换 | 2–36 进制互转，BigInt 精确计算大整数，支持 `0x` / `0b` / `0o` 前缀与自定义目标进制 |
| 开发 | 颜色转换 | `#hex` / `rgb()` / `hsl()` 互转（含透明度），给出相对亮度与 WCAG 对比度 |
| 开发 | JWT 解码 | 解码 Header / Payload，展示签名、算法与签发 / 过期 / 生效时间，判断是否过期（不验签） |
| 图片 | 图片压缩与格式转换 | 本地压缩、缩放、JPEG / PNG / WebP 转换，显示前后体积与尺寸 |
| 图片 | 图片加水印 | 给图片加文字水印：位置（四角 / 居中 / 平铺）、字号、颜色、不透明度，导出 PNG / JPEG |
| 计算 | 日期计算 | 两个日期相差天数 / 周数 / 年月日；或某日期加 / 减天、周、月、年 |
| 计算 | 贷款计算 | 等额本息 / 等额本金：月供、总利息、还款总额与完整还款明细，可导出 CSV |
| 计算 | 身份证号校验 | 18 位校验码（GB 11643）与 15 位旧号码；解析出生日期、性别、年龄、省份 |
| 计算 | 随机抽签与分组 | 从名单随机抽取，或按组数 / 每组人数随机分组（人数最多相差 1） |
| 计算 | 单位换算 | 长度、重量、温度、面积、体积、速度、数据存储、时间八类单位互转，并列出同类别全部换算 |

## 快速开始

不需要 `npm install`，项目没有运行时依赖。

```text
方式一：直接双击 index.html，用浏览器打开（file:// 下全部功能可用）

方式二：本地静态服务器（PWA、剪贴板等浏览器能力更完整）
  python -m http.server 8080
  然后打开 http://localhost:8080
```

> 提示：`file://` 下 Service Worker 不会注册（浏览器限制），这是预期行为，不影响任何工具使用。

## 运行测试

需要 Node.js 20+（开发时使用 Node.js 24）。测试使用 Node 内置测试运行器，无任何 npm 依赖：

```bash
node --test
```

会自动发现 `tests/*.test.js`，覆盖：

- `text.js` / `codec.js`：文本统计、JSON 排版（数字与转义保真）、Base64 往返与非法输入
- `texttools.js`：diff、脱敏、大小写与命名风格、人民币大写、列表去重排序
- `devtools.js`：URL 编解码、时间戳解析（秒 / 毫秒 / 日期 / ISO / 时区）、UUID、密码
- `hash.js`：MD5 / SHA-256 与 Node `crypto` 对拍 + 经典向量
- `calctools.js`：日期差与推算（闰年、月末夹取）、两种贷款方式与 0 利率、身份证校验、确定性随机抽签 / 分组
- `qr.js`：二维码版本选择、矩阵尺寸与容错级别
- `regex.js`：全局匹配、分组 / 命名分组、零宽匹配、标志校验、匹配上限与替换
- `radix.js`：2–36 进制转换、负数与前缀、BigInt 大整数精度
- `color.js`：HEX / RGB / HSL 解析与格式化、WCAG 相对亮度与对比度
- `jwt.js`：Base64URL / UTF-8 解码、JSON 解析、过期与生效时间判断、非法令牌报错
- `csv.js`：RFC 4180 风格解析（引号、换行、转义、BOM、分隔符探测）与 JSON / Markdown 转换
- `units.js`：八类单位换算，含温度仿射换算与 `convertAll`

以上共 **83 项单元测试**，全部通过。

### 浏览器冒烟测试（可选）

```bash
node scripts/smoke-browser.mjs
```

脚本会自行启动本地静态服务器与无头 Chrome / Edge，逐项验证首页、搜索、分类、收藏、主题与全部 26 个工具（共 35 项，含 Service Worker 断网刷新），同时检查单文件版能否在 `file://` 下运行，并把截图写入 `screenshots/`。需要 Node.js 22+ 和本机已安装的 Chrome 或 Edge；浏览器不在默认路径时可用环境变量 `CHROME_PATH` 指定。

## 构建单文件版

```bash
node scripts/build-single.mjs
```

输出 `dist/fangcun-toolbox.html`：CSS、全部 JS、favicon 都内联在一个文件里，可直接双击运行或发给别人。
单文件版没有 PWA（manifest 已移除，Service Worker 不会注册），页脚的「使用说明 / MIT 协议」会变成纯文本，避免断链。

已经构建好的单文件版作为 GitHub Release 附件发布，可在 [Releases](../../releases) 页面直接下载；`dist/` 本身仍留在 `.gitignore` 中，不进入源码树。

## 部署到 GitHub Pages

1. 新建仓库（例如 `fangcun-toolbox`），把本项目文件推送到 `main` 分支（`dist/` 与 `node_modules/` 已在 `.gitignore` 中忽略）
2. 仓库 **Settings → Pages → Build and deployment**：Source 选 **Deploy from a branch**，Branch 选 `main`，目录选 `/ (root)`，保存
3. 一两分钟后访问 `https://<你的用户名>.github.io/fangcun-toolbox/`

全部路径都是相对路径，部署在子路径下也能正常工作；不需要任何构建步骤。更新文件后，请把 `sw.js` 里的 `CACHE_NAME` 版本号加一（如 `fangcun-toolbox-v2`），避免访客拿到旧缓存。

## 目录结构

```text
.
├── index.html                 # 页面外壳：顶栏、主内容区、页脚、脚本加载顺序
├── css/style.css              # 全部样式（暖纸底色 + 印泥红，深 / 浅色主题，响应式）
├── js/
│   ├── app.js                 # hash 路由、搜索、收藏、最近使用、主题、复制 / 下载 / toast
│   ├── tools.js               # 工具注册表与 26 个工具的界面表单
│   └── core/                  # 纯逻辑，浏览器与 Node 共用（UMD 风格）
│       ├── text.js            # checkText / textStats
│       ├── codec.js           # jsonText / base64Encode / base64Decode
│       ├── texttools.js       # diffLines / maskText / convertCase / rmbUpper / listClean
│       ├── devtools.js        # urlEncode / urlDecode / convertTimestamp / generateUuids / generatePassword
│       ├── hash.js            # md5 / sha256（纯 JS）
│       ├── calctools.js       # dateDiff / dateAdd / loanCalc / checkIdCard / randomDraw / randomGroup
│       ├── qr.js              # qrMatrix（封装 vendor/qrcode.js）
│       ├── regex.js           # regexTest / regexReplace
│       ├── radix.js           # convertBase / radixTable（BigInt）
│       ├── color.js           # parseColor / colorFormats / 对比度
│       ├── jwt.js             # decodeJwt（仅解码，不验签）
│       ├── csv.js             # parseCsv / csvToJson / csvToMarkdown
│       └── units.js           # UNIT_CATEGORIES / convertUnit / convertAll
├── vendor/qrcode.js           # 第三方二维码库（MIT，Kazuhiko Arase）
├── tests/                     # node:test 单元测试
├── assets/                    # favicon.svg / icon-192.png / icon-512.png
├── scripts/
│   ├── build-single.mjs       # 单文件构建脚本
│   └── smoke-browser.mjs      # 无头浏览器冒烟测试（自行起静态服务器，输出 screenshots/）
├── screenshots/               # 由冒烟测试生成的界面截图（README 引用）
├── manifest.webmanifest       # PWA 清单
├── sw.js                      # Service Worker（缓存应用外壳）
├── CHANGELOG.md               # 更新日志（v1.1.0 新增工具清单）
├── LICENSE                    # MIT
└── README.md
```

## 如何新增一个工具

1. **写纯逻辑**：在 `js/core/` 新建模块，沿用现有 UMD 风格——浏览器 classic script 下把 API 挂到 `globalThis.FangcunCore`，Node 下 `module.exports`；用 `checkText` 限制输入长度，错误一律 `throw new Error('中文提示')`。
2. **写测试**：在 `tests/` 加 `xxx.test.js`（`node:test` + `node:assert/strict`），运行 `node --test`。
3. **登记脚本**：在 `index.html` 的 `js/tools.js` 之前加一行 `<script src="js/core/xxx.js"></script>`，并把文件加入 `sw.js` 的 `ASSETS` 列表。
4. **注册工具**：在 `js/tools.js` 末尾之前 `registry.push({...})`：

```js
registry.push({
  id: 'my-tool',            // 唯一 id，用于 #/tool/my-tool
  name: '我的工具',
  desc: '一句话说明这个工具做什么。',
  category: 'text',         // text / dev / image / calc
  icon: '我',               // 卡片上的单字/短标识
  keywords: ['关键词'],      // 参与搜索
  render(ui, host) {
    // ui 提供 toast(message, kind) / copy(text, okMessage) / download(filename, text) / downloadBlob(filename, blob)
    // 用 tools.js 里的 inputField / selectOpt / checkOpt / simpleTool 等控件；
    // 渲染用户输入与结果时只用 textContent / value / canvas，禁止拼 innerHTML。
  }
});
```

完成后搜索、分类、收藏、路由、最近使用会自动生效，无需改其他文件。

## 设计取舍

- **零构建、零框架**：原生 ES2022，无运行时依赖；核心模块 UMD 化，让 `file://` 下的 classic script 与 Node 测试共用同一份代码。
- **隐私优先**：页面不发起任何外部请求；没有 CDN、外部字体、统计脚本、登录或后端。
- **防 XSS**：所有用户输入与工具输出都通过 `textContent`、`textarea.value` 或 canvas 渲染，不拼接 `innerHTML`。
- **输入上限与防卡死**：文本类工具上限 1,000,000 字符（Base64 解码 4,000,000）；行级 diff 限制单边 4,000 行且行数乘积 ≤ 4,000,000，超出给出中文提示，避免 DP 表拖垮页面。
- **JSON 保真**：用原生 `JSON.parse` 校验，再用词法重排原文，保留长整数、重复键、转义与指数写法，不重新序列化。
- **哈希纯 JS**：MD5 / SHA-256 同步实现，不依赖需要安全上下文的 `crypto.subtle`，`file://` 下也可用。
- **安全随机**：密码、UUID、抽签、分组使用 `crypto` 随机源（无 `crypto` 的极端旧环境才退回 `Math.random`）。
- **边界处理**：人民币大写按财务规范处理零的读法与节单位；贷款金额以整数分计算并调整末期尾差；日期按日历日计算并做月末夹取；随机分组人数最多相差 1。
- **离线缓存**：Service Worker 采用缓存优先策略，只缓存本项目自身资源。

## 已知限制

- 文字类工具面向粘贴的文本；数 MB 以上的超大文本建议拆分处理。
- 脱敏与身份证校验是规则 / 校验码层面的检查，不代表对号码真实性的核验。
- 贷款计算结果按通用公式得出，仅供比较参考，以贷款机构的实际还款计划为准。
- 图片工具会重新编码图片：GIF 只保留第一帧、SVG 栅格化为位图、JPEG 透明区域填充白色，不保留 EXIF 等元数据。
- 少数浏览器对 `file://` 的 localStorage 或剪贴板有限制；此时请用本地静态服务器（或部署到 http/https）访问。复制功能在剪贴板不可用时会自动退回 `execCommand`。

## 第三方与许可

- [`vendor/qrcode.js`](vendor/qrcode.js)：QR Code Generator for JavaScript，Copyright (c) 2009 Kazuhiko Arase，MIT License（文件头保留原始版权声明）。
- 本项目以 MIT License 开源，详见 [LICENSE](LICENSE)。

## 免责声明

所有工具结果仅供参考，请自行核对后再用于正式用途。请勿将本工具用于任何违法或侵害他人权益的用途。
