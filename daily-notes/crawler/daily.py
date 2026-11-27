#!/usr/bin/env python3
"""每日 AI 爬蟲 + AI 分析。
1) 抓資料：GitHub REST（協議/客戶端 release、net4people/bbs 新 issue、新出現的相關 repo）+ Crawl4AI（失敗退回 Jina Reader → requests）抓 gfw.report 等網站
2) 交給最強的已設定模型（有 ANTHROPIC_API_KEY 用 Claude，否則 Gemini，再否則 OpenRouter 免費）分析，回傳 JSON
3) 驗證後合併進 site/data/*.json，保留 site/data/history/ 每日存檔；金鑰沒填或 API 失敗 → 保留舊資料，不清空
金鑰只從環境變數讀取（GitHub Secrets），不寫進任何檔案。"""
import asyncio, datetime, json, os, pathlib, re, subprocess, sys, textwrap
import requests

R = pathlib.Path(__file__).resolve().parent.parent
DATA = R / "site/data"; TODAY = datetime.date.today().isoformat()
GH = os.environ.get("GH_API_TOKEN", "")
UA = {"User-Agent": "daily-notes-bot"}
CORE_REPOS = ["XTLS/Xray-core", "SagerNet/sing-box", "apernet/hysteria", "MetaCubeX/mihomo", "enfein/mieru", "klzgrad/naiveproxy", "anytls/anytls-go", "ihciah/shadow-tls", "SUDOKU-ASCII/sudoku", "TrustTunnel/TrustTunnel", "spongebob888/shadowquic", "juicity/juicity", "amnezia-vpn/amneziawg-go"]
CLIENT_REPOS = ["2dust/v2rayNG", "MatsuriDayo/NekoBoxForAndroid", "throneproj/Throne", "chen08209/FlClash", "mihomo-party-org/clash-party", "clash-verge-rev/clash-verge-rev"]
SITES = ["https://gfw.report/", "https://github.com/net4people/bbs/issues?q=is%3Aissue+sort%3Aupdated-desc", "https://www.v2ex.com/go/network"]
log = lambda *a: print("[daily]", *a, flush=True)

def gh(path, **params):
    h = dict(UA, Accept="application/vnd.github+json")
    if GH: h["Authorization"] = "Bearer " + GH
    try:
        r = requests.get("https://api.github.com" + path, headers=h, params=params, timeout=30)
        return r.json() if r.ok else None
    except Exception as e:
        log("GitHub API 失敗", path, e); return None

def fetch_plain(url):
    for u in ("https://r.jina.ai/" + url, url):          # Jina Reader → 普通 requests
        try:
            r = requests.get(u, headers=UA, timeout=40)
            if r.ok and r.text.strip(): return r.text
        except Exception: pass
    return ""

async def crawl4ai_many(urls):
    from crawl4ai import AsyncWebCrawler
    out = {}
    async with AsyncWebCrawler() as c:
        for u in urls:
            try:
                res = await c.arun(url=u)
                out[u] = str(res.markdown)[:12000]
            except Exception as e:
                log("crawl4ai 單頁失敗", u, e)
    return out

def crawl_sites(urls):
    try:
        got = asyncio.run(crawl4ai_many(urls)); log("Crawl4AI 取得", len(got), "頁")
    except Exception as e:
        log("Crawl4AI 不可用，退回 Jina/requests：", e); got = {}
    for u in urls:
        if not got.get(u): got[u] = fetch_plain(u)[:12000]
    return got

