#!/usr/bin/env python3
"""驗證 site/data/*.json：結構、前 20 名組成（冷門多於王炸）、客戶端欄位、來源連結；並跑金鑰/明文掃描。
安全修正（2026-12-01）：
  - trend.dir 只允許 up/down/flat（擋 app.js 屬性 XSS）
  - 協議 id 必須是 [a-z0-9-]{3,30}
  - 所有字串不得含 HTML 標籤、javascript:、on*= 事件屬性
  - src/proto 的 #@meta 中 dir/name 不得含可注入 bash 的字元
"""
import json, pathlib, re, subprocess, sys
R = pathlib.Path(__file__).resolve().parent.parent
errs = []
bad = errs.append
P = json.loads((R/"site/data/protocols.json").read_text("utf-8"))
L = json.loads((R/"site/data/latest.json").read_text("utf-8"))

ID_RE = re.compile(r"[a-z0-9-]{3,30}")
DIR_OK = {"up", "down", "flat"}
SUSPICIOUS = re.compile(
    r"<\s*/?\s*(script|iframe|img|svg|object|embed|style|link|meta|form|input|a|base)\b"
    r"|javascript\s*:|data\s*:\s*text/html|[\s\"'/]on[a-z]+\s*=",
    re.I)
META_DIR_RE = re.compile(r"[a-z0-9-]{1,40}")
META_NAME_BAD = re.compile(r"[\"'`$\\\n\r;|&<>]")

def walk(o, path):
    if isinstance(o, str):
        if SUSPICIOUS.search(o): bad(f"{path} 含可疑 HTML/JS：{o[:60]!r}")
    elif isinstance(o, dict):
        for k, v in o.items():
            if not isinstance(k, str) or SUSPICIOUS.search(k): bad(f"{path} 有可疑鍵名：{str(k)[:40]!r}")
            walk(v, f"{path}.{k}")
    elif isinstance(o, list):
        for i, v in enumerate(o): walk(v, f"{path}[{i}]")

meta_ids = set()
for f in (R/"src/proto").glob("*.txt"):
    m = re.search(r'^#@meta (\{.*\})$', f.read_text("utf-8"), re.M)
    if not m:
        bad(f"{f.name} 缺 #@meta"); continue
    meta = json.loads(m.group(1))
    meta_ids.add(meta["id"])
    if not ID_RE.fullmatch(str(meta.get("id", ""))): bad(f"{f.name} 的 meta.id 不合法")
    if "dir" in meta and not META_DIR_RE.fullmatch(str(meta["dir"])): bad(f"{f.name} 的 meta.dir 含不合法字元")
    if "name" in meta and META_NAME_BAD.search(str(meta["name"])): bad(f"{f.name} 的 meta.name 含可注入 bash 的字元")

ps = P["protocols"]
if not (1 <= len(ps) <= 30): bad(f"協議數量 {len(ps)}（應 ≤ 30）")
bomb = sum("王炸" in p["tags"] for p in ps); cold = sum("冷門" in p["tags"] for p in ps)
if len(ps) >= 15 and cold <= bomb: bad(f"冷門({cold})必須多於王炸({bomb})")
if not (3 <= bomb <= 8): bad(f"王炸數量 {bomb} 不在 3–8")
for p in ps:
    if not ID_RE.fullmatch(str(p.get("id", ""))): bad(f"協議 id 不合法：{str(p.get('id'))[:40]!r}")
    if p["id"] not in meta_ids: bad(f"{p['id']} 沒有對應的一鍵部署 src/proto 檔")
    for k in ("stability", "evasion", "speed", "heat", "novelty"):
        v = p["scores"].get(k)
        if not isinstance(v, (int, float)) or isinstance(v, bool) or not 1 <= v <= 10: bad(f"{p['id']} 分數 {k}={v}")
    if not isinstance(p.get("rank"), int): bad(f"{p['id']} rank 不是整數")
    if "composite" in p and not isinstance(p["composite"], (int, float)): bad(f"{p['id']} composite 不是數字")
    tr = p.get("trend")
    if tr is not None:
        if not isinstance(tr, dict) or tr.get("dir", "flat") not in DIR_OK: bad(f"{p['id']} trend.dir 只能是 up/down/flat")
    for c in ("v2rayng", "nekobox", "flclash", "clashparty", "clashverge"):
        s = p["clients"].get(c)
        if not s or s.get("s") not in ("y", "n", "p", "u"): bad(f"{p['id']} 客戶端 {c} 缺失/不合法")
    if not p.get("sources"): bad(f"{p['id']} 沒有來源")
    if not str(p.get("repo", "")).startswith("https://github.com/"): bad(f"{p['id']} 官方 GitHub 連結缺失")
    for s in p.get("sources", []):
        if not re.match(r"https://", s.get("u", "")): bad(f"{p['id']} 來源網址必須是 https：{s}")
if sorted(p["rank"] for p in ps) != list(range(1, len(ps) + 1)): bad("rank 不連續")
for k in ("cat", "gfw_updates", "timeline", "leak", "privacy"):
    if not L.get(k): bad(f"latest.json 缺 {k}")
ids = {p["id"] for p in ps}
for c in L.get("cat", []):
    if not c.get("say") or not c.get("topic"): bad(f"貓咪播報缺欄位：{c.get('id')}")
    if c.get("go") and c["go"] not in ids: bad(f"貓咪 go 指向不存在的協議：{c['go']}")

walk(P, "protocols.json")
walk(L, "latest.json")

r = subprocess.run([sys.executable, str(R/"tools/scan_secrets.py")], capture_output=True, text=True)
if r.returncode: bad("金鑰/明文掃描失敗：" + r.stdout.strip())
if errs:
    print("資料驗證失敗：\n- " + "\n- ".join(errs)); sys.exit(1)
print(f"資料驗證通過：{len(ps)} 個協議（王炸 {bomb}／冷門 {cold}），金鑰/明文掃描通過")
