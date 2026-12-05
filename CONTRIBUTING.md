# Contributing

Thanks for helping. The most valuable contribution is a good puzzle.

## Setup

```bash
git clone https://github.com/yashkkapilesh/product-sense-daily && cd product-sense-daily
node bin/product-sense-daily.js demo     # Node 20+, no install step, zero dependencies
npm run lint && npm test
node bin/product-sense-daily.js web      # web app on http://127.0.0.1:8790/
```

`node scripts/build-examples.js` regenerates everything in `examples/output/`; CI fails if it is stale.
`docs/demo.tape` records the terminal demo with [vhs](https://github.com/charmbracelet/vhs).

## Adding a puzzle

1. Copy a file in `puzzles/` of the same type and give it the next number (`31-your-id.json`). The file order is the schedule.
2. Fill in the fields. The format is documented in `src/schema.js`:
   - every puzzle: `id`, `type` (`variant`, `estimate`, `flaw`), `title`, `prompt`, `context`, `difficulty` (1 to 3), `tags`, `explanation`, `takeaway`, `keyIdeas` (2 to 4, each with lowercase `terms`), `answer`;
   - `variant`: `metric` and 2 or 3 `variants` (`label`, `name`, `detail`, optional `mock`); `answer` is the winner's index;
   - `estimate`: `given` facts, `unit`, `min`, `max`, `step`, `tolerance`; `answer` is the true value;
   - `flaw`: a `mock` with markers A to D and matching `options`; `answer` is the flawed option's index.
3. Drawings (`mock`) are data, not SVG: a frame (`phone` 200-360 wide or `desktop` 320-640 wide) and elements such as `bar`, `text`, `input`, `button`, `box`, `image`, `toggle`, `check`, `bars`, `marker`. See existing puzzles for coordinates.
4. Run `node bin/product-sense-daily.js validate`, then look at it: `node bin/product-sense-daily.js web` and open `/?date=` for its day.

Puzzle rules: fictional companies only; an estimate's answer must follow from its `given` facts (show the arithmetic in the explanation); a "which won" answer must reflect well-established findings, with the conditions under which it holds; one clearly best answer; explanations teach the principle, not just the answer.

## Code

Engine code in `src/` (outside `src/node/`) must stay browser-safe: it is bundled into the web page. Keep imports on one line (the bundler strips them) and top-level names unique across bundled modules (the build checks). Add tests for new behaviour.
