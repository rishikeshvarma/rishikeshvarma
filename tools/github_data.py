"""
Builds assets/js/github-data.js: the contributions calendar and the repository
cards on the portfolio, straight from the GitHub GraphQL API.

    python tools/github_data.py      # token from $GITHUB_TOKEN / $GH_TOKEN, else `gh auth token`

.github/workflows/github-data.yml runs this every 6 hours (and on every push),
so a new repository or a new pin shows up on the site without editing anything.

Which repositories show, in this order:
  1. Pinned repositories (public ones), in pin order.
  2. Your own public repositories, best first by max(newness, activity):
       newness  = how recently it was created (halves every ~3 months)
       activity = commits on its default branch, relative to your busiest repo
     To qualify, a repository must be yours (not a fork), not archived, not in
     HIDE, have at least MIN_CODE_KB of code and MIN_COMMITS commits (fewer for
     repos newer than NEW_DAYS), and have something to say: a BLURBS entry, a
     GitHub description, or a first paragraph in its README.
Up to MAX_REPOS cards show; the grid ends with a link to all repositories.
Uses only the Python standard library, so it runs on a bare Actions runner.
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import re
import subprocess
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

LOGIN = "rishikeshvarma"
OUT = Path(__file__).resolve().parents[1] / "assets" / "js" / "github-data.js"
PAGE = Path(__file__).resolve().parents[1] / "index.html"

MAX_REPOS = 7          # repository cards (the "all repositories" card makes 8)
MIN_CODE_KB = 20       # smaller repos read as exercises and get skipped
MIN_COMMITS = 3        # a 1-2 commit repo usually means a one-off upload ...
NEW_DAYS, MIN_COMMITS_NEW = 45, 2   # ... unless it is brand new and still growing
HIDE = {LOGIN}         # repos never shown (this profile repo); add names to hide more

# Hand-written card text and display names. They win over GitHub descriptions;
# repos without an entry fall back to the GitHub description, then the README.
BLURBS = {
    "MCP-Shield": "A semantic firewall for AI agents: stops prompt-injected MCP tool traffic before it reaches the agent.",
    "PhishNinja-V2": "Multi-agent phishing defence that checks each chat message in real time and explains every verdict.",
    "APP_Compiler": "Self-healing LLM compiler: plain English to UI layout, REST API and PostgreSQL schema, with an eval harness.",
    "fastspeech-2-TTS-Eng-Tel": "Two FastSpeech 2 text-to-speech models, one for Indian-accented English and one for Telugu.",
    "Sanjivani": "Bring dead side projects back to life, or bury them with honour, with three AI teammates in your team chat.",
    "ContextIQ": "FastAPI backend that pulls a team's Discord into Supabase and uses Gemini to extract tasks, decisions and deadlines.",
    "Vichaar": "A fast student portal for KMIT: attendance and academics in React + Vite.",
    "pocket-ledger": "A tiny command-line expense tracker: one command per expense, one JSON file, no accounts.",
    "Document_summarizer": "Summarises PDFs, Word files and shared links with T5, BART and FLAN-T5.",
    "CopAD": "A full-stack ad-copy assistant built with React, Vite, Express and TypeScript.",
    "ReAgent-X": "Template for memory-powered AI chatbots, with personality and memory set from one config file.",
    "chai-bot": "A Discord bot for our hostel server: chai reminders and quotes.",
}
NAMES = {
    "APP_Compiler": "AppCompiler",
    "fastspeech-2-TTS-Eng-Tel": "FastSpeech 2 · Eng + Tel",
    "Document_summarizer": "Document Summarizer",
    "ReAgent-X": "AgentX starter kit",
}

REPO_FIELDS = """
  name nameWithOwner url description homepageUrl isFork isArchived isPrivate
  createdAt pushedAt stargazerCount diskUsage
  owner { login }
  primaryLanguage { name color }
  languages(first: 10) { totalSize }
  defaultBranchRef { target { ... on Commit { history { totalCount } } } }
