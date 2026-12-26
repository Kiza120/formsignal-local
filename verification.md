# Verification — FormSignal Local 0.1.0

## Executed locally, 26 December 2026

- Node.js 24.24.0, npm 11.21.3: **15 of 15 automated tests passing**.
- Chromium 158.0.8127.0 (Playwright 1.62.0): **two complete browser workflows passing** at 1440 × 1000 and 390 × 844, both repeated.
- Browser checks exercised actual synthetic examples, results/filtering, source-line navigation, JSON downloads, local file import, file-size rejection, clearing, and hostile HTML containing a script, remote image, iframe, CSS import and meta refresh. No supplied script executed; zero monitored outbound HTTP(S) requests; no browser JS errors; no horizontal page overflow at either viewport.
- Broken synthetic example: seven controls, ten errors and six review findings. Corrected example: six controls, zero errors and zero review findings.
- Parser recovery, explicit and wrapping labels, HTML entities, placeholders, title-only names, native buttons, duplicate/ambiguous IDs, ARIA references, hidden/inert controls, required state, focus warnings, radio grouping, excluded markup, privacy and resource bounds are covered by automated tests; CLI and browser consume the same underlying core.
- Two QA findings were corrected: noscript parse mode originally caused incorrect reparenting, and selecting a modified file with the same filename did not fire the upload control again. Both were retested.

## Reproduce

```bash
npm ci
npm test
npm run build
python -m pip install playwright==1.62.0
python -m playwright install chromium
python browser_test.py
```

Optional: set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an installed Chromium executable for local testing. The browser test updates dashboard.png with an actual desktop screenshot.

## Coverage boundaries

Firefox, WebKit, physical phone hardware and actual assistive technology sessions were not tested. No external penetration test or accessibility certification was performed. The browser test only monitors HTTP(S) attempts in its tested workflows, not every possible environmental side effect. CI configuration is provided, but no hosted run is claimed here.

Repeated builds produced identical SHA-256: `7df3910db85ec1823410749433cc02dad3413bc62609054e0b6d6d76eaa20267` for index.html. Final rerun: 15 passing, 0 failing, and both Chromium workflows passing.
