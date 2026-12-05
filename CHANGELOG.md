# Changelog

## Unreleased

- Improve report navigation, keyboard focus, mobile controls, and print behavior while retaining the tool-specific visual system.
- Fix an input, browser-state, or disclosure issue covered by a regression check.

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [0.1.0] - 2026-12-05

### Added
- 30 hand-written puzzles: 10 "which variant won", 10 "estimate the number" and 10 "spot the flaw", each with an explanation, a takeaway and key ideas.
- Drawn interface sketches from a small, validated data format (phone and desktop frames, 15 element kinds, lettered markers).
- Puzzle validator (`product-sense-daily validate`) with clear per-field messages.
- Deterministic scoring: hit 3, close 1, miss 0; estimate tolerance bands; reasoning coverage against key ideas.
- Local history with current and best streaks, practice pages that never touch the streak, and torn stubs for the last seven days.
- Static web app built into one self-contained HTML file, mobile first, keyboard accessible, light and dark.
- Spoiler-free share text, a 1200x630 SVG share card and a shields.io streak badge.
- CLI: today, demo, build, web (127.0.0.1), list, card, stats; text, JSON and Markdown output.
- Optional BYOK LLM coaching on written reasoning (Anthropic, OpenAI-compatible, Ollama).
- Agent Skill, CI, CodeQL, Dependabot and issue templates.

[0.1.0]: https://github.com/yashkkapilesh/product-sense-daily/releases/tag/v0.1.0
