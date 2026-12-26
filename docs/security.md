# Website security controls

This public static site intentionally publishes aggregated public DPR datasets. There is no application backend, user login, form, credential store, or payment function. HTTPS and HSTS are provided by GitHub Pages.

## Browser hardening

The pinned D3 7.9.0 browser bundle is served locally from `assets/vendor/d3-7.9.0.min.js`. It was verified against the npm registry `d3@7.9.0` package integrity SHA-512 `e1U46jVP+w7Iut8Jt8ri1YsPOvFpg46k+K8TpCb0P+zjCkjkPnV7WzfDJzMHy1LnA+wj5pLT1wjO901gLXeEhA==` and independently matched the jsDelivr version byte-for-byte. Bundle SHA-256: `f2094bbf6141b359722c4fe454eb6c4b0f0e42cc10cc7af921fc158fceb86539`. Preserve the upstream license. Update via a reviewed PR, verify package integrity and the bundle hash, then run the tests.

All public pages set a content security policy (CSP) in HTML: script loading is same-origin, with no inline scripts or unsafe-eval, and connections are same-origin. Inline styles remain allowed because D3 dynamically styles charts and the existing homepage uses inline CSS. External source links navigate normally and send no referrer. GitHub Pages does not provide our site arbitrary response-header configuration; the meta policy does not support frame-ancestors, and HSTS/X-Content-Type-Options/Permissions-Policy/anti-framing HTTP headers should be revisited if hosting moves to a service allowing response-header controls.

`assets/js/security.js` accepts only HTTPS URLs on enumerated official DPR hosts for source links from data. It parses CSV using D3 csvParseRows, not the unsafe-eval-requiring default D3 csv loader, and checks duplicate/prototype-sensitive headers and row width. Generated CSV exports neutralize formula-like string cells with an apostrophe; genuine negative numeric values and numeric literals are unchanged. Static public CSVs are also checked by the regression test.

## Review and validate

Run from repository root with current Node.js, no network or dependency installation required:

```
node scripts/test-security.cjs
```

The test verifies the vendor hash, CSP and same-origin script tags, blocked source URL examples, expected CSV parsing/formatting and spreadsheet protections, and formula-like text in the published CSV files. A read-only PR validation workflow uses a pinned checkout commit, no persisted Git credentials, no deployment, and no secrets. Browser regressions were run against all 14 pages at desktop and mobile widths (1440 / 390 px), including dashboard filter changes, without runtime errors or CSP violations.

Maintain independent backups, keep account 2FA and recovery methods up to date, restrict repository collaborator/app access, avoid direct production branch pushes, and validate candidate updates before merging. Never store secrets, internal datasets, raw source records containing private details, or personal information in this public repository. Deleted content can remain recoverable in Git history and forks.