def gather():
    raw = {"releases": {}, "issues": [], "new_repos": [], "pages": {}}
    for repo in CORE_REPOS + CLIENT_REPOS:
        j = gh(f"/repos/{repo}/releases", per_page=3)
        if isinstance(j, list):
            raw["releases"][repo] = [{"tag": x["tag_name"], "date": x["published_at"][:10], "pre": x["prerelease"], "notes": (x.get("body") or "")[:600]} for x in j]
    j = gh("/repos/net4people/bbs/issues", state="all", sort="updated", direction="desc", per_page=25)
    if isinstance(j, list): raw["issues"] = [{"n": x["number"], "title": x["title"], "updated": x["updated_at"][:10], "url": x["html_url"], "comments": x["comments"]} for x in j if "pull_request" not in x]
    since = (datetime.date.today() - datetime.timedelta(days=45)).isoformat()
    for q in (f"censorship circumvention proxy protocol created:>{since} stars:>30", f"GFW bypass proxy created:>{since} stars:>30", f"anti-censorship reality OR quic OR tls proxy pushed:>{since} stars:>200"):
        j = gh("/search/repositories", q=q, sort="stars", order="desc", per_page=8)
        for x in (j or {}).get("items", []):
            raw["new_repos"].append({"name": x["full_name"], "stars": x["stargazers_count"], "desc": x["description"], "url": x["html_url"], "created": x["created_at"][:10], "pushed": x["pushed_at"][:10]})
    raw["new_repos"] = list({r["name"]: r for r in raw["new_repos"]}.values())[:20]
    raw["pages"] = crawl_sites(SITES)
    return raw

# ---------------- AI ----------------
def pick_model():
    if os.environ.get("ANTHROPIC_API_KEY"): return ("claude", "claude-opus-5-5")
    if os.environ.get("GEMINI_API_KEY"): return ("gemini", "gemini-3.5-flash")
    if os.environ.get("OPENROUTER_API_KEY"): return ("or", "inclusionai/ling-3.2-flash:free")
    return None

