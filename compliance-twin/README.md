# Compliance Twin

AI agent that automates EU AI Act & GDPR compliance. 75% is unmeasured thesis, 0 clients.

Autonomous compliance monitoring twin by Paulina Jakubowska (INCANTO / AI be My), built with Senpai.

## What works today
- External website scan: HTTPS, security headers (HSTS, CSP, X-Content-Type-Options,
  X-Frame-Options / frame-ancestors, Referrer-Policy, Permissions-Policy),
  cookie flags (Secure, HttpOnly, SameSite), privacy policy link, security.txt.
- Compliance checklists: GDPR, EU AI Act, ISO 27001, SOC 2, HIPAA, PCI DSS.
- Twin score = technical scan + checklist answers; gaps become remediation tasks.
- AI report generation in the hosted app.

Live app: https://muse.ai/s/compliance-twin-dxh7u8xk2xbo0z/mA-XqOm_7usxKcEqZ--fLZqjr7wl5uRquHONWt6WxvU
Showroom: https://frontend-beryl-ten-55.vercel.app/showroom/#compliance-twin-hero

## Run the scanner (no dependencies, Python 3.10+)
```bash
python3 scanner.py https://example.com
python3 scanner.py https://example.com --json
```

## Offer
- Enterprise Perpetual / IP Transfer: $1,000,000 one time, full source code,
  documentation, 30 days support, 2h training, self-host on-premise option.
- SaaS: $500,000 / year.
- Standalone, not bundled. 0 clients today; the 75% audit-cost figure is an
  unmeasured thesis, not a measured result.

## Roadmap architecture (deployment)
React PWA + RBAC, FastAPI multi-tenant, PostgreSQL + TimescaleDB + WORM audit log,
Nuclei/Osquery/Prowler/ScoutSuite scanners, DeepSeek/Claude + local Llama 3 + RAG,
AES-256 + post-quantum encryption, Celery/Redis + Evidence Locker, human-in-the-loop.

Paulina & Senpai
