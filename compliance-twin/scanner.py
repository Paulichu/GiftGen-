#!/usr/bin/env python3
"""Compliance Twin external scanner: headers, cookies, privacy, security.txt."""
import json, ssl, sys, urllib.request, urllib.error
from urllib.parse import urljoin, urlparse

CHECKS = [
    ("https", "HTTPS enabled"),
    ("hsts", "Strict-Transport-Security"),
    ("csp", "Content-Security-Policy"),
    ("xcto", "X-Content-Type-Options: nosniff"),
    ("frame", "Clickjacking protection (X-Frame-Options / frame-ancestors)"),
    ("referrer", "Referrer-Policy"),
    ("permissions", "Permissions-Policy"),
    ("cookies", "Cookie flags Secure/HttpOnly/SameSite"),
    ("privacy", "Privacy policy link"),
    ("security_txt", "security.txt"),
]

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "ComplianceTwin/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=15, context=ssl.create_default_context()) as r:
            body = r.read(300_000).decode("utf-8", "ignore")
            return r.status, dict(r.headers), r.headers.get_all("Set-Cookie") or [], body, r.geturl()
    except urllib.error.HTTPError as e:
        return e.code, dict(e.headers or {}), (e.headers.get_all("Set-Cookie") if e.headers else []) or [], "", url

def scan(url):
    if not urlparse(url).scheme:
        url = "https://" + url
    status, h, cookies, body, final = fetch(url)
    hl = {k.lower(): v for k, v in h.items()}
    low = body.lower()
    sec_status = 0
    try:
        sec_status, *_ = fetch(urljoin(final, "/.well-known/security.txt"))
    except Exception:
        pass
    results = {
        "https": final.startswith("https://"),
        "hsts": "strict-transport-security" in hl,
        "csp": "content-security-policy" in hl,
        "xcto": hl.get("x-content-type-options", "").lower() == "nosniff",
        "frame": "x-frame-options" in hl or "frame-ancestors" in hl.get("content-security-policy", ""),
        "referrer": "referrer-policy" in hl,
        "permissions": "permissions-policy" in hl,
        "cookies": all(all(f in c.lower() for f in ("secure", "httponly", "samesite")) for c in cookies),
        "privacy": any(w in low for w in ("privacy", "datenschutz", "polityka prywatności", "rodo", "gdpr")),
        "security_txt": sec_status == 200,
    }
    passed = sum(results.values())
    return {"url": final, "status": status, "score_percent": round(100 * passed / len(CHECKS)),
            "checks": [{"id": i, "label": label, "pass": results[i]} for i, label in CHECKS],
            "tasks": [f"Fix: {label}" for i, label in CHECKS if not results[i]]}

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python3 scanner.py https://example.com [--json]"); raise SystemExit(2)
    out = scan(sys.argv[1])
    if "--json" in sys.argv:
        print(json.dumps(out, indent=2, ensure_ascii=False))
    else:
        print(f"{out['url']}  HTTP {out['status']}  score {out['score_percent']}%")
        for c in out["checks"]:
            print(("PASS " if c["pass"] else "FAIL ") + c["label"])
        for t in out["tasks"]:
            print("TASK:", t)
