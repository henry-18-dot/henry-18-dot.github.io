# Henry 的个人整理

网站位于 https://henry-18-dot.github.io/ ，由 Quartz 5 生成，GitHub Pages 发布 `main` 分支根目录。

文章在 `content/`，六个栏目各有一个 `index.md`。诗歌位于 `content/Affairs/诗歌/`，组名和数字文件名对应原来的网址。页眉、样式和分享图片在 `design/`。原有软件作品仍可通过开发栏目进入。

在仓库根目录运行以下 PowerShell 命令更新发布文件。首次构建需要 Git、Node.js 22.22 或更高版本，以及安装了 beautifulsoup4 的 Python。

```powershell
python tools/build.py
if ($LASTEXITCODE -eq 0) {
    Get-ChildItem ../built -Force | Copy-Item -Destination . -Recurse -Force
}
```

移除文章时，同时删除根目录下对应的旧 HTML。提交并推送到 `main` 后，GitHub Pages 会更新网站。

## 本地预览

在仓库根目录运行 `python tools/preview.py`，打开 `http://127.0.0.1:8000/`。
用 VS Code 编辑 `content/`；保存后自动重建并刷新，失败时保留上一版。预览不提交或发布。

三语切换只翻译导航和控件。作者审定后的英语版放在 `content/en/` 下，香港繁体版放在 `content/zh-hant-hk/` 下，各自复用原文的相对文件名。比如 `content/research/technology.md` 配对 `content/en/research/technology.md`。没有对应译文时保留原文。
