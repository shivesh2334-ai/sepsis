# SepsisAssess — NICE NG253 Clinical Decision Support

> Evidence-based sepsis recognition, risk stratification, and early management for adults ≥16 years (non-pregnant).
> Based on **NICE Guideline NG253** (Published November 2025, amended January 2026).

---

## Features

- ✅ **Setting-aware** — Community/Custodial or Acute Hospital/Ambulance pathways
- ✅ **NEWS2 Calculator** — Full 7-parameter scoring with live preview
- ✅ **Risk Stratification** — High / Moderate / Low / Very Low per NG253
- ✅ **Single Parameter 3-Point Flag** — §1.6.2 / §1.8.18 / §1.8.24 logic
- ✅ **Vulnerability Factors** — §1.2.1 checklist including neutropenic flag
- ✅ **Community Table 1 Criteria** — All 19 high/moderate-high criteria
- ✅ **Management Plans** — Action bundles with NICE section references
- ✅ **Antibiotic timing** — 1h / 3h / 6h windows per risk level
- ✅ **IV Fluid guidance** — 250 ml bolus stepped approach §1.8.4–1.8.9
- ✅ **Vasopressor discussion prompts** — §1.8.11–1.8.13
- ✅ **Hypoperfusion upgrade** — Lactate >2 / AKI → High risk §1.8.20
- ✅ **Source control reminders** — §1.11 investigations
- ✅ **Discharge & information** — §1.14–1.16 reminders

---

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS
- **Deployment**: Vercel (Mumbai `bom1` region)
- **No external API dependencies** — all logic runs client-side

---

## Local Development

```bash
npm install
npm run dev
# → http://localhost:3000
```

## Deploy to Vercel

### Option 1 — Vercel CLI
```bash
npm i -g vercel
vercel --prod
```

### Option 2 — GitHub + Vercel Dashboard (recommended)
1. Push this repo to GitHub
2. Go to [vercel.com/new](https://vercel.com/new)
3. Import the GitHub repository
4. Framework: **Next.js** (auto-detected)
5. Deploy — no environment variables needed

---

## Clinical Disclaimer

This tool is a **clinical decision support aid only**. It does not replace clinical judgement or professional responsibility. Always apply recommendations in the context of the individual patient, their preferences, and local protocols.

**NICE NG253 does not cover:**
- Pregnant or recently pregnant people (see separate NICE guideline)
- People under 16 (see separate NICE guideline)

---

## Guideline Reference

> NICE Guideline NG253: *Suspected sepsis in people aged 16 or over: recognition, assessment and early management*  
> Published: 19 November 2025 | Amended: January 2026  
> https://www.nice.org.uk/guidance/ng253

Built by [EMC Digitals](https://emcdigital.com) — Dr. Shivesh Kumar
