# FormSignal Local

**Catch common accessibility problems in HTML forms before they reach a browser or a customer.**

A private-by-design source preflight for developers, QA analysts and educators. Paste HTML or open a local file, inspect actionable findings with source-line navigation, and export a minimal JSON report. No account, upload, hosted scanner, or live website needed.

![FormSignal Local showing the synthetic broken-form example](dashboard.png)

## Why this exists

The [2026 WebAIM Million report](https://webaim.org/projects/million/) identified missing form input labels on 51% of sampled home pages; 33.1% of detected form inputs were improperly labeled. This is a measurement of that study's sample, not the entire internet. Form markup can be checked earlier in a development workflow, even when it cannot be shared with a hosted scanner.

FormSignal Local is a narrow static source preflight, not a new accessibility standard or a replacement for mature rendered-page tools like [axe-core](https://github.com/dequelabs/axe-core). Its emphasis is local, unexecuted markup, readable line references, and a source-level CLI gate.

## Try it

1. Download this repository or its **index.html** file.
2. Open **index.html** in a browser. No server needed.
3. Load the synthetic broken example, paste your own HTML, or select a local HTML file.
4. Run preflight, filter error/review results, jump to source lines, and download the aggregate JSON report.

The corrected example has zero configured findings, not a demonstrated WCAG pass. The interface includes visible focus, native buttons, labeled controls, a live result status, and a responsive layout.

### Command line and reproducible development

Use Node.js 22 or 24, with npm.

```bash
npm ci
npm test
npm run build
node cli.mjs my-form.html
node cli.mjs my-form.html --gate
```

The CLI prints a JSON report. Exit 0 means the scan ran successfully (or, with `--gate`, no error findings). Exit 2 means the gate found error findings; exit 1 means an invalid request or unreadable/oversized input. Review findings do not fail the gate.

For an example file:

```bash
node -e "require('fs').writeFileSync('sample.html',require('./samples.json').broken)"
node cli.mjs sample.html --gate
```

## Checks

| Area | Source preflight |
|---|---|
| Labeling | Missing detectable names, placeholders/title-only labels, broken or ambiguous label associations, multiple controls in one label |
| Relationships | Duplicate IDs, empty/missing/ambiguous ARIA name, description and error references |
| Required state | Native/ARIA required mismatches and manual review of ARIA-only required states |
| Keyboard/focus | Positive tabindex, potentially focusable controls hidden from assistive technology, custom interactive role review |
| Groups | Native radio grouping and detectable fieldset legend review |
| Source integrity | Parser recovery count, line/column location, bounded result count |

Rules are informed by [WAI form labeling](https://www.w3.org/WAI/tutorials/forms/labels/), [WAI form instructions](https://www.w3.org/WAI/tutorials/forms/instructions/), and [WCAG understanding: labels or instructions](https://www.w3.org/WAI/WCAG21/Understanding/labels-or-instructions). Severity labels prioritize review; they are not legal or formal WCAG conformance determinations.

## How it works

```text
HTML source → parse5 inert syntax tree → shared static checks
                                         ├─ Browser: safe text-only report
                                         └─ CLI: JSON and optional exit gate
```

The WHATWG-compatible parse5 parser is bundled into the standalone HTML. User input is never attached as executable DOM markup: the parser constructs an ordinary JavaScript syntax tree. Nothing from a scanned document is loaded or fetched. The application uses a hash-based script CSP and denies external network resources. Findings show fixed messages, generic element names, and source position without copying scanned IDs, values, names or snippets into the JSON. The app does not intentionally persist or transmit inputs. Local browser state, downloaded reports, OS logs, or other software on your device remain outside its control. Use synthetic or approved source.

Bounds: 1 MB UTF-8 input; 30,000 visited parsed nodes; parsed nesting depth 256; 2,000 detailed findings, with counts and omitted totals retained. Source position is unavailable on some parser-inserted nodes. Complexity and memory use may vary by input; these limits are not a comprehensive denial-of-service guarantee.

## Scope and limitations

- No browser rendering of supplied HTML, CSS cascade, dynamic JavaScript, runtime conditionals, shadow DOM, network fetching, computed accessible names, or complete accessibility-tree analysis.
- Visible labels and group context are approximated from source; hidden, disabled, custom, SVG and framework-generated controls may differ at runtime. Some checks are deliberately conservative heuristics.
- Not a replacement for keyboard navigation, screen-reader testing, contrast analysis, full WCAG/ACT testing, human review, or jurisdiction-specific compliance advice.
- HTML is parsed, not executed or sanitized for reuse. Never reuse arbitrary markup as trusted HTML.
- No guarantee of security, accessibility compliance, business adoption, or novelty.

## Verification and provenance

See [verification.md](verification.md) for actual local test results, including the independent UI route through real Chromium, known defects corrected during testing, and untested environments.

Runtime dependencies pinned in the lockfile: [parse5 8.0.0](https://github.com/inikulin/parse5), MIT; entities 6.0.1, BSD-2-Clause (transitive). Development build uses [esbuild 0.27.2](https://github.com/evanw/esbuild), MIT. See [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt). The downloaded HTML bundles the parser and entities tables; it needs no external runtime requests.

Portfolio project by **Renata Golisz**, with AI-assisted design, implementation and testing. All supplied examples are synthetic. Version 0.1.0; no production adoption or user study is claimed. No license grant is asserted for original project code; third-party code retains its respective license.
