# Glaze 新标签页

一个 Chrome Manifest V3 扩展，接管 `chrome://newtab`：原生 Chrome 风格的搜索框与常用网站快捷入口，品牌换成 Glaze，没有「AI 模式」与 Google 服务入口。

## 安装

1. 打开 `chrome://extensions`。
2. 右上角打开「开发者模式」。
3. 点「加载已解压的扩展程序」，选择本目录 `D:\edge\plugins\NewTab`。
4. 新开一个标签页即可生效。

> 也可以在文件管理器里直接双击 `newtab.html` 预览外观：走 localStorage 存储，图标退化为首字母色块（文件打开时拿不到 Chrome 的图标缓存）。

## 交互

| 操作 | 效果 |
| --- | --- |
| 打开新标签页直接打字 | 自动进入搜索框（和 Chrome 一致） |
| 回车 | 输入的是网址就跳转，否则用 Bing 搜索 |
| 点击快捷入口 | 当前标签页打开对应网站 |
| 悬停快捷入口 → `⋮` | 编辑名称/网址，或移除 |
| 长按某个快捷入口约 0.4 秒再拖 | 拖动调整顺序，松手即保存 |
| 点 `+ 添加快捷方式` | 新增一个入口，名称留空时用域名；满 14 个后不再显示 |
| `Esc` | 先清空搜索框，再退出焦点 |

深浅色跟随系统主题。

## 目录

```
manifest.json      扩展清单（newtab 覆盖 + favicon/storage 权限）
newtab.html        页面结构
css/newtab.css     样式（含深色模式变量）
js/newtab.js       搜索、渲染、增删改逻辑
icons/             扩展图标 16/32/48/128
```

快捷入口固定 7 列、最多两行（共 14 个）；第 15 个位置是 `+`，满 14 个后加号自动隐藏。

## 自定义

- **搜索引擎**：`js/newtab.js` 顶部的 `SEARCH_URL`（默认 Bing：`https://www.bing.com/search?q=`），换引擎时同步改 `newtab.html` 里的 placeholder 文案。
- **默认快捷入口**：同文件的 `DEFAULT_SHORTCUTS`。注意它只在首次运行时写入一次，之后改的是 `chrome.storage.local` 里的数据，要恢复默认需在 `chrome://extensions` 里移除并重新加载扩展（或在页面里手动改）。
- **品牌字标**：`newtab.html` 的 `.brand` 文本与 `css/newtab.css` 中 `--brand-a/b/c` 三个渐变色。

## 已知限制

- 快捷入口保存在 `chrome.storage.local`，不随 Chrome 账号同步。
- 扩展页面无法跳转 `chrome://` 及 `chrome-extension://` 地址，这类输入会按搜索处理。
- favicon 取的是 Chrome 本地缓存的站点图标（`_favicon` 接口），所以只有扩展模式才有真实图标；没缓存过的站点会显示 Chrome 的默认地球图标，访问过一次后就有了。
- 直接双击 HTML 预览时不会请求任何第三方图标服务，统一显示首字母色块，页面不会因为图标请求卡住。
- 只改新标签页，不改变地址栏搜索、书签栏等其他 Chrome 行为。