"""

QUERY = """
query($login: String!) {
  user(login: $login) {
    pinnedItems(first: 6, types: REPOSITORY) { nodes { ... on Repository { %s } } }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC,
                 orderBy: {field: CREATED_AT, direction: DESC}) { nodes { %s } }
    contributionsCollection { contributionYears }
  }
}
""" % (REPO_FIELDS, REPO_FIELDS)

# one calendar per year, like the year buttons on a GitHub profile
YEAR = """
  y%(y)d: contributionsCollection(from: "%(y)d-01-01T00:00:00Z", to: "%(y)d-12-31T23:59:59Z") {
    contributionCalendar { totalContributions weeks { contributionDays { date contributionCount contributionLevel } } }
  }"""
MAX_YEARS = 8

LEVEL = {"NONE": 0, "FIRST_QUARTILE": 1, "SECOND_QUARTILE": 2, "THIRD_QUARTILE": 3, "FOURTH_QUARTILE": 4}


def token() -> str:
    for key in ("GITHUB_TOKEN", "GH_TOKEN"):
        if os.environ.get(key):
            return os.environ[key]
    return subprocess.run(["gh", "auth", "token"], capture_output=True, text=True, check=True).stdout.strip()


def graphql(query: str, variables: dict | None = None) -> dict:
    req = urllib.request.Request(
        "https://api.github.com/graphql",
        data=json.dumps({"query": query, "variables": variables or {}}).encode(),
        headers={"Authorization": f"bearer {token()}", "User-Agent": "portfolio-github-data"},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        body = json.load(r)
    if body.get("errors"):
        raise RuntimeError(body["errors"])
    return body["data"]


def commits(repo: dict) -> int:
    return (((repo.get("defaultBranchRef") or {}).get("target") or {}).get("history") or {}).get("totalCount", 0)


def readme_blurbs(repos: list[dict]) -> dict[str, str]:
    """First real paragraph of each repo's README (headings, badges, images and code skipped)."""
    if not repos:
        return {}
    parts = []
    for i, r in enumerate(repos):
        owner, name = r["nameWithOwner"].split("/")
        files = " ".join(
            f'{k}: object(expression: "HEAD:{f}") {{ ... on Blob {{ text }} }}'
            for k, f in (("a", "README.md"), ("b", "readme.md"), ("c", "Readme.md"), ("d", "README.MD"))
        )
        parts.append(f'r{i}: repository(owner: "{owner}", name: "{name}") {{ {files} }}')
    data = graphql("query {" + "\n".join(parts) + "}")
    out = {}
    for i, r in enumerate(repos):
        node = data.get(f"r{i}") or {}
        text = next((node[k]["text"] for k in "abcd" if node.get(k)), "")
        para = first_paragraph(text)
        if para:
            out[r["name"]] = para
    return out


def first_paragraph(md: str) -> str:
    md = re.sub(r"```.*?```", "", md, flags=re.S)
    md = re.sub(r"<!--.*?-->", "", md, flags=re.S)
    for block in re.split(r"\n\s*\n", md):
        lines = [l.strip() for l in block.strip().splitlines()]
        if not lines or lines[0].startswith(("#", "|", "-", "*", ">", "![", "[![", "<", "=")):
            continue
        text = " ".join(lines)
        text = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", text)          # images
        text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)      # links -> text
        text = re.sub(r"<[^>]+>", "", text)                       # html
        text = re.sub(r"[*_`]{1,3}([^*_`]+)[*_`]{1,3}", r"\1", text)
        text = re.sub(r"\s+", " ", text).strip()
        if len(text) >= 40:
            return clip(text)
    return ""


def clip(text: str, limit: int = 150) -> str:
    """First sentence, or cut at a word boundary, kept under `limit` characters."""
    text = text.strip()
    m = re.match(r"(.{40,%d}?[.!?])(\s|$)" % limit, text)
    if m:
        return m.group(1)
    if len(text) <= limit:
        return text
    return text[:limit].rsplit(" ", 1)[0].rstrip(",;:") + "…"