def call_ai(kind, model, system, user):
    if kind == "claude":
        r = requests.post("https://api.anthropic.com/v1/messages", headers={"x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01", "content-type": "application/json"},
                          json={"model": model, "max_tokens": 16000, "system": system, "messages": [{"role": "user", "content": user}]}, timeout=600)
        r.raise_for_status(); return "".join(b.get("text", "") for b in r.json()["content"])
    if kind == "gemini":
        for m in (model, "gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-2.5-flash"):
            r = requests.post(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent", headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]},
                              json={"systemInstruction": {"parts": [{"text": system}]}, "contents": [{"role": "user", "parts": [{"text": user}]}], "generationConfig": {"maxOutputTokens": 16000, "temperature": 0.3, "responseMimeType": "application/json"}}, timeout=600)
            if r.ok: return "".join(p.get("text", "") for p in r.json()["candidates"][0]["content"]["parts"])
            log("Gemini", m, r.status_code)
        raise RuntimeError("Gemini 全部失敗")
    r = requests.post("https://openrouter.ai/api/v1/chat/completions", headers={"Authorization": "Bearer " + os.environ["OPENROUTER_API_KEY"]},
                      json={"model": model, "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}], "max_tokens": 12000}, timeout=600)
    r.raise_for_status(); return r.json()["choices"][0]["message"]["content"]

SYSTEM = """你是「夜間航班情報」的資料分析員，服務在中國大陸工作、需要保護隱私的使用者（防守／規避／自保；不涉及攻擊第三方）。
只輸出一個 JSON 物件（不要 markdown 圍欄）。所有事實必須有來源 URL，沒有來源的不要寫；不確定標「未證實」；分數是你依證據做的推論，不是實測。
輸出格式：
{
 "scores": {"<protocol id>": {"stability":1-10,"evasion":1-10,"speed":1-10,"heat":1-10,"novelty":1-10}},   // 只列有變動的
 "releases": {"<protocol id>": {"v":"版本","date":"YYYY-MM-DD","note":""}},                              // 依 raw.releases
 "clients": [{"id":"v2rayng|nekobox|flclash|clashparty|clashverge","ver":"","date":"","core":""}],
 "cores": [{"name":"","ver":"","date":""}],
 "matrix_updates": {"<protocol id>": {"<client id>": {"s":"y|n|p|u","v":"最低版本/備註","c":"v|l"}}},     // 只在官方文件/release notes 有證據時
 "latest": {"cat":[{"id","topic","say":"主人，今天我研究了以後…","go":"protocol id 或 null","src":[{"t","u"}]}],  // 8–14 則：GFW 加強（哪些省份/協議）、GitHub 新協議、客戶端新版與新增支援、洩露啟示、實名網絡採集與自保、今日穩定性變化
   "gfw_updates":[{"d","t","affects":["id"],"region","src"}], "timeline":[{"d","t","src"}],
   "leak":{"summary","lessons":[""],"src":[{"t","u"}]}, "privacy":{"visible":[""],"law":[""],"defence":[""],"note":""},
   "new_repos":[{"name","why","go","url"}], "no_source_notice":""},
 "new_protocols": [ {"id":"kebab-case","name":"","tags":["冷門"],"transport":"TCP|UDP","scores":{...},"gfw_target":"","scenario":"","risk":"","repo":"https://github.com/...","release":{"v","date","note"},"sources":[{"t","u"}],"clients":{5 個客戶端 {"s","v","c"}},"deploy":{"conf":"best-effort","needs_domain":false},
   "proto_txt":"完整 src/proto/<id>.txt，格式與既有檔案完全相同（#@meta 單行 JSON、#@server 官方方式安裝+自動產生金鑰+寫設定+systemd、#@uninstall、#@fw、#@v2rayng、#@nekobox、#@mihomo、#@singbox（JSON 陣列，第一個 tag 為 proxy）、#@tips）"} ]  // 只有確實值得進前 20 且有官方倉庫、有實測或強證據時才提議；可為空陣列
}
規則：前 20 名要維持「冷門多於王炸」（王炸 5–7）；中文用繁體；貓咪語氣可愛但資訊要準；每則貓咪播報至少一個來源。"""

def parse_json(txt):
    txt = txt.strip(); txt = re.sub(r"^```(?:json)?|```$", "", txt, flags=re.M).strip()
    a, b = txt.find("{"), txt.rfind("}")
    return json.loads(txt[a:b + 1])

# ---------------- 合併 ----------------
W = (.35, .30, .15, .10, .10); KEYS = ("stability", "evasion", "speed", "heat", "novelty")
def composite(sc): return round(sum(sc[k] * w for k, w in zip(KEYS, W)) * 10, 1)
def ok_score(s): return isinstance(s, dict) and all(isinstance(s.get(k), (int, float)) and 1 <= s[k] <= 10 for k in KEYS)

def merge(P, L, out, run_verify):
    protos = {p["id"]: p for p in P["protocols"]}; old = {i: p["composite"] for i, p in protos.items()}
    for pid, sc in (out.get("scores") or {}).items():
        if pid in protos and ok_score(sc): protos[pid]["scores"] = {k: int(round(sc[k])) for k in KEYS}
    for pid, rel in (out.get("releases") or {}).items():
        if pid in protos and isinstance(rel, dict) and rel.get("v"): protos[pid]["release"] = {"v": str(rel["v"]), "date": str(rel.get("date", "")), "note": str(rel.get("note", ""))}
    for pid, cl in (out.get("matrix_updates") or {}).items():
        for cid, s in (cl or {}).items():
            if pid in protos and cid in protos[pid]["clients"] and isinstance(s, dict) and s.get("s") in ("y", "n", "p", "u"): protos[pid]["clients"][cid] = {"s": s["s"], "v": str(s.get("v", "")), "c": s.get("c", "l")}
    for np_ in (out.get("new_protocols") or [])[:2]:
        try:
            nid = np_["id"]
            if nid in protos or not re.fullmatch(r"[a-z0-9-]{3,30}", nid) or not ok_score(np_.get("scores")) or not np_.get("proto_txt"): continue
            f = R / "src/proto" / f"{nid}.txt"; f.write_text(np_["proto_txt"], "utf-8")
            r = subprocess.run("node tools/build.js && node tools/verify.js", shell=True, cwd=R, capture_output=True, text=True)
            if r.returncode: log("新協議", nid, "驗證失敗，捨棄：", (r.stdout + r.stderr)[-300:]); f.unlink(); continue
            ent = {k: np_[k] for k in ("id", "name", "tags", "transport", "scores", "gfw_target", "scenario", "risk", "repo", "release", "sources", "clients", "deploy") if k in np_}
            ent["composite"] = composite(ent["scores"]); ent["trend"] = {"dir": "up", "delta": 0}; ent["note"] = "AI 新增"; protos[nid] = ent; log("新增協議", nid)
        except Exception as e: log("新協議處理失敗", e)
    for p in protos.values(): p["composite"] = composite(p["scores"])
    lst = sorted(protos.values(), key=lambda p: -p["composite"])
    def counts(l): return sum("王炸" in p["tags"] for p in l), sum("冷門" in p["tags"] for p in l)
    top = lst[:20]; b, c = counts(top)
    if c <= b:  # 維持冷門多於王炸：把分數最低的王炸往後換成最高分的冷門
        log("組成不合格（冷門≤王炸），保留舊排行"); return False
    for i, p in enumerate(top, 1):
        d = round(p["composite"] - old.get(p["id"], p["composite"]), 1)
        p["rank"] = i; p["trend"] = {"dir": "up" if d >= 1 else "down" if d <= -1 else "flat", "delta": d}
    P["protocols"] = top; P["updated"] = TODAY
    for key in ("clients", "cores"):
        for upd in (out.get(key) or []):
            for cur in P[key]:
                if (cur.get("id") or cur.get("name")) == (upd.get("id") or upd.get("name")): cur.update({k: v for k, v in upd.items() if v})
    lat = out.get("latest") or {}
    for k in ("cat", "gfw_updates", "timeline", "leak", "privacy", "new_repos", "no_source_notice"):
        if lat.get(k): L[k] = lat[k]
    L["updated"] = TODAY; L["generated_by"] = "每日 AI 分析 " + TODAY
    return True

def main():
    P = json.loads((DATA / "protocols.json").read_text("utf-8")); L = json.loads((DATA / "latest.json").read_text("utf-8"))
    (DATA / "history").mkdir(exist_ok=True)
    if os.environ.get("DN_MOCK"):
        out = json.loads(pathlib.Path(os.environ["DN_MOCK"]).read_text("utf-8")); raw = {}
    else:
        m = pick_model()
        if not m: log("沒有任何 AI 金鑰（GEMINI_API_KEY / ANTHROPIC_API_KEY / OPENROUTER_API_KEY），保留舊資料"); return 0
        raw = gather(); log("抓取完成：release repo", len(raw["releases"]), "issues", len(raw["issues"]), "new repos", len(raw["new_repos"]))
        user = "今天是 " + TODAY + "。\n## 目前資料 protocols.json（精簡）\n" + json.dumps([{k: p[k] for k in ("id", "name", "tags", "scores", "release")} for p in P["protocols"]], ensure_ascii=False) + "\n## 目前貓咪播報主題\n" + json.dumps([c["topic"] + ":" + c["id"] for c in L["cat"]], ensure_ascii=False) + "\n## 今日抓取 raw\n" + json.dumps(raw, ensure_ascii=False)[:150000]
        try: out = parse_json(call_ai(m[0], m[1], SYSTEM, user)); log("AI 分析完成：", m)
        except Exception as e: log("AI 失敗，保留舊資料：", repr(e)[:300]); return 0
    bakP, bakL = json.dumps(P), json.dumps(L)
    try:
        if not merge(P, L, out, True): return 0
        (DATA / "protocols.json").write_text(json.dumps(P, ensure_ascii=False, indent=1), "utf-8"); (DATA / "latest.json").write_text(json.dumps(L, ensure_ascii=False, indent=1), "utf-8")
        r = subprocess.run([sys.executable, "tools/validate_data.py"], cwd=R, capture_output=True, text=True)
        if r.returncode: raise RuntimeError(r.stdout)
        (DATA / "history" / f"{TODAY}.json").write_text(json.dumps({"protocols": P, "latest": L}, ensure_ascii=False), "utf-8"); log("已更新資料並存檔 history/")
    except Exception as e:
        log("合併/驗證失敗，還原舊資料：", str(e)[:400]); (DATA / "protocols.json").write_text(bakP, "utf-8"); (DATA / "latest.json").write_text(bakL, "utf-8")
    return 0

if __name__ == "__main__": sys.exit(main())
