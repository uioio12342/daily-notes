#!/usr/bin/env python3
"""驗證 site/data/*.json：結構、前 20 名組成（冷門多於王炸）、客戶端欄位、來源連結；並跑金鑰/明文掃描。"""
import json, pathlib, re, subprocess, sys
R = pathlib.Path(__file__).resolve().parent.parent
errs = []
bad = errs.append
P = json.loads((R/"site/data/protocols.json").read_text("utf-8"))
L = json.loads((R/"site/data/latest.json").read_text("utf-8"))
meta_ids = set()
for f in (R/"src/proto").glob("*.txt"):
    m = re.search(r'^#@meta (\{.*\})$', f.read_text("utf-8"), re.M)
    meta_ids.add(json.loads(m.group(1))["id"]) if m else bad(f"{f.name} 缺 #@meta")
ps = P["protocols"]
if not (1 <= len(ps) <= 20): bad(f"協議數量 {len(ps)}（應 ≤ 20）")
bomb = sum("王炸" in p["tags"] for p in ps); cold = sum("冷門" in p["tags"] for p in ps)
if len(ps) >= 15 and cold <= bomb: bad(f"冷門({cold})必須多於王炸({bomb})")
if not (3 <= bomb <= 8): bad(f"王炸數量 {bomb} 不在 3–8")
for p in ps:
    if p["id"] not in meta_ids: bad(f"{p['id']} 沒有對應的一鍵部署 src/proto 檔")
    for k in ("stability", "evasion", "speed", "heat", "novelty"):
        v = p["scores"].get(k)
        if not isinstance(v, (int, float)) or not 1 <= v <= 10: bad(f"{p['id']} 分數 {k}={v}")
    for c in ("v2rayng", "nekobox", "flclash", "clashparty", "clashverge"):
        s = p["clients"].get(c)
        if not s or s.get("s") not in ("y", "n", "p", "u"): bad(f"{p['id']} 客戶端 {c} 缺失/不合法")
    if not p.get("sources"): bad(f"{p['id']} 沒有來源")
    if not str(p.get("repo", "")).startswith("https://github.com/"): bad(f"{p['id']} 官方 GitHub 連結缺失")
    for s in p.get("sources", []):
        if not re.match(r"https?://", s.get("u", "")): bad(f"{p['id']} 來源網址不合法：{s}")
if sorted(p["rank"] for p in ps) != list(range(1, len(ps) + 1)): bad("rank 不連續")
for k in ("cat", "gfw_updates", "timeline", "leak", "privacy"):
    if not L.get(k): bad(f"latest.json 缺 {k}")
ids = {p["id"] for p in ps}
for c in L.get("cat", []):
    if not c.get("say") or not c.get("topic"): bad(f"貓咪播報缺欄位：{c.get('id')}")
    if c.get("go") and c["go"] not in ids: bad(f"貓咪 go 指向不存在的協議：{c['go']}")
r = subprocess.run([sys.executable, str(R/"tools/scan_secrets.py")], capture_output=True, text=True)
if r.returncode: bad("金鑰/明文掃描失敗：" + r.stdout.strip())
if errs:
    print("資料驗證失敗：\n- " + "\n- ".join(errs)); sys.exit(1)
print(f"資料驗證通過：{len(ps)} 個協議（王炸 {bomb}／冷門 {cold}），金鑰/明文掃描通過")
