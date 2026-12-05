---
name: product-sense-daily
description: Play, explain or coach on the daily product-sense puzzle with the product-sense-daily CLI (which variant won, estimate the number, spot the UX flaw), validate puzzle files and build the static site. Use when someone asks for "today's product sense puzzle", "a PM puzzle", "practise product sense", "check my reasoning on this puzzle", "validate my puzzles", or wants to add a puzzle to product-sense-daily.
---

# product-sense-daily: one product-sense puzzle a day

Scores come from code, not from you. Run the CLI so the same answer always gets the same result, then coach on top. Never reveal the answer before the person has answered.

## 1. Show the page

```bash
npx -y product-sense-daily                       # today's page (local date), no answer shown
npx -y product-sense-daily --date 2026-12-05     # a specific page
npx -y product-sense-daily --format json         # the open puzzle as JSON (no answer fields)
```

Spot-the-flaw puzzles have a drawing; suggest `npx -y product-sense-daily web` to see it.

## 2. Score an answer

```bash
npx -y product-sense-daily --answer B --why "their reasoning" --format json
```

Key fields: `result.outcome` (hit | near | miss), `result.points`, `answer` (index or true value), `reasoning.covered` / `reasoning.missed` (key ideas found in the reasoning), `share` (spoiler-free text).

## 3. Coach

Write: the result in one line; what their reasoning got right (from `covered`); the most important missed idea (from `missed`) explained in your words; one question to ask next time. Do not change the outcome or invent facts beyond the puzzle.

## Puzzle authors

`npx -y product-sense-daily validate path/to/puzzles` lists every problem with its field. `build --out site` writes the self-contained web app.

## Fallback when the CLI cannot run

Read the puzzle JSON in `puzzles/` (file order is the schedule; page 1 is 2026-12-01). Choice puzzles: right index = hit (3 points), else miss (0). Estimates: within `tolerance` = hit, within twice = close (1), else miss. Say clearly that you scored it by hand.
