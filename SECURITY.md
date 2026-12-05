# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | Yes |
| < 0.1 | No |

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub: **Security > Report a vulnerability** on https://github.com/yashkkapilesh/product-sense-daily (private vulnerability reporting). Do not open a public issue, and do not attach a real calendar export.

We aim to acknowledge reports within **3 business days**, give an initial assessment within **7 days**, and ship a fix for confirmed high-severity issues within **30 days**. We will credit you in the release notes unless you prefer otherwise.

## Scope

In scope: the CLI, the puzzle loader and validator, the scoring and history code, the share card and terminal renderers, the built web app, the local server (`product-sense-daily web`) and the optional LLM client.

Out of scope: vulnerabilities in browsers or third-party LLM providers, and issues that require an attacker to already control your machine.

## Threat model (local-first)

The game holds little personal data (your answers, streak and any reasoning you type), and keeps it on your device. Puzzle files are the main untrusted input, because anyone can contribute or point the CLI at a folder.

- **Puzzle files are untrusted.** Each file is capped at 64 KB and validated field by field (types, lengths, ranges, element kinds, coordinates inside the drawing) before anything renders it. Drawings are a small data format, not SVG markup, so a puzzle cannot inject tags or scripts. No `eval`, no dynamic code, no shell.
- **Output is escaped.** Every puzzle-derived string is escaped in SVG; the built page embeds puzzle data as JSON with `<` escaped so it cannot close the script tag. Terminal output strips control characters.
- **Web app.** One self-contained HTML file with a strict CSP (`default-src 'none'`, inline script and style only, `img-src data: blob:`, `font-src data:`), no network requests, no third-party code, DOM built with `createElement`/`textContent` only. History lives in `localStorage` and is re-validated on every read. Reasoning text stays in `sessionStorage` for the tab.
- **Local server.** `product-sense-daily web` binds to 127.0.0.1, serves only the built folder, decodes the path and then checks that the resolved file is inside that folder (so `..%2f` and `%2e%2e/` cannot escape), and allows GET and HEAD only.
- **Network.** None by default. `--llm` is opt-in, prints how much is sent and where before sending (the puzzle, the right answer, your answer and your reasoning, nothing else), requires HTTPS for remote providers (plain HTTP only for localhost) and times out after 60 seconds. API keys are read from environment variables only and never written to disk or logs.
