# product-sense-daily

One product-sense puzzle a day, for PMs and people preparing for PM interviews. Guess which
variant won a test, estimate a number from a few facts, or spot the flaw on a drawn screen.
Thirty hand-written puzzles, one per date, scored by code, with a local streak and share text
that never gives the answer away.

[![CI](https://github.com/yashkkapilesh/product-sense-daily/actions/workflows/ci.yml/badge.svg)](https://github.com/yashkkapilesh/product-sense-daily/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)
[![product sense: 5-day streak](https://img.shields.io/badge/product%20sense-5--day%20streak-E63946)](examples/output/demo.md)

![Share card: a tear-off calendar page for Saturday 5 December, "Called the winner on page 5", a 5-day streak and the torn stubs of the last seven days](examples/output/card-hit.svg)

![The web app: the calendar page, the streak, and today's puzzle with two drawn pricing pages](docs/web-app.png)

## What's New

- **v0.1.0 (2026-12-05)**: first release. 30 puzzles in three types, drawn interface sketches,
  a puzzle validator, deterministic scoring and streaks, a self-contained web app, share text,
  a share card, a badge, an Agent Skill and optional BYOK coaching. See the [CHANGELOG](CHANGELOG.md).

## Quickstart

```bash
npx product-sense-daily web          # build the web app and open http://127.0.0.1:8790/
npx product-sense-daily              # today's page in the terminal
npx product-sense-daily --answer B --why "the default is sticky"
npx product-sense-daily demo         # keyless demo: page 5, answered, with feedback
```

From source (Node 20+, zero dependencies):

```bash
git clone https://github.com/yashkkapilesh/product-sense-daily && cd product-sense-daily
node bin/product-sense-daily.js demo
node bin/product-sense-daily.js build --out site    # one self-contained site/index.html
```

`site/index.html` works opened straight from disk or from any static host (GitHub Pages,
Netlify, an S3 bucket). There is no server-side code.

## How a day works

1. Everyone gets the same page on the same date. Page 1 was 1 December 2026; the 30 puzzles
   repeat in order, and the three types alternate so no type comes up two days running.
2. Read the page, pick an answer (or type an estimate) and, if you like, write a line of reasoning.
3. Lock it in. One answer per page. You get the verdict, the explanation, the takeaway and a
   check of your reasoning against the puzzle's key ideas.
4. Copy the share text or download the card. Come back tomorrow; the torn stubs at the top show
   the last seven days. Past pages open as practice and never change your streak.

## Sample output

Real output of `product-sense-daily demo` (excerpt; full run in [examples/output/demo.txt](examples/output/demo.txt)):

```text
  Hit  3 points
  You chose B, Yearly selected. Right.

  B won. Most people keep whatever is preselected: switching takes effort
  and the default reads as the recommendation. Showing yearly as a monthly
  equivalent also anchors the visitor on the lower number. The condition for
  a default like this to be fair, and to avoid refund requests later, is
  that the total ($144 billed today) is stated plainly next to the price, as
  it is here.

  Takeaway: A default is a decision you make for most of your users. Choose
  it on purpose, and state what it costs.

  Your reasoning covered 2 of 3 key ideas
    covered  People stick with the default
    covered  The monthly equivalent anchors on a lower price
    missed   The total billed must stay clear

  Share
    Product Sense Daily, page 5 (Sat 5 Dec)
    Which won: called the winner
    ··■□◩■■  5-day streak
    github.com/yashkkapilesh/product-sense-daily
```

The share text in the browser is the same four lines: page and date, the type and a
spoiler-free result, one square per day (filled hit, half close, empty miss, dot not played)
and the streak.

## The three puzzle types

| Type | You see | You answer | Scoring |
| --- | --- | --- | --- |
| Which variant won? | A test setup, the metric that decided it and both variants drawn side by side | A, B (or C) | Right 3 points, wrong 0 |
| Estimate the number | A short scenario and the facts to work from; the answer follows from them | A number, by typing or on a slider | Within the tolerance 3 (hit), within twice the tolerance 1 (close), else 0 |
| Spot the flaw | One drawn screen with four lettered regions | A to D | Right 3 points, wrong 0 |

**Streak**: consecutive days answered on the day itself, whatever the result. Missing today does
not break it until tomorrow. **Reasoning check**: each puzzle lists 2 to 4 key ideas with trigger
terms; your text covers an idea when one of its terms appears at a word start. It is feedback on
the argument and never changes the points.

## Why not a quiz app or interview flashcards?

Flashcards test recall of frameworks. These puzzles ask for judgement on a concrete case and
then explain the principle, the conditions under which it holds and the trade-off, in about a
minute a day. The puzzles are plain JSON files anyone can review and extend, the scoring is
code you can read, and nothing is sent anywhere: no account, no analytics, no ads.

## Puzzles and the validator

Puzzles live in [`puzzles/`](puzzles), one JSON file each; the file order is the schedule
([examples/output/schedule.md](examples/output/schedule.md)). Drawings are a small data format
(frames, inputs, buttons, toggles, charts, markers), not raw SVG, so a contributed puzzle cannot
inject markup. `product-sense-daily validate [dir]` checks every field, length, range and
coordinate and exits 1 on any problem.

## Agent skill

Claude Code: copy `skill/product-sense-daily/` to `~/.claude/skills/`. Codex, Cursor and Gemini
CLI: point them at the same `SKILL.md`. The skill runs the CLI to score, then coaches on the result.

## Privacy

The web app makes no network requests. Your answers and streak are kept in this browser's
`localStorage` (key `psd.history.v1`); reasoning text stays in the tab's `sessionStorage`.
"Clear my history" in the footer removes everything. The CLI's optional `--llm` flag sends the
puzzle, the right answer, your answer and your reasoning (nothing else) to the provider you
choose, prints the size and destination first, uses HTTPS and reads keys from environment
variables only. See [SECURITY.md](SECURITY.md).

## Configuration

| Option | What it does |
| --- | --- |
| `--date YYYY-MM-DD` | Show or answer a specific page |
| `--history file.json` | Keep your CLI streak in a file (same shape as the web app's storage) |
| `--puzzles dir` | Use your own puzzle folder for every command |
| `--card file.svg`, `card -o` | Write the 1200x630 share card |
| `--badge`, `--badge-json` | shields.io streak badge |
| `--format json\|md` | Machine-readable or Markdown output |
| `--llm [anthropic\|openai\|ollama]` | Coaching on your reasoning. `ANTHROPIC_API_KEY`, or `OPENAI_API_KEY` + `OPENAI_BASE_URL` + `OPENAI_MODEL`, or `OLLAMA_HOST` + `OLLAMA_MODEL` |

## Roadmap

- More puzzles, including community packs by topic (growth, B2B, platform)
- An archive view with all past pages and your result on each
- Export and import of history between browsers

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the puzzle format and the rules for a good puzzle.
`docs/demo.tape` records the terminal demo with vhs.

## Part of the PM tools family

Free, local-first, deterministic tools for product people:

- [momtest-lint](https://github.com/yashkkapilesh/momtest-lint): grades the interviewer, not the interview: a deterministic Interviewer Score for customer-interview transcripts
- [contradiction-miner](https://github.com/yashkkapilesh/contradiction-miner): research synthesis that surfaces disagreement instead of averaging it away
- [pulse](https://github.com/yashkkapilesh/pulse): what the internet said about your product in the last 30 days, as a weekly digest
- [churn-autopsy](https://github.com/yashkkapilesh/churn-autopsy): a cause-of-death certificate and coroner's report for every customer you lost
- [interview-copilot](https://github.com/yashkkapilesh/interview-copilot): a quiet Chrome side-panel co-pilot for live interviews, with a coverage heatmap
- [prdroast](https://github.com/yashkkapilesh/prdroast): roast my PRD: a deterministic 12-dimension critic with a shareable score card
- [reqlint](https://github.com/yashkkapilesh/reqlint): ESLint for requirements: 25 EARS/INCOSE rules, SARIF, GitHub Action and VS Code extension
- [spec-bridge](https://github.com/yashkkapilesh/spec-bridge): compiles a PRD into GitHub Spec Kit / OpenSpec specs with EARS criteria and a gap report
- [receipts](https://github.com/yashkkapilesh/receipts): an evidence-graded PRD: every claim tagged and linked to its source
- [edge-oracle](https://github.com/yashkkapilesh/edge-oracle): the unhappy-path generator: a ranked edge-case matrix and Gherkin from a user story
- [spec-drift](https://github.com/yashkkapilesh/spec-drift): did we build what we specified? spec fidelity for every pull request
- [trace-graph](https://github.com/yashkkapilesh/trace-graph): why does this feature exist? quote-to-release traceability over a local graph
- [rice-calibrate](https://github.com/yashkkapilesh/rice-calibrate): a forecasting score for PMs: how well your RICE estimates matched reality
- [hippo-detector](https://github.com/yashkkapilesh/hippo-detector): roadmap provenance: which items came from evidence and which from the loudest voice
- [premortem](https://github.com/yashkkapilesh/premortem): a red-team panel of five personas for every bet, with a kill memo
- [roadmap-timemachine](https://github.com/yashkkapilesh/roadmap-timemachine): churn analytics for roadmaps: slips, thrash and zombie items over time
- [statusd](https://github.com/yashkkapilesh/statusd): cross-tool status diffs, written once for execs, engineering and sales
- [decision-ledger](https://github.com/yashkkapilesh/decision-ledger): product decision records detected from Slack and kept in a ledger
- [meeting-receipt](https://github.com/yashkkapilesh/meeting-receipt): the cost and outcome of every meeting, from a calendar export
- [alignment-radar](https://github.com/yashkkapilesh/alignment-radar): a misalignment heatmap: do we actually agree on the strategy?
- [exec-lens](https://github.com/yashkkapilesh/exec-lens): any doc rewritten as an exec brief, a sales FAQ and a risk view
- [ab-sanity](https://github.com/yashkkapilesh/ab-sanity): would your A/B test survive a stats reviewer?
- [track-audit](https://github.com/yashkkapilesh/track-audit): tracking plan versus code: missing, unplanned and renamed events
- [metric-tree](https://github.com/yashkkapilesh/metric-tree): north-star decomposition with every leaf checked against real events
- [launch-gate](https://github.com/yashkkapilesh/launch-gate): launch readiness checks in CI, with a go/no-go board
- [post-launch-review](https://github.com/yashkkapilesh/post-launch-review): an open post-launch evaluation: targets hit or missed, keep, iterate or kill
- [screen2process](https://github.com/yashkkapilesh/screen2process): as-is processes and BPMN from screen recordings and click logs
- [uat-runner](https://github.com/yashkkapilesh/uat-runner): from acceptance criteria to a recorded UAT run and an evidence pack
- [rules-archaeologist](https://github.com/yashkkapilesh/rules-archaeologist): business rules dug out of legacy code, with file:line traceability
- [change-impact](https://github.com/yashkkapilesh/change-impact): BRD diff and blast radius across stories, tests and APIs
- [pm-wrapped](https://github.com/yashkkapilesh/pm-wrapped): your year in product, as a deck of story cards
- [pm-bench](https://github.com/yashkkapilesh/pm-bench): an open benchmark of LLMs on PM work
- [product-sense-daily](https://github.com/yashkkapilesh/product-sense-daily): **this repo**
- [pm-interview-gym](https://github.com/yashkkapilesh/pm-interview-gym): mock PM interviews with rubric scoring
- [product-md](https://github.com/yashkkapilesh/product-md): product.md and a Product Context MCP server: the anchor standard

If a puzzle taught you something, a star helps other PMs find product-sense-daily.

## License

MIT. Embedded fonts: Schibsted Grotesk and JetBrains Mono (SIL Open Font License, see
`src/assets/fonts/`).
