"""Build the notebook into ../built. Requires Python, beautifulsoup4, Git and Node 22.22+."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from urllib.parse import quote, urljoin, urlsplit, unquote
from bs4 import BeautifulSoup

SITE = Path(__file__).resolve().parents[1]
ENGINE = SITE.parent / "quartz-engine"
OUTPUT = Path(os.environ.get("HENRY_BUILD_OUTPUT", SITE.parent / "built")).resolve()
CONTENT = SITE / "content"
DESIGN = SITE / "design"
BASE = "https://henry-18-dot.github.io"
COMMIT = "9d7f740dee199784159d1bc26a7095cd2ad41600"


def run(*args, cwd=ENGINE):
    subprocess.run(args, cwd=cwd, check=True)


def route(path):
    name = path.as_posix()
    if name.endswith("index.html"):
        return "/" + name[:-10]
    return "/" + name


def prepare_engine():
    if not ENGINE.exists():
        run("git", "clone", "--depth", "1", "--branch", "v5.4.2",
            "https://github.com/jackyzha0/quartz.git", ENGINE, cwd=SITE)
    head = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ENGINE, text=True).strip()
    if head != COMMIT:
        raise RuntimeError(f"Quartz checkout must be {COMMIT}")
    if not (ENGINE / "node_modules/.package-lock.json").exists():
        run(shutil.which("npm.cmd") or "npm", "ci", "--no-audit", "--no-fund")
    shutil.copyfile(SITE / "tools/quartz.config.yaml", ENGINE / "quartz.config.yaml")


def publish():
    prepare_engine()
    run("node", "quartz/bootstrap-cli.mjs", "build", "-d", CONTENT, "-o", OUTPUT)
    sources = {f.relative_to(CONTENT).with_suffix(".html").as_posix().lower():
               f.relative_to(CONTENT).with_suffix(".html") for f in CONTENT.rglob("*.md")}
    pages = [(f, sources.get(f.relative_to(OUTPUT).as_posix().lower(), f.relative_to(OUTPUT)))
             for f in OUTPUT.rglob("*.html")]
    lookup = {}
    titles = {}
    for original, proper in pages:
        route_url = route(proper)
        for alias in (route_url, "/" + proper.as_posix(), "/" + proper.with_suffix("").as_posix()):
            lookup[alias.lower()] = route_url
        dom = BeautifulSoup(original.read_bytes(), "html.parser", from_encoding="utf-8")
        title = dom.select_one("h1.article-title")
        titles[route_url] = title.get_text(strip=True) if title else "个人整理"

    def corrected(url, current="/"):
        parsed = urlsplit(url)
        if (parsed.scheme or parsed.netloc) and parsed.netloc != urlsplit(BASE).netloc:
            return url
        if not parsed.path:
            return url
        absolute = unquote(urlsplit(urljoin(BASE + current, parsed.path)).path)
        target = lookup.get(absolute.lower())
        if target is None:
            return url
        suffix = ("?" + parsed.query if parsed.query else "") + ("#" + parsed.fragment if parsed.fragment else "")
        return (BASE if parsed.netloc else "") + quote(target, safe="/") + suffix

    header = (DESIGN / "header.html").read_text(encoding="utf-8")
    css = (DESIGN / "site.css").read_bytes()
    # The document shell is separate from both Markdown and article HTML.
    shell_src = SITE / "static" / "docs"
    shell_output = OUTPUT / "static" / "docs"
    shutil.copytree(shell_src, shell_output, dirs_exist_ok=True)
    shell_rev = hashlib.sha256((shell_src / "shell.js").read_bytes()
                               + (shell_src / "shell.css").read_bytes()).hexdigest()[:12]
    css_path = "/static/site-" + hashlib.sha256(css).hexdigest()[:10] + ".css"
    (OUTPUT / css_path[1:]).write_bytes(css)
    for original, proper in pages:
        page_url = route(proper)
        soup = BeautifulSoup(original.read_bytes(), "html.parser", from_encoding="utf-8")
        for listing in soup.select(".page-listing"):
            listing.decompose()
        for node in soup.select("[href]"):
            node["href"] = corrected(node["href"], page_url)
        for node in soup.select('[property="og:url"]'):
            node["content"] = corrected(node["content"], page_url)
        for node in soup.select("[data-slug]"):
            old = node["data-slug"]
            match = sources.get(old.lower() + ".html")
            if match:
                node["data-slug"] = match.with_suffix("").as_posix()
        bar = BeautifulSoup(header, "html.parser").header
        parent = proper.parent.parent if proper.name == "index.html" else proper.parent
        parent_url = route(parent / "index.html")
        if proper.as_posix() == "Affairs/诗歌/index.html":
            parent_url = "/art/"
        if parent_url != "/" and parent_url in titles:
            link = soup.new_tag("a", href=parent_url, attrs={"class": "parent-link"})
            link.string = titles[parent_url]
            bar.nav.append(link)
        soup.body.insert(0, bar)
        soup.head.append(soup.new_tag("link", rel="stylesheet", href=css_path))
        soup.head.append(soup.new_tag("script", defer=True,
                                      src=f"/static/docs/shell.js?v={shell_rev}"))
        original.write_text(str(soup), encoding="utf-8")
    # Quartz lowercases slugs. Keep the spelling of the poetry collection's public URLs.
    folders = {d for proper in sources.values() for d in proper.parents if d != Path(".")}
    for folder in sorted(folders, key=lambda p: len(p.parts), reverse=True):
        if folder.name == folder.name.lower():
            continue
        current = OUTPUT / folder.as_posix().lower()
        if not current.exists():
            continue
        temporary = current.with_name(current.name + ".quartz-case")
        current.rename(temporary)
        temporary.rename(current.with_name(folder.name))
    sitemap = OUTPUT / "sitemap.xml"
    sitemap.write_text(re.sub(r"<loc>([^<]+)</loc>", lambda m: "<loc>" + corrected(m[1]) + "</loc>",
                              sitemap.read_text(encoding="utf-8")), encoding="utf-8")
    index_file = OUTPUT / "static/contentIndex.json"
    index = json.loads(index_file.read_text(encoding="utf-8"))
    def source_slug(slug):
        path = sources.get(slug.lower() + ".html")
        return path.with_suffix("").as_posix() if path else slug
    for item in index.values():
        item["slug"] = source_slug(item["slug"])
        item["links"] = [source_slug(s) for s in item.get("links", [])]
    index_file.write_text(json.dumps({source_slug(k): v for k, v in index.items()}, ensure_ascii=False),
                          encoding="utf-8")
    for filename in ("icon.png", "og-image.png"):
        if (DESIGN / filename).exists():
            shutil.copyfile(DESIGN / filename, OUTPUT / "static" / filename)
    (OUTPUT / ".nojekyll").touch()
    print(f"{len(pages)} pages: {OUTPUT}")


if __name__ == "__main__":
    publish()