def card(repo: dict, pinned: bool, blurb: str) -> dict:
    lang = repo.get("primaryLanguage") or {}
    return {
        "name": NAMES.get(repo["name"], repo["name"]),
        "repo": repo["nameWithOwner"],
        "url": repo["url"],
        "text": blurb,
        "lang": lang.get("name") or "",
        "color": lang.get("color") or "",
        "stars": repo["stargazerCount"],
        "commits": commits(repo),
        "created": repo["createdAt"],
        "pushed": repo["pushedAt"],
        "pinned": pinned,
    }


def pick_repos(user: dict) -> tuple[list[dict], int]:
    today = datetime.now(timezone.utc)
    age = lambda r: (today - datetime.fromisoformat(r["createdAt"].replace("Z", "+00:00"))).days

    pinned = [r for r in user["pinnedItems"]["nodes"] if r and not r["isPrivate"]]
    own = [r for r in user["repositories"]["nodes"] if not r["isFork"]]
    pinned_names = {r["nameWithOwner"] for r in pinned}

    def big_enough(r):
        need = MIN_COMMITS_NEW if age(r) <= NEW_DAYS else MIN_COMMITS
        return r["languages"]["totalSize"] >= MIN_CODE_KB * 1024 and commits(r) >= need

    candidates = [
        r for r in own
        if r["nameWithOwner"] not in pinned_names and r["name"] not in HIDE
        and not r["isArchived"] and big_enough(r)
    ]
    # text for each card: hand-written > GitHub description > README
    need_readme = [r for r in pinned + candidates if r["name"] not in BLURBS and not r["description"]]
    from_readme = readme_blurbs(need_readme)
    blurb = lambda r: BLURBS.get(r["name"]) or clip(r["description"] or "") or from_readme.get(r["name"], "")

    candidates = [r for r in candidates if blurb(r)]
    top = max([commits(r) for r in candidates] + [1])
    score = lambda r: max(math.exp(-age(r) / 130), math.log1p(commits(r)) / math.log1p(top))
    candidates.sort(key=score, reverse=True)

    cards = [card(r, True, blurb(r)) for r in pinned] + [card(r, False, blurb(r)) for r in candidates]
    own_count = sum(1 for r in own if r["name"] not in HIDE)
    return cards[:MAX_REPOS], own_count


def profile_calendar(year: int) -> dict | None:
    """The year exactly as the public profile shows it to a logged-out visitor,
    private contributions included (as anonymous counts). Returns None if the
    page can't be read or doesn't add up, so the caller falls back to the API."""
    url = f"https://github.com/users/{LOGIN}/contributions?from={year}-01-01&to={year}-12-31"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (portfolio-github-data)", "Accept": "text/html"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            html = r.read().decode("utf-8", "replace")
    except OSError as e:
        print(f"  profile calendar {year}: unavailable ({e})")
        return None

    attr = lambda tag, name: (re.search(rf'\b{name}="([^"]*)"', tag) or [None, None])[1]
    tips = dict(re.findall(r'<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>\s*([^<]*?)\s*</tool-tip>', html))
    by_date = {}
    for tag in re.findall(r'<td\b[^>]*\bdata-date="[^"]+"[^>]*>', html):
        d, level, tip = attr(tag, "data-date"), attr(tag, "data-level"), tips.get(attr(tag, "id") or "", "")
        m = re.match(r"([\d,]+) contributions?", tip)
        if not d.startswith(str(year)) or level is None or not (m or tip.startswith("No contributions")):
            continue
        by_date[d] = (int(m.group(1).replace(",", "")) if m else 0, int(level))
    m = re.search(rf"([\d,]+)\s+contributions?\s+in\s+{year}", re.sub(r"\s+", " ", html))
    if not by_date or not m:
        return None
    total = int(m.group(1).replace(",", ""))

    first = date(year, 1, 1)
    days = [(first + timedelta(k)).isoformat() for k in range((date(year, 12, 31) - first).days + 1)]
    counts = [by_date.get(d, (0, 0))[0] for d in days]
    if sum(counts) != total:                       # the page didn't parse cleanly
        print(f"  profile calendar {year}: cells add up to {sum(counts)}, heading says {total}; skipped")
        return None
    return {"year": year, "start": days[0], "counts": counts,
            "levels": "".join(str(by_date.get(d, (0, 0))[1]) for d in days), "total": total}


