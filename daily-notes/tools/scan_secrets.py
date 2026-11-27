#!/usr/bin/env python3
"""掃描整個專案：沒有真實金鑰樣式、沒有通行碼明文（用雜湊比對，不在程式碼裡存明文）。"""
import hashlib, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent
cfg = (R/"site/config.js").read_text("utf-8")
H = re.search(r'ACCESS_HASH:\s*"([0-9a-f]{64})"', cfg).group(1)
PATS = [r"AIza[0-9A-Za-z_\-]{30,}", r"sk-ant-[A-Za-z0-9_\-]{10,}", r"sk-or-[A-Za-z0-9_\-]{10,}", r"gh[pousr]_[A-Za-z0-9]{30,}", r"github_pat_[A-Za-z0-9_]{20,}", r"cfut_[A-Za-z0-9]{20,}"]
bad = []
for f in R.rglob("*"):
    if not f.is_file() or ".git/" in str(f) or f.suffix in (".png", ".jpg", ".zip", ".gz"): continue
    try: t = f.read_text("utf-8")
    except Exception: continue
    for pat in PATS:
        if re.search(pat, t): bad.append(f"{f.relative_to(R)}: 疑似金鑰 {pat}")
    for tok in set(re.findall(r"[A-Za-z0-9][A-Za-z0-9_\-!@#$%^&*.]{7,40}", t)):
        if hashlib.sha256(tok.encode()).hexdigest() == H: bad.append(f"{f.relative_to(R)}: 出現通行碼明文")
if bad:
    print("\n".join(bad)); sys.exit(1)
print("金鑰/明文掃描通過")