def years(user: dict) -> list[dict]:
    """Jan 1 - Dec 31 calendars for every year with contributions, newest first.
    Streaks and the best day are worked out in the browser for the chosen year.

    Two sources, and each year keeps the fuller one: the public profile page
    (what visitors see on GitHub) and the GraphQL API. From GitHub Actions the
    API sometimes leaves out private contributions (Nov 30: 186 instead of 595),
    so it is only the fallback."""
    wanted = sorted(user["contributionsCollection"]["contributionYears"], reverse=True)[:MAX_YEARS]
    if not wanted:
        return []
    data = graphql("query($login: String!) { user(login: $login) {%s\n} }" % "".join(YEAR % {"y": y} for y in wanted),
                   {"login": LOGIN})["user"]
    out = []
    for y in wanted:
        cal = data[f"y{y}"]["contributionCalendar"]
        days = [d for w in cal["weeks"] for d in w["contributionDays"]]
        api = {
            "year": y,
            "start": days[0]["date"],
            "counts": [d["contributionCount"] for d in days],
            "levels": "".join(str(LEVEL[d["contributionLevel"]]) for d in days),
            "total": cal["totalContributions"],
        }
        page = profile_calendar(y)
        best = page if page and page["total"] >= api["total"] else api
        print(f"  {y}: profile page {page['total'] if page else '-'}, API {api['total']} -> using "
              f"{'profile page' if best is page else 'API'}")
        out.append(best)
    return out


def stamp_page():
    """Point index.html at github-data.js?v=<hash of its contents>. Browsers keep a
    copy of an unchanged URL for 10 minutes (GitHub Pages' cache header), so a new
    URL per update is what makes a plain refresh show the new numbers."""
    digest = hashlib.sha1(OUT.read_bytes().replace(b"\r\n", b"\n")).hexdigest()[:10]
    html = PAGE.read_text(encoding="utf-8")
    new = re.sub(r'assets/js/github-data\.js(\?v=[0-9a-f]+)?"', f'assets/js/github-data.js?v={digest}"', html)
    if new != html:
        PAGE.write_text(new, encoding="utf-8", newline="")


def main():
    user = graphql(QUERY, {"login": LOGIN})["user"]
    repos, own_count = pick_repos(user)
    data = {"login": LOGIN, "years": years(user), "repos": repos, "ownRepos": own_count}

    # only rewrite the file when something changed, so scheduled runs stay quiet
    old = None
    if OUT.exists():
        m = re.search(r"window\.GH = (\{.*\});", OUT.read_text(encoding="utf-8"), re.S)
        old = json.loads(m.group(1)) if m else None
    if old and {k: v for k, v in old.items() if k != "fetched"} == data:
        print("github-data.js: no change")
        return
    data["fetched"] = date.today().isoformat()
    OUT.write_text(
        "// Generated by tools/github_data.py (refreshed by .github/workflows/github-data.yml). Do not edit.\n"
        "window.GH = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8", newline="\n",
    )
    stamp_page()
    print(f"github-data.js: {len(repos)} repos ({sum(r['pinned'] for r in repos)} pinned), contributions "
          + ", ".join(f"{y['year']}: {y['total']}" for y in data["years"]))
    for r in repos:
        print(f"  {'*' if r['pinned'] else ' '} {r['repo']:42} {r['commits']:>4} commits  {r['text'][:60]}")


if __name__ == "__main__":
    main()
