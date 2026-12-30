AWDC KUBOW UI SESSION REPORT

Work order: 2026-12-11. Frontend-only Kubow UI pass for AWDC Query Studio. Unsupervised session: ambiguities are logged here with the reading taken.

## Task 0: Preflight and hard-stop checks

### Repository and branch state

- Repository: awdc-query-studio. `git rev-parse --show-toplevel` returned `C:/Users/fapul/Source/repos/awdc-query-studio`. `origin` is `https://github.com/fapulito/awdc-query-studio.git`.
- Working branch: `watsonx-granite-adapter` at `66e838a`. It is up to date with `origin/watsonx-granite-adapter`.
- `origin/main` is at `aae4852`. This session works from `watsonx-granite-adapter`, not from `main`. The two differ, so the Stripe changes on `main` are not necessarily in this checkout. The session does not merge, rebase, push, or deploy.
- Tree state: clean for tracked files. The only untracked path is `.kiro/` (the spec files for this session). It is not a scoped target and is not part of the commit.
- The three Stripe files (`.env.example`, `modules/app_core.py`, `tests/test_billing.py`) have no uncommitted changes in this checkout. They are never edited or staged by this session.
- `git status --porcelain` over `.env.example`, `modules/app_core.py`, `tests/test_billing.py`, `templates`, `static`, and `config.py` printed nothing, so no scoped target file has uncommitted changes.

### `git fetch` output

```
(no output) exit code 0
```

### `git status` output

```
On branch watsonx-granite-adapter
Your branch is up to date with 'origin/watsonx-granite-adapter'.

Untracked files:
  (use "git add <file>..." to include in what will be committed)
	.kiro/

nothing added to commit but untracked files present (use "git add" to track)
```

### Scoped files read

| File | Result |
|---|---|
| templates/index.html | Read. Present. |
| templates/login.html | Read. Present. |
| templates/pricing.html | Read. Present. |
| static/app.js | Read. Present (643 lines). |
| static/style.css | Read (633 lines, key rules inspected). Present. |
| static/images | Listed. Present. |
| config.py (APP_NAME, APP_DESCRIPTION) | Read. Present. |

### Current identity and copy findings (to fix in Task 2)

- `config.py:296` `APP_NAME` default is `'Chatbot Assistant'`.
- `config.py:297` `APP_DESCRIPTION` default is `'AI-powered chatbot with MCP integration for Oracle APEX and PDF documents'`.
- `templates/index.html:49` has `<h1>Chatbot Assistant</h1>` and a hard-coded `<p>Ask questions about your data</p>`. The page `<title>` and meta tags use `metadata.app_name` and `metadata.app_description`, so they follow the config defaults.
- `templates/login.html` has no hard-coded "Chatbot Assistant" or "Oracle APEX". Its heading is `Welcome to {{ metadata.app_name }}`, so it follows `APP_NAME`.
- `templates/pricing.html` header uses `{{ metadata.app_name }}`. Its prices are `$0 / month` (Free) and `$9 / month` (Pro). They are left untouched.
- A `Select-String` over the templates, `static/app.js`, `static/style.css`, and `config.py` for "Chatbot Assistant", "Oracle APEX", and "Granite" found only the three lines above. No "Granite" text exists in the scoped files.
- Deployment environment variables `APP_NAME` and `APP_DESCRIPTION` could override the config defaults at runtime. This session does not touch environment files or secrets, so any deployed override is outside scope. Logged as a possible mismatch for Task 11.

### Images under static/images

Files: `apple-touch-icon.png` (207 bytes), `favicon-16x16.png` (124), `favicon-32x32.png` (124), `favicon.svg` (258), `logo.png` (255), `og-image.png` (282), `twitter-card.png` (251), `README.md`. All image files are tiny placeholders. `README.md` says they are placeholders. `index.html` also references `metadata.favicon_ico`, and no `.ico` file exists in the directory. Task 2 replaces the placeholders.

### Real response field names the frontend uses

These differ from the proposed names in design.md ("answer", "rows", "sql", "params", "row_count" at top level). The frontend reads the existing `/api/chat` JSON as follows (confirmed in `static/app.js` and in the response builder at `modules/app_core.py` lines 580 to 607, read-only):

| Concept | Real field |
|---|---|
| Answer text | `data.response` (string) |
| Executed rows | `data.result.rows` (array of objects, capped at 200 server-side) |
| Columns | `data.result.columns` (array of names) |
| Table name (result) | `data.result.table` |
| SQL toggle entries | `data.queries` (array), each entry `{table, sql, parameters, row_count}` |
| SQL text | `queries[i].sql` |
| Parameters | `queries[i].parameters` (array, shown as `Parameters: a, b`) |
| Table name (SQL toggle) | `queries[i].table` |
| Row count | `queries[i].row_count` |
| Other fields | `timestamp`, `session_id`, `message_count`, `tool_calls_count` |

Notes:

- `data.result` is `null` unless the last tool call succeeded with rows. A non-chartable result still carries `result.rows`, so Task 1 can render a table whenever `result.rows` is non-empty.
- The frontend sends `POST /api/chat` with `{ message }`. Errors read `data.message` from the JSON body. HTTP 401 redirects to `/login`.
- Design.md names (`answer`, `params`, `row_count` at top level) are treated as aliases. Implementation uses the real names above. Logged as an ambiguity: reading taken is "use real field names, not design.md proposals".
- The row cap of 200 is a backend behavior. The table row-count line in Task 1 can only state the rows the backend returned. It cannot show a larger true total than `result.rows.length`. The SQL toggle `row_count` may be larger. Logged for Task 1.

### Existing clear and session calls

- `POST /api/session/clear` (JSON content type). Called by `clearSessionOnLoad()` on every `DOMContentLoaded`, which also sets `conversationDisplay.innerHTML = ''`. It treats 401 by redirecting to `/login`, and any network error is ignored. Task 9 removes the on-load call and reuses this same call from the New conversation control.
- `GET /api/user`. Called every 5 minutes by `checkSessionExpiration()`. On 401 it shows "Your session has expired. Redirecting to login..." and redirects after 2 seconds.
- `GET /logout`. The logout button clears the display and navigates to `/logout`.
- `GET /api/session/history` exists in `app.py` (line 292) but the frontend does not call it today. Task 9 needs the conversation to survive a reload. Whether the history payload includes rows and queries is not checked in this task. Reading for Task 9: follow design.md, which allows a `sessionStorage` copy of rendered answers if the history endpoint does not carry rows and queries. Logged as an open item.
- Frontend element IDs in use: `chat-form`, `message-input` (a single-line `<input type="text">`, not a textarea), `conversation`, `loading`, `send-button`, `logout-button`. Design.md assumes `question-input` and a textarea. Task 4 must keep existing IDs working or update app.js and the template together.
- The frontend already has `classifyChart`, `buildChart`, `buildSqlToggle`, and `formatMarkdown`. When a chart exists, the SQL toggle is inlined inside the chart wrapper and not appended separately. Task 1 must restructure this to the required order: answer text, chart, table, View SQL.
- `formatMarkdown` escapes HTML first, then applies `__bold__` and `_italic_` regexes. These are the cause of the underscore problem Task 6 fixes.
- Current loading UI: a `#loading` "Processing..." block and a typing-dots message are both shown during a request. Task 5 reduces this to one indicator.

### Environment notes

- The running application was not reachable at `http://localhost:5000/` (request timed out after 3 seconds). No data coverage figure (record count, counties, date range) is verified in this task. Default reading: omit coverage figures in Tasks 2 and 10 unless a later check reaches the app or database, and log each omission. Acceptance item 2 (59,153 total) is likely NOT VERIFIED.
- The existing pytest suite lives under `tests/` (for example `test_chart_rendering.py`, `test_sql_transparency.py`, `test_billing.py`). It was not run in this task.

### Hard-stop check

| Hard stop | Result |
|---|---|
| Not the awdc-query-studio repo | Does not apply. Repo root and `origin` URL match. |
| A scoped frontend file is missing | Does not apply. All scoped files exist. |
| A scoped target file has uncommitted changes | Does not apply. Tracked tree is clean. Only `.kiro/` is untracked, and it is not a scoped target. |
| A step needs credentials, payment, a new account, or a production deploy | Does not apply. All planned steps are local file edits, local checks, and one local commit. No push and no deploy. |

Result: no hard stop applies. The session may continue to Task 1.

### Hard boundaries confirmed for the session

Scoped files only. No backend, authentication, billing, environment, or secret changes. Charts and tables use executed rows only. The View SQL toggle stays collapsed and shows table name, SQL, parameters, and row count. Escape before formatting. No framework, chart library, or dependency. Prices untouched (pricing page shows $9, project records say $10; flagged for Task 11, not changed). No animation of answers, tables, chart data, SQL, errors, or prices. American English, with no "Chatbot Assistant", no "Oracle APEX", and no live Granite claim. `.env.example`, `modules/app_core.py`, and `tests/test_billing.py` are never edited or staged.

### Anything unverified in Task 0

- The response field names come from reading `static/app.js` and `modules/app_core.py`. They were not checked against a live response because the app was not reachable.
- The content of `/api/session/history` was not inspected.
- The effect of deployment environment overrides for `APP_NAME` and `APP_DESCRIPTION` is unknown.

## Task 1: Result table under every answer that carries rows

### What was built

Files changed: `static/app.js`, `static/style.css`. No other file was edited.

- `static/app.js`, top level (outside the `DOMContentLoaded` handler): `escapeHtml`, `formatNumber`, `isNumericCell`, `cellToText`, `resultColumns`, `rowsToTsv`, `rowsToCsv`, `downloadCsv`, `copyText`, `rowCountLine`, `visibleRowCount`, `tableHeadHtml`, `tableBodyHtml`, `renderTable`, `csvFilename`.
- `renderTable(rows, columns, {tableName, filename})` returns the table block: a toolbar with the row count line and the Show all rows, Copy table, and Download CSV buttons, then a scroll region holding the table, then a status line for copy and download feedback.
- Answer order is now: answer text, chart when one qualifies, table, View SQL, timestamp. The table appears whenever `data.result.rows` is non-empty, chartable or not.
- The View SQL toggle is no longer inlined in the chart wrapper. `buildChart(result, spec)` lost its `queries` parameter. The toggle is built once, last, from `data.queries[]`, still collapsed, still showing table name, SQL, parameters, and row count. `buildSqlToggle` itself is unchanged.
- Numbers: `formatNumber` adds thousands separators to the exact string form of the value and never rounds or reformats digits (59153 shows as 59,153; 24.5 stays 24.5).
- Row cap: the first view shows 25 rows. Above 25 rows the Show all rows button appears. It toggles to "Show first 25 rows". The count line reads "Showing 25 of 30 rows." and adds "Results are capped at 200 rows." when the backend cap is reached.
- Copy table puts a header row plus all rows on the clipboard as tab-separated text. Download CSV saves all rows as RFC 4180 CSV with every field quoted, CRLF line breaks, and a UTF-8 byte order mark so Excel reads accents. File name comes from `data.result.table`, falling back to `query-results.csv`. Both use raw values (no thousands separators), so pasted or imported numbers stay numeric.
- The table scrolls inside its own region (`overflow: auto`, `max-height: 24rem`, keyboard focusable, labeled) with a sticky header row. The page does not scroll sideways because of a wide table.
- Escaping: every column name and every cell value passes through `escapeHtml` (including quotes) before it enters markup.
- A guarded `module.exports` block and an `onDomReady` wrapper let Node load the helpers. Both are inert in a browser. The only change to the existing handler is that `document.addEventListener('DOMContentLoaded', ...)` became `onDomReady(...)`.
- `static/style.css`: appended `.result-table*`, `.table-btn`, cell classes, and focus styles. No animation or transition on any of it. Buttons use `min-height: 44px` already.

### Checks run (no test files committed)

- Inline Node script (temporary, deleted afterward), 1,711 generated checks, all passed:
  - Property 3: `formatNumber` output with separators removed equals the original numeric string (number and numeric-string inputs).
  - Property 4: for N from 0 to 210, visible rows are min(N, 25), expanded rows are N, the count line contains both counts, and the rendered body has that many rows.
  - Property 5: CSV round trip through an RFC 4180 parser for values containing commas, quotes, CR/LF, tabs, and accents. Row count equals the executed row count.
  - Property 6 (table and CSV side): the sum of the numeric column in the table HTML and in the CSV equals the sum of the executed rows.
  - Escaping of column names and cell values (hostile strings produce no raw `<`, `>`, `"`, or `'` in cell markup). TSV keeps one line and three fields per row.
- Real browser check: a temporary harness page loaded the real `static/app.js` and `static/style.css` in headless Microsoft Edge with a stubbed `fetch` returning canned `/api/chat` payloads shaped like the real response (`response`, `result.{table,columns,rows}`, `queries[]`). Results:
  - Chartable 30-row bar result: block order was text, chart, table, View SQL, timestamp. 25 of 30 rows shown. Show all rows gave 30 rows and the toggle collapsed back to 25. Copy produced 31 lines with a tab-separated header. CSV produced 31 CRLF records with quoted fields. Hostile cell text (`T<b>0`) was inserted as text, with zero injected elements. `59153` rendered as `59,153` in a `cell-num` cell.
  - Non-chartable 1-row result: the table still rendered, without a chart, ahead of View SQL. The decimal string `"24.5123"` rendered right-aligned and unchanged.
  - Result with `result: null` and no queries: no table and no toggle.
  - View SQL stayed collapsed (`display: none`) and showed `table — N rows` and `Parameters: ...`.
  - Table scroll region computed `overflow: auto` and the header cell computed `position: sticky`. Document `scrollWidth` equaled `clientWidth` (733 px).
- Existing pytest: `tests/test_chart_rendering.py` and `tests/test_sql_transparency.py` ran with 26 passed and 7 failed. The 7 failures are all in `process_conversation` tests and stop at `TypeError: Client.__init__() got an unexpected keyword argument 'proxies'` inside the installed `openai` client (an openai and httpx version mismatch in the local venv). No Python file was touched, so this is not caused by this task. I did not run the stash-and-compare to prove it. The full suite is for Task 11.

### Ambiguities and the reading taken

- Field names: used the real names from Task 0 (`data.result.rows`, `data.result.columns`, `data.result.table`, `data.queries[]`), not the design.md proposals.
- Which numbers get separators: numbers always. Numeric strings only when they contain a decimal point (for example `"24.5123"`, which is how Flask serializes Decimal). Integer-looking strings such as `"90210"` are left alone, so identifiers and ZIP codes never gain commas. If the backend sends integer sums as strings, those would show without separators. Not confirmed against live data.
- Dates and other strings are shown as returned. Null cells show an em dash in the table and an empty field in copy and CSV.
- Columns: `data.result.columns` when present, else the keys of the first row.
- Row count line: it can only describe rows the backend returned (cap 200). The line says so when the cap is reached. It does not claim a larger true total.
- Show all rows: implemented as a toggle (Show all rows, then Show first 25 rows) so keyboard focus is not lost when the button would otherwise disappear. Property 4 still holds (the control exists only above 25 rows).
- Copy table and CSV use raw unformatted values. The on-screen table uses separators. Values are the same digits.
- Table header text is the raw column name (escaped). The plain-language label map is Task 7.
- CSV formula safety: fields beginning with `=`, `+`, `-`, or `@` are not prefixed, because Property 5 requires the CSV to round trip the executed values unchanged, and negative numbers start with `-`. All fields are quoted, but a spreadsheet can still evaluate a text cell that starts with `=`. Risk is low for municipal shelter data. Flagged for the owner.
- Existing `.message` rule `animation: fadeIn 0.3s` (rise and fade) wraps the whole answer block, so the table fades in with the message. The hard boundary says tables are never animated. Requirement 11.11 and Task 8 treat "message rise" as existing behavior to remove under reduced motion. I did not edit that rule here. Task 8 should restrict the rise to the user message or remove it, so that answers, tables, and charts do not animate.
- `formatMarkdown` was left alone (Task 6). `escapeHtml` is now a top-level function used by the table code and does not change `formatMarkdown`.
- The 44 px button height was applied now to the new buttons. Task 8 still owns the rest of the touch-target work.

### Unverified

- Not run against the live application or a real `/api/chat` response (the app was not reachable in Task 0). The stubbed payloads follow the field names read from the code.
- Real clipboard and real file download were not exercised. The harness stubbed `navigator.clipboard.writeText` and `URL.createObjectURL`. The `execCommand` fallback was not exercised.
- Horizontal scroll with a genuinely wide table and the sticky header while scrolling vertically were checked only through computed style, not by scrolling.
- Narrow viewports (360 by 640, 390 by 844) were not rendered. Task 11 covers them.
- Screen reader behavior of the status line and the labeled scroll region was not tested.
- The 7 `process_conversation` test failures described above were not compared against a clean checkout.

## Task 2: First screen identity

### What was built

Files changed: `config.py` (APP_NAME and APP_DESCRIPTION defaults only), `templates/index.html`, `templates/login.html`, `templates/pricing.html` (heading and head tags only), `static/app.js`, `static/style.css`, `static/images/*`.

- Heading: `AWDC Query Studio` is now literal text in the `<h1>` of index.html, login.html, and pricing.html, and is the `APP_NAME` default in config.py. login.html previously read "Welcome to {{ app_name }}"; it now reads "AWDC Query Studio" with the sign-in line under it.
- `APP_DESCRIPTION` default: "Ask plain-English questions over municipal shelter records and get answers with the exact rows and SQL behind them." No other line in config.py was touched (checked with `git diff --stat`: 2 lines changed).
- Removed strings: "Chatbot Assistant" (config.py:296, index.html:49) and "Oracle APEX" (config.py:297). A Select-String over the templates, app.js, style.css, and config.py for "Chatbot Assistant", "Oracle APEX", "APEX", and "Granite" now finds nothing. The only "chatbot" left is a code comment on app.js line 1, which is not visible text. pricing.html had no banned strings.
- Purpose sentence on the empty first screen (index.html, `#first-screen`): "Ask plain-English questions over municipal shelter records, and see the exact rows and SQL behind every answer." The header subtitle changed from "Ask questions about your data" to "Municipal shelter records".
- app.js: a small `syncFirstScreen` plus a `MutationObserver` on `#conversation` hides the purpose sentence as soon as the conversation has any child, and shows it again if the conversation empties. No animation. The `#conversation` div is now written with no inner whitespace so it is truly empty.
- style.css: `.header-brand`, `.header-logo`, `.first-screen`, `.first-screen-purpose`. No animation or transition.
- Assets under `static/images`, all hand-authored, no dependency, replacing the 124 to 282 byte placeholders:
  - `favicon.svg` and new `logo.svg`: SVG, a gradient rounded square (theme colors #667eea to #764ba2) with a white database cylinder.
  - `favicon-16x16.png`, `favicon-32x32.png`, `logo.png` (256x256, transparent), `apple-touch-icon.png` (180x180, solid, no rounded corners): rendered from those SVGs with headless Microsoft Edge (`--screenshot`), using temporary HTML pages kept outside the repo and deleted afterward.
  - `og-image.png`: 1200x630 PNG, generated the same way from a hand-written HTML page (mark, "AWDC Query Studio", and the purpose sentence). Dimensions were read back from the PNG header: 1200x630. `twitter-card.png`: 1200x600 PNG, same artwork.
  - New `favicon.ico` (1,733 bytes): ICO container holding the 16 and 32 pixel PNGs, written with a one-off Python `struct` script (stdlib, not committed). The config default `FAVICON_ICO` already pointed at `/static/images/favicon.ico`, which did not exist; creating the file fixes the broken reference without a config change.
  - `static/images/README.md` updated: files are no longer described as placeholders, and `favicon.ico` and `logo.svg` are listed.
- Templates now point at the new assets: header logo in index.html and logo above the heading in login.html (`metadata.logo_path`, empty alt because the heading names the product), 16 and 32 favicon links added to pricing.html, and `og:image:alt` and `twitter:image:alt` added.
- Meta tags: index.html and login.html already had og:title, og:description, og:image, and the Twitter equivalents. pricing.html had none, so og:title ("Pricing — AWDC Query Studio"), og:description, og:image (with width and height), og:type, and og:site_name were added.

### Checks run

- `node --check static/app.js`: exit 0.
- Rendered index, login, and pricing with Jinja against the config defaults (read from config.py text, not from the environment) and screenshotted index and login in headless Edge at 900x700. The header shows the logo and "AWDC Query Studio", the empty screen shows the purpose sentence, and the login page shows logo, heading, and the five sign-in buttons. The pricing page was rendered but not screenshotted. The og, logo, and favicon PNGs were viewed after rendering.
- The existing pytest suite has no test that selects "metadata" (0 selected). No test asserts the old default strings (grep found none outside spec and session files). A `-k config` run hit `tests/test_error_handling.py::test_logging_configuration` (`assert 0 == 10`), which is a logging test unrelated to these edits. The full suite is for Task 11.

### Ambiguities and the reading taken

- Hard-coded heading vs `{{ metadata.app_name }}`: the task says the heading reads AWDC Query Studio everywhere, and a deployed `APP_NAME` environment variable could still override the config default. I hard-coded the visible `<h1>` text in all three templates so the heading is correct regardless of the environment. The `<title>`, og:site_name, and similar tags still use `metadata.app_name`, so they follow the config default or any deployed override. Logged as a possible mismatch for Task 11.
- Deployed `APP_DESCRIPTION` override: same risk for the description and og:description tags. Not checkable without touching the environment.
- `APP_TAGLINE` in config.py still defaults to "Ask questions about your data". It is outside the two permitted config lines and no template reads `metadata.app_tagline`, so it is not visible. Left as is.
- Hero line placement: the purpose sentence sits in its own `#first-screen` block above `#conversation`, not inside it, because `clearSessionOnLoad` and later tasks clear the conversation's innerHTML. Task 3 should put the example cards in or beside this block.
- Raster assets: Edge cannot make an ICO, and headless Edge has a minimum window width, so each icon page pins its SVG at the exact pixel size at the top left of the page and the screenshot is cropped to that size. The first attempt produced cropped and blank icons and was discarded.
- Social image text uses 74 pixel bold white on the brand gradient, which is large text. Contrast against the lighter gradient end was not computed with a tool. Marked unverified.
- login.html still carries its own `.error-message.show { animation: fadeIn }` rule and a loading-dots animation on provider buttons. The first fades in an error message, which conflicts with the no-animation-of-errors rule. It is outside this task's copy and identity scope. Flagged for Task 8 (reduced motion and animation cleanup).

### Data coverage line (omission log)

- No coverage line, record count, county list, or date range was added to any template. `http://localhost:5000/` timed out again at the start of this task (3 second timeout). Starting the app locally needs the database credentials in `.env` and an OAuth sign-in, so I did not try. I did not read `.env` and did not query the database directly. The "59,153" figure from the acceptance list remains unverified.

### Unverified

- Not viewed in a real browser tab: favicon rendering in a tab strip, the iOS home-screen icon, and the OG and Twitter previews on any social platform. `favicon.ico` was built by script and opened by nothing. I did not run a validator on it.
- The ICO was not tested in an actual browser, though the 16 and 32 PNG favicon links are also present as fallbacks.
- `og:image` URLs are made absolute by the existing `get_full_image_url` from `APP_URL`. With the default `APP_URL` of `http://localhost:5000`, shared links would not resolve in production unless `APP_URL` is set there. Not changeable in this scope.
- Pricing page not screenshotted. Prices ($0 and $9) were not edited.
- Narrow viewports and keyboard focus on the new header were not checked. Task 8 and Task 11 cover them.

## Task 3: Example question cards

### What was built

Files changed: `templates/index.html`, `static/app.js`, `static/style.css`. No other file was edited.

- `templates/index.html`: a `div.example-row` (`role="group"`, `aria-label="Example questions"`) inside the existing `#first-screen`, under the purpose sentence. It holds exactly four `<button type="button" class="example-card">` elements in this order, each with a title and the question as plain text and in `data-question`:
  1. Monthly intake trend: "What is the monthly trend in animal intakes?"
  2. Intakes by animal type: "How many animals came in for each animal type?"
  3. Average length of stay: "What is the average length of stay in days?"
  4. Peak intake months: "Which months have the most animal intakes?"
  Because the row lives inside `#first-screen`, the existing `syncFirstScreen` hides it as soon as the conversation has any child.
- `static/style.css` (appended): `.example-row` is a flex row with `overflow-x: auto` and `scroll-snap-type: x mandatory`. Each card has `scroll-snap-align: center`, a 16rem basis, and side padding on the row (`max(16px, calc(50% - 8rem))`) so the first and last cards can reach the center. Cards are native buttons, so Tab order follows document order. Focus shows a 3px `:focus-visible` outline. Hover changes only the border color.
- Scroll-driven emphasis sits entirely inside `@supports (animation-timeline: view(inline))`, including the `@keyframes`. Keyframes: 0% and 100% scale 0.96, opacity 0.85, base shadow. 50% scale 1, opacity 1, quiet lift shadow `0 6px 18px rgba(76,63,166,.16)`. Scale never exceeds 1. Where the feature is unsupported, the cards have no animation at all and the row is a plain horizontal scroll-snap area.
- `static/app.js`: a delegated click handler on `.example-row` sets `#message-input` to the card question and calls the existing `sendMessage()`. It returns early when a request is in flight. `sendMessage` already refuses a call while `requestInProgress` is true, and `setFormEnabled` now also disables the cards during a request. The question appears as the user message through the existing `addMessageToDisplay`.
- Hero reveal: `first-screen--reveal` is added by JS only if `#first-screen` is visible and `#conversation` has no children at load. It runs `first-screen-reveal` for 450 ms (opacity 0 to 1, 8 px rise) on the first-screen block only, then the class is removed on `animationend` (checked against `e.target`, so the cards' own animations cannot trigger it). It never touches the form, answers, tables, chart data, SQL, errors, or prices, and it does not disable or delay the input.
- A small `@media (prefers-reduced-motion: reduce)` block turns off the hero reveal and card animation and sets `scroll-behavior: auto` on the row. Task 8 will own the complete reduced-motion block.

### Checks run (temporary harness, deleted afterward)

A temporary page outside the repo (copy of the `index.html` body with Jinja tags stripped, loading the real `static/app.js` and `static/style.css`, stubbed `fetch` with a 300 ms `/api/chat` reply) was loaded in headless Microsoft Edge. Results:

- Four cards, all `BUTTON` with `type=button`, texts as listed above. `CSS.supports('animation-timeline: view(inline)')` was true.
- Computed scale and opacity at load: 1.000/1.000, 0.978/0.918, 0.960/0.850, 0.960/0.850. Keyframes read back from the running animation: `0: scale(0.96)/0.85`, `0.5: scale(1)/1`, `1: scale(0.96)/0.85`. The centered card had the lift shadow, edge cards the base shadow.
- Screenshots at scroll positions 0 and 0.5 (900 by 700): the first card is centered at scroll 0 with the lift shadow. At mid scroll the cards "Intakes by animal type" and "Average length of stay" are near full size and the outer cards are slightly smaller and fainter. The row scrolled horizontally (scrollWidth 1564, clientWidth 760). Document horizontal overflow was 0.
- Hero reveal on the empty screen: class present at load, `animation-name: first-screen-reveal`, duration 0.45 s. `#message-input` took focus immediately during the reveal and was not disabled.
- With a conversation child present at load (`?prefilled=1`): no reveal class, animation name `none`, `#first-screen` hidden.
- Click behavior: `cards[1].click(); cards[1].click(); cards[2].click()` in the same tick produced exactly one `POST /api/chat` with body `{"message":"How many animals came in for each animal type?"}`. One user message with that text appeared. Cards were disabled during the request and enabled again afterward. The first screen hid after the answer. The input was cleared and refocused.
- `node --check static/app.js` passed. A `Select-String` for "Chatbot Assistant", "Oracle APEX", and "Granite" over the templates, app.js, style.css, and config.py found nothing.

### Ambiguities and the reading taken

- "Exactly four questions" and wording: the task names topics, not wording. I wrote each as a short plain-English question and used the same text for the visible line and `data-question`. The backend model decides the SQL, so whether each question produces the intended result (a line chart for the monthly trend, and so on) depends on the live model and data.
- "Returning signed-in user with a conversation": today `clearSessionOnLoad` empties the conversation on every load (Task 9 removes that), so at load the conversation is always empty. The guard is therefore written against the DOM state (reveal only when `#conversation` has no children), so it stays correct once Task 9 restores conversations. If Task 9 renders the restored conversation after `DOMContentLoaded`, the reveal could briefly start and the first screen would then hide. Task 9 should render restored content before this check, or check the stored state first.
- Clicking a card overwrites any text already typed in the input, since the card must fill the input. The overwritten text is not restored.
- Clicks while a request is pending are ignored without a message. Cards are also disabled then.
- Edge cards: "no smaller than 0.96, no fainter than 0.85" applies to the keyframe floor. Because the timeline ranges over the full scroll port, a card sitting at the exact edge reaches 0.96 and 0.85 only as it exits.
- "Plain horizontal scroll area" when unsupported: cards keep the snap behavior and base shadow. They just do not animate.
- Narrow screens: one-card-at-a-time snapping is Task 8 (requirement 11.8). The row already scrolls and snaps to the center on narrow screens.
- A minimal reduced-motion rule was added now so the new animations are never unguarded. Task 8 should merge it into the full block.
- The existing `.message` rule `animation: fadeIn` still wraps answers. That was already flagged in Task 1 and is left for Task 8.

### Unverified

- Scroll-driven animation updating during live scrolling. Headless virtual time produced no animation frames, so computed values did not change between scroll samples. The scroll results above come from real-time screenshots at two scroll positions and the keyframe readback, not from a recorded scroll.
- The hero reveal ending and the class being removed (virtual time did not fire `animationend`). The 450 ms duration was read from computed style. A harmless leftover class would keep the block at full opacity.
- Mobile sizes. Headless Edge enforces a minimum window width, so the 390 by 844 screenshot was cropped from a wider layout and proves nothing about 360 or 390 widths. Task 8 and Task 11 own that check.
- Real keyboard Tab traversal. Order is document order of native buttons and `focus()` plus the outline style were checked, but no Tab key events were sent.
- Cards in browsers without `animation-timeline` support (for example older Firefox and Safari) were not run. The fallback is the same markup without the `@supports` block.
- Real answers from the live application. The `/api/chat` reply was stubbed. No live call was made.
- Contrast of the card title color (#4c3fa6) and text (#374151) on white was not computed with a tool. Both are dark on white.

## Task 4: Floating-label question field

### What was built

Files changed: `templates/index.html`, `static/app.js`, `static/style.css`. No other file was edited.

- `templates/index.html`: the single-line `<input id="message-input">` is now `<textarea id="message-input" rows="1" placeholder=" " required>` inside a new `div.question-field`. A real `<label for="message-input" class="question-label">Ask a question</label>` follows the textarea. The old placeholder text ("Type your message here...") is gone. The placeholder is a single space, used only so CSS can use `:placeholder-shown`. The form id, the field id, and the Send button are unchanged.
- Real id: the field keeps the real id `message-input`, not `question-input` from design.md. The template and app.js were changed together. A grep for `message-input` and `question-input` outside the spec and session files shows only app.js, style.css, and index.html, all consistent.
- Textarea instead of input: Shift+Enter inserting a newline needs a multi-line control, and growing to three lines does too, so the element type changed.
- `static/style.css`:
  - The label sits over the first line when the field is empty and unfocused. It floats up to a small 11px label when the field has focus or text (`#message-input:focus + .question-label`, `:not(:placeholder-shown) + .question-label`). Floated label is accent purple (#4c3fa6) while focused. Rest color #596070.
  - Accent underline: a 2px bar on `.question-field::after` scales from 0 to full width on `:focus-within`, over a gray 2px base line.
  - Keyboard ring: `#message-input:focus-visible` gets a 3px #4c3fa6 outline with 2px offset, the same style as the example cards.
  - Growth: the textarea has `min-height: 52px`, `max-height: calc(3 * 1.5em + 30px)` (three lines plus padding), `resize: none`, and `overflow-y: auto`, so beyond three lines the text scrolls inside the field. The floated label has a solid background strip so scrolled text does not run under it. The max height scales with the font size (14px, or 16px at 768px and narrower).
  - Transitions (only on the field): underline `transform` 0.15 s, label `padding-top`, `font-size`, and `color` 0.15 s. Nothing else was animated. The existing reduced-motion block at the end of the stylesheet now also sets `transition: none` on `.question-field::after` and `.question-label`.
  - The old `#message-input` pill border, focus border color, and 0.3 s border transition were removed. The form uses `align-items: flex-end` so the Send button stays at the bottom edge of a grown field.
- `static/app.js`:
  - New `resizeMessageInput()`: sets height to `auto`, then to `scrollHeight` when there is text, or clears the inline height when empty. It runs on `input`, after the field is cleared in `sendMessage` (so the height resets after sending), and after an example card fills the field.
  - Enter handling moved from `keypress` to `keydown`: Enter without Shift (and not during IME composition) calls `preventDefault()` and `sendMessage()`. Shift+Enter is not intercepted, so the browser inserts a newline. `keypress` is deprecated and does not fire reliably for all keys.
  - `sendMessage`, the Task 3 example card handler, and the refocus in `finally` still read and write `messageInput.value` and work unchanged.

### Checks run (temporary pages in the temp folder, deleted afterward; no files added to the repo)

- `node --check static/app.js` passed.
- Headless Microsoft Edge loaded the real `static/app.js` and `static/style.css` with the real template markup (Jinja tags stripped) and a stubbed `fetch`. Results:
  - Label: `label.htmlFor` is `message-input`, `label.control` is the textarea, and text is "Ask a question". The tag is `TEXTAREA`.
  - Focus: `:focus` and `:focus-visible` both matched, outline computed as `solid 3px`, underline transform `scaleX(1)` (from 0 at rest), label floated to 11px with padding-top 4px and color rgb(76, 63, 166). These end states were read after calling `finish()` on running animations, because headless virtual time does not advance transitions.
  - Blur with text: label stays floated. Blur and cleared: label returned to its rest size, `:placeholder-shown` matched.
  - Growth (16px font in the narrow headless window): 1 line 54px, 2 lines 78px, 3 lines 102px, 4 and 8 lines stay 102px with `scrollHeight > clientHeight` (inner scroll). `max-height` computed to 102px.
  - Enter (synthetic keydown): default prevented, exactly one `POST /api/chat` with the multi-line text, value cleared, inline height cleared (78px before, empty after), rendered height back to 54px.
  - Shift+Enter: default not prevented and no request. Enter during composition (`isComposing`): not prevented and no request.
  - Example card click: one more request with the card question, shown as a user message, field cleared.
  - Reduced-motion rule read back from the stylesheet: it contains `.question-field::after, .question-label { transition: none; }`.
- Screenshot at 900 by 700 with five lines typed and the field focused: label floated above the text, accent underline and ring visible, field capped at three lines with a vertical scrollbar, and the Send button aligned to the bottom edge. The broken logo and avatar images in that screenshot come from the harness, which blanks Jinja image sources.
- A `Select-String` for "Chatbot Assistant", "Oracle APEX", and "Granite" over the templates, app.js, style.css, and config.py found nothing. `git status` shows only scoped files changed plus untracked `.kiro/`, `SESSION-REPORT.md`, `static/images/favicon.ico`, and `static/images/logo.svg`.

### Ambiguities and the reading taken

- Element type: the task says the field is a single-line input and also requires Shift+Enter newlines and three-line growth. Reading taken: switch to a textarea with the same id.
- design.md says `:focus-within` and `:not(:placeholder-shown)` drive the label. Reading taken: float on `:focus` or `:not(:placeholder-shown)` through the sibling selector, and use `:focus-within` for the underline.
- `:focus-visible` on a text control matches for mouse focus too, in every current browser. So the ring shows for mouse and keyboard users alike in a textarea. That still meets "visible focus ring for keyboard users". I did not try to hide it for pointer users.
- The label text "Ask a question" is my wording; the task gave none.
- The old placeholder text was removed rather than kept under the label, since the label replaces it.
- A "short" transition was read as 0.15 s. The Send button's existing hover transform transition was not touched.
- Enter on a field holding only whitespace does nothing (existing trim check), but `preventDefault()` still blocks the newline. Shift+Enter still adds one.
- Enter-to-send now listens on `keydown`, not `keypress`. Same behavior for users.

### Unverified

- No real keystrokes were sent. Enter and Shift+Enter were checked with synthetic `keydown` events. That Shift+Enter actually inserts a newline relies on the browser default, which I did not exercise. Typing, paste, and undo were not tested.
- The transition timing itself (0.15 s) was not observed. Only end states were read.
- Not tested: Safari and Firefox, the 360 by 640 and 390 by 844 viewports (headless Edge has a minimum window width), the on-screen keyboard, and screen reader announcements of the label.
- Contrast was not measured with a tool. Label rest color #596070 on #f6f6fb and the 11px floated label in #4c3fa6 were chosen as dark values. The 11px floated label is small. Task 8 can check its contrast and the 44 px target for the whole field. The field is 52 to 54 px tall.
- Long single words with no spaces and very long pasted text were not tried.
- Reduced-motion rendering was confirmed from the stylesheet text only, not with an emulated media query.
- The 44 px minimum height for the Send button comes from existing rules and was not re-measured here.

## Task 5: Loading, error, empty, and retry states

### What was built

Files changed: `static/app.js`, `static/style.css`, `templates/index.html`, `templates/login.html`. No other file was edited.

- One loading indicator. The preflight found two: the `#loading` block ("Processing...") and a typing-dots assistant message (`addTypingIndicator`). I kept `#loading` and removed the typing message and its two helper functions. The kept element is now `role="status"`, uses the HTML `hidden` attribute instead of inline `display`, and reads "Running your question..." with a second line for the waking note. The typing dots had no CSS rules at all, so they showed as three plain periods.
- Waking line: `showLoading(true)` starts a 4000 ms timer. When it fires, `#loading-note` shows "The database may be waking up. This can take a few more seconds." The note is cleared whenever loading ends.
- Timeout: each request has an `AbortController` and a 45,000 ms timer. When the timer fires, the request is aborted and the failure sentence is "This is taking longer than expected, so the request was stopped." The 45 seconds are a named constant (`REQUEST_TIMEOUT_MS`), as is the 4 seconds (`WAKING_DELAY_MS`).
- Failures are one human sentence in the conversation, with a Retry button. The typed question goes back into the field when the field is empty. Covered cases and sentences:
  - Network failure (fetch rejects): "The connection to the server failed, so that question did not finish."
  - Non-2xx response: "The server could not answer that question right now." This holds for a JSON body and for an HTML body (a gateway page), and the server's own message text is not shown.
  - JSON parse failure on a 2xx response: "The server sent a reply this page could not read."
  - 2xx JSON with no `response` field: "The server sent back an empty answer."
  - A render error while drawing the answer: "The answer arrived but could not be shown."
  - Timeout: the sentence above.
- Retry resubmits the same question once. The button disables on click and the error block is removed. The original question bubble stays and is not duplicated. Only the newest error keeps a Retry button, because a new request removes older ones. A double click on Retry sent one request.
- Empty result: `isEmptyResult(queries, result)`. See "How the empty case was decided".
- 401: the question is saved with `savePendingQuestion` (sessionStorage key `awdc.pendingQuestion`), then the page does the same `window.location.href = '/login'` it already used. On the next page load, `restorePendingQuestion` puts the saved text into the field and removes it from storage, so it appears once. It is not auto-submitted. The 5-minute `/api/user` session check, which already redirected on 401, now also saves whatever is typed in the field before it redirects.
- `displayError` is now `displayError(sentence, retryMessage)`. It builds the block with `textContent`, so markup in a server message is not interpreted. The old "Error: " prefix is gone.
- Helpers added at the top level of `static/app.js` and exported through the existing guarded `module.exports`: `failureSentence`, `chatFailure`, `isEmptyResult`, `savePendingQuestion`, `restorePendingQuestion`.
- `static/style.css`: `.message.error-message { animation: none }` (the shared `.message` fade-in no longer applies to errors), `.retry-btn` (44 px minimum size, 3 px focus ring, no transition), `.empty-notice`, `.loading-note`. The existing `pulse` animation now applies only to `.loading-text`, and a `prefers-reduced-motion: reduce` block sets it to `animation: none`.
- `templates/login.html`: removed the `.error-message.show` fade-in (`animation: fadeIn`) and the `fadeIn` keyframes that only that rule used. The error text now appears at once. This is in scope because the work order allows login.html or style.css, and the animation conflicted with the rule that errors are not animated.

### How the empty case was decided

`data.result` is null whenever the last query did not succeed with rows, and also when no query ran, so it cannot tell "ran, zero rows" from "nothing ran". The decision uses the executed queries:

- Empty when `data.queries` is a non-empty array, every entry has `row_count` equal to 0, and `data.result` has no rows.
- Not empty when `queries` is empty or missing (no data query ran, for example a general reply), when any query reported rows, or when `result.rows` has rows.
- `queries[]` only holds successful `yb_query_table` calls (read in `modules/llm_service.py`, read-only), and `row_count` defaults to 0 there. So a failed query is not counted as an empty result.
- The notice is "The query ran and returned no rows. Try widening the county or date range." It sits under the answer text and above View SQL, which still shows. There is no chart and no table.

### Checks run (temporary files in the OS temp folder, deleted afterward)

- `node --check static/app.js`: exit 0.
- Inline Node script, 1,219 checks, 0 failed: Property 7 (300 random strings including quotes, angle brackets, newlines, and non-Latin text) round trips through save and restore unchanged, the second restore returns an empty string, and the key is gone after the first restore. Blank questions are not saved. Empty-case decision table (one zero query, several zero queries, no queries, undefined queries, mixed counts, rows present, string "0", nonzero count). Each failure sentence is a single sentence and does not leak a server message, and a 402 shows the server sentence. A `sessionStorage` object was shimmed in Node for these checks.
- Headless Microsoft Edge, real `app.js` and `style.css`, over a temporary local HTTP server (so `/login` could resolve), with `fetch` stubbed. The timers ran under `--virtual-time-budget`, so the 4 s and 45 s waits were real timer values in virtual time, not shortened values. Results:
  - Normal response: while pending, the visible indicators were `['loading']` only, with text "Running your question...", zero typing messages, and the field disabled. Afterward no indicator was visible, one user bubble, one assistant block with a table and a collapsed View SQL, field empty and enabled, and the request carried an abort signal.
  - Slow response (the stub never answers until aborted): at 3 s the note was empty and one indicator showed. At 5 s the note read the waking line and one indicator showed. After 45 s the request was aborted, an error block read the timeout sentence with one Retry button, the field held "Slow question", no indicator showed, the note was cleared, and the form was enabled. Retry sent a second `POST /api/chat` with body `{"message":"Slow question"}`, left one user bubble, removed the error block, and cleared the field. Clicking Retry twice in a row still produced one request.
  - Network failure with a hostile question (`<b>Q</b> & "quotes"`): the sentence and one Retry showed, and the field and the user bubble both held the exact text.
  - 500 with a JSON body that held technical text, 502 with an HTML body, 200 with an HTML body, 402 with a server sentence containing an `<img onerror>` tag, and 200 JSON with no `response`: each showed the expected one sentence and one Retry. The 402 text appeared as plain text (zero injected `img` elements). The technical 500 text was not shown. Older Retry buttons were removed when a newer request started (one Retry on the page after five failures).
  - Error blocks computed `animation-name: none`. The waking note computed `animation-name: none`.
  - Empty result (one query, `row_count` 0, `result: null`): the notice text was exact, no table, no chart, the View SQL toggle present and collapsed, order was text, notice, View SQL, timestamp. No notice for an empty `queries` array, for a mix of 0 and 5 row counts, or for a normal result with rows.
  - 401: the stub returned 401. The page saved the question, navigated to `/login` (the stub login page saw the saved value), then returned to the app page. The field held the exact saved text including `<b>&`, the storage key was null afterward, no `/api/chat` call was made, no user bubble was added, and the field had focus.
  - Reduced motion: the stylesheet contains the `prefers-reduced-motion: reduce` rule for `.loading-indicator .loading-text`, read back from `document.styleSheets`.
- Screenshot at 900 by 700 of a failed question followed by a pending one: the error block shows one red sentence, and the loading strip shows "Running your question..." with the waking line under it. The first error's Retry button is gone because a newer request started, as designed.
- `Select-String` over the templates, `app.js`, `style.css`, and `config.py` for "Chatbot Assistant", "Oracle APEX", "Granite", "Processing...", and "typing-indicator": no matches.

### Ambiguities and the reading taken

- Which indicator to keep: the status strip under the form (`#loading`) over the typing message in the conversation. Reason: design.md calls for one indicator tied to the Status_Line, the strip is a natural place for the waking line, and the typing message added a throwaway bubble to the conversation.
- Where the waking line goes: inside the same `#loading` element as a second line, not a separate element, so the page still has exactly one loading indicator.
- "Preserve the typed question": on failure the question returns to the field if the field is empty. If the user already typed something new, the field is not overwritten. The Retry button holds the original text either way.
- Retry and the question bubble: Retry does not add a second user bubble, because the first one is still on screen. If the backend already saved the question in its session history on the failed attempt, the retry may add it to history again. I could not check that without a live backend.
- Timeout and the server: aborting the fetch stops the browser from waiting. It does not cancel work already running on the server, and a slow query may still count against a billing limit. Not changeable in scope.
- Server messages: for non-2xx responses the page shows a fixed sentence instead of `data.message`, which can carry technical text. The exception is HTTP 402 (plan limit). That response already carries a plain sentence ("You have reached your N-question monthly limit. Upgrade to Pro for more."), so it is shown. That is two sentences. Retry is also offered on a 402, where it will fail again until the plan changes.
- Empty definition: every executed query reported zero rows (see above). I did not use the answer text or `data.result` alone. If a conversation ran one query with rows and a later query with zero rows, it is not treated as empty.
- The empty notice sits inside the assistant message, which still has the shared `.message` fade-in (`animation: fadeIn`). The empty result is not an error, so I left that rule for Task 8, which was already flagged in Tasks 1 and 3. If the owner wants the empty notice un-animated now, the whole assistant `.message` fade-in needs to go.
- login.html: the provider buttons still have a "..." dots animation and a hover lift, and the login `.provider-button` has `transition: all 0.3s`. Those are existing indicator and hover motion, not new motion and not error text, so I left them for Task 8's reduced-motion pass.
- Restore after sign-in: restore happens on app page load, and the question is not auto-sent, as design.md says. The page gives no message saying the question was restored. The text sits in the field with its label floated.
- `clearSessionOnLoad` still runs on load (Task 9 removes it). It clears the conversation display and the server session on every load, so after a 401 sign-in the restored question lands in an empty conversation. That matches the task.
- The session expiry check (every 5 minutes) now saves the typed text on 401 and still shows "Your session has expired. Redirecting to login..." as a plain error block with no Retry. I read "A 401 response saves the question" as covering this existing 401 path too. It saves only text still in the field.

### Unverified

- No live backend. All `/api/chat` replies, 401s, 402s, and HTML error pages were stubbed. The real shapes follow the code I read in `app.py`, `modules/app_core.py`, and `modules/llm_service.py`.
- Virtual time: headless Edge advanced timers by virtual time, so the waits were exact but I did not sit through 45 real seconds. No real network stall or sleeping database was tried.
- The real server's behavior after an abort (history, billing, still-running query) is unknown.
- Whether the browser shows its own cached-login behavior or a different redirect target after OAuth sign-in (the stub login page simulated the return to the app page). The real callback redirect was not exercised.
- Screen reader behavior for the status strip (`role="status"`) and the error text (`role="alert"`) was not tested. Task 8 owns the live region work and may want to merge these.
- Narrow viewports (360 by 640, 390 by 844) were not rendered. Contrast of the Retry button (#8a1f1f on white) and the waking line (#4b5563 on #f0f0f0) was chosen dark but not measured with a tool. The error text color (#c33 on #fee) is existing and works out to about 4.6:1 by my hand calculation.
- Real keyboard Tab traversal to the Retry button was not tested. It is a native button with a 3 px focus ring.
- The existing pytest suite was not run in this task (no Python was changed).
- The temporary test folder in the OS temp directory is empty but could not be removed, because a closed terminal still holds it as a working directory. It is outside the repository. It will clear on a restart.

## Task 6: Answer formatting

### What was built

Files changed: `static/app.js`, `static/style.css`. No other file was edited.

- `static/app.js`: the old `formatMarkdown` (inside the `DOMContentLoaded` handler) was removed and replaced by two top-level functions next to `escapeHtml`: `formatInline` and `formatAnswer`. The single call site (assistant messages) now calls `formatAnswer(content)`. `formatAnswer` is added to the guarded `module.exports` block.
- Order of work in `formatAnswer`: `escapeHtml` runs on the whole text first. Every later step only wraps that escaped text in fixed tags (`strong`, `em`, `code`, `br`, `ul`, `ol`, `li`). No tag attribute carries input text. The one attribute is `<ol start="N">`, and N comes from `parseInt` of one to three digits, so it is always a plain integer.
- Underscores: both `_italic_` and `__bold__` rules were removed, so `animal_type`, `_id`, `id_`, `__init__`, and `a__b` come out unchanged.
- Asterisks: `**bold**` and `*italic*` were already supported, so both stay. Backtick code spans stay too. Code spans are now split out first, so `*a*` inside backticks is no longer italicized (it was before).
- Lists: a line starting with `- ` (hyphen and a space) becomes a `ul` item. A line starting with one to three digits, then `.` or `)`, then a space becomes an `ol` item. Consecutive lines of one kind form one list. Changing kind starts a new list. A numbered list starting at a number other than 1 gets a `start` attribute. Plain text lines keep the old behavior of line breaks as `<br>`. Blank lines next to a list are dropped, and `static/style.css` gives `ul` and `ol` a small margin and left padding.
- No animation was added.

### Checks run (inline `node -` over the real `static/app.js`, no test files committed)

- `node --check static/app.js`: exit 0.
- Property 8 (underscores render unchanged): 405 cases. 400 generated identifiers of one to four letter groups joined by single underscores, each placed in plain text, a hyphen list, a numbered list, bold, italic, and a code span, plus five fixed cases (`_id`, `id_`, `__init__`, `a__b`, `_a_ and _b_`). Each output contains the identifier text unchanged, and no `<em>` or `<strong>` appears unless the source contained asterisks. All passed.
- Property 9 (escaping first): 1,500 generated cases built from 29 hostile fragments (`<script>`, `<img onerror>`, quotes, ampersands, existing entities such as `&lt;b&gt;`, `</li>`, `<ul>`, `<!--`, attribute-breakout strings, list markers, asterisks, backticks, newlines, CRLF). For each output, after removing only the allowed fixed tags, no `<`, `>`, `"`, or `'` remained. The counts of `&lt;`, `&gt;`, `&amp;`, `&quot;`, and `&#39;` in the output equal the counts of `<`, `>`, `&`, `"`, and `'` in the input, so nothing was dropped, doubled, or unescaped by the list or emphasis steps. All passed.
- Ten fixed unit cases passed: `ul` and `ol` output, `ol start="3"`, a hostile `- <script>` list item staying escaped, `2024. Intakes rose` not becoming a list, `-5 degrees` not becoming a list, a blank-line gap keeping two `<br>`, bold and italic mixed with an identifier, a code span keeping `*a*`, and `null` input returning an empty string.
- The random generators are unseeded, so a rerun draws new cases.

### Ambiguities and the reading taken

- "Keep asterisk emphasis only if the existing formatter already supports it": it did (`**` and `*`), so both were kept.
- Double underscores: the task names single underscores. The old `__bold__` rule would still change `__init__` and `a__b__c`, which breaks the same goal, so it was removed as well. If the owner wants `__bold__` back, it conflicts with identifiers that contain double underscores.
- Hyphen lists only: `* item` is not treated as a bullet. A leading `*` stays with the existing asterisk emphasis rule, because reading it as a bullet would conflict with `*italic*` at the start of a line. Bullets using `•` are left as plain text.
- Numbered lists are limited to one to three digits so a year at the start of a line (`2024. Intakes rose`) is not turned into a list.
- Nested lists, indented sub-bullets, and lists that interrupt a paragraph with no blank line are all handled the same flat way: indentation is ignored and each marker line is a top-level item.
- Property 9 says no unescaped `<` or `>` from the input. The check also covers quotes and ampersands, since `escapeHtml` already handled them.
- The function was renamed from `formatMarkdown` to `formatAnswer` to match design.md. No test or other file referenced the old name (searched `static/app.js` and `tests/*.py`).
- User messages are still set with `textContent` and are not formatted. Unchanged.

### Unverified

- Not rendered in a browser. List spacing, bullet and number placement inside the 80 percent wide message bubble, and the look of code spans were not viewed. The CSS for `ul`, `ol`, and `li` is untested visually.
- Not run against a live `/api/chat` answer, because the app was not reachable (see Task 0).
- The checks use string output. They do not parse the output with a real HTML parser, so a browser-specific parsing difference is not ruled out, though the output contains only fixed tags with no input-controlled attributes.
- The existing pytest suite was not rerun for this task. No Python file was touched. The full suite is for Task 11.

## Task 7: Chart readability

### What was built

Files changed: `static/app.js`, `static/style.css`. No other file was edited.

- Column label map: `COLUMN_LABELS` and `columnLabel(name)` at the top level of `static/app.js`. Mapped names: `animal_type`, `intake_date`, `intake_date_month`, `intake_month`, `intake_count`, `intake_type`, `intake_condition`, `outcome_type`, `outcome_date`, `length_of_stay`, `avg_length_of_stay`, `count`. The map starts from the five names in design.md and adds the real column names found in the test fixtures. Lookup uses `hasOwnProperty`, so a column named `constructor` or `__proto__` falls back to its raw name. `chartTitle(valueCol, labelCol)` gives titles such as "Count by animal type". The mapped "by" label starts in lowercase. Raw fallback names stay exactly as returned. The same labels name the x axis (line) and the value column (bar).
- How the existing code grouped "Other" (checked first): `prepBarData` sorted bars by value, largest first, kept the top 12, and summed everything else into one extra bar labeled "Other". It never told the user. That rule is kept and moved into `groupSmallCategories(pairs, 12)`, which returns `{rows, otherCount}`. Line charts never group.
- Caption: every chart now has a caption under it. When categories were folded in, it reads, for example, "Showing the 12 largest categories. The remaining 8 categories are folded into one bar labeled Other. The table below lists every row." (singular: "The remaining 1 category is folded..."). Without grouping the word "Other" does not appear. The caption also states how many rows had no number and were not plotted, and says "Results are capped at 200 rows." when the backend cap is reached.
- Exact value labels: each bar has a label with `formatNumber(value)` (for example 25,000), replacing the compact `K` and `M` form. The right padding grows with the longest label so wide numbers are not clipped. The "Other" bar shows the sum of the folded executed values.
- Line charts: a compact "Values:" line under the chart lists every point as "label: value" with `formatNumber`. Points are not focusable. See ambiguities.
- Accessibility of the SVG: `role="img"`, a `<title>` and `<desc>` as the first children, and `aria-labelledby` pointing to both (ids are unique per chart). The desc says what kind of chart it is, how many bars or points it has, and that the table below it (or "below this chart") lists every row. The chart box is a `role="group"` with an `aria-label` and `tabindex="0"`, so a chart that scrolls sideways can be scrolled with the keyboard. It has a 3 px focus ring.
- Axis text is 12 px (`.chart-axis-label`, `.chart-col-label`, `.chart-bar-value`, and the values line and caption). The SVG is now drawn at its natural 560 px width instead of `width="100%"`, so 12 units are 12 CSS pixels. On a narrower box the chart scrolls inside its own region and the page does not scroll sideways. Line charts show up to 6 x labels (was 8) and have more right padding so 12 px labels do not overlap or clip.
- Values come from `data.result.rows` only. A row whose value is not a finite JavaScript number is skipped in the plot and counted in the caption. It still shows in the table. No text is parsed from the answer, and no string such as "1,234" is turned into a number.
- Text safety: the title, labels, values, desc, and caption are set with `textContent` or `setAttribute`, never `innerHTML`.
- No animation was added. `.chart-wrapper` has `animation: none; transition: none`.
- Pure helpers were added to the guarded `module.exports`: `columnLabel`, `chartTitle`, `chartPairs`, `groupSmallCategories`, `chartCaption`, `lineValueItems`, `COLUMN_LABELS`, `CHART_MAX_BARS`.

### Contrast ratios (computed in Node with the WCAG relative luminance formula, against the white `#ffffff` chart background)

| Use | Old color | Old ratio | New color | New ratio |
|---|---|---|---|---|
| Axis labels, category labels | #57606a | 6.39 | #4b5563 | 7.56 |
| Axis column label | #adb5bd | 2.07 (fail) | #4b5563 | 7.56 |
| Chart title, caption | #57606a | 6.39 | #4b5563 | 7.56 |
| Bar value labels, values line | #57606a | 6.39 | #374151 | 10.31 |
| Axis line (non-text) | #adb5bd | 2.07 | #6b7280 | 4.83 |
| Bar and line color (non-text, 3:1 needed) | #3b82d4 | 3.94 | unchanged | 3.94 |
| Focus ring on chart box | n/a | n/a | #4c3fa6 | 8.17 |

Gridlines (#e5e7eb, 1.24) are decorative and unchanged. The axis labels were already above 4.5 except the column label. All label text is now 7.56 or higher. The computed styles in Edge matched these fills (`rgb(75, 85, 99)` for labels, `rgb(55, 65, 81)` for bar values).

### Checks run (no test files committed)

- `node --check static/app.js`: exit 0.
- Inline Node script, 7,767 generated checks, 0 failed:
  - Property 10: for generated, special (`constructor`, `__proto__`, `toString`, empty) and every mapped name, `columnLabel` returns the mapped label when mapped and the raw name otherwise.
  - Property 11 (data side): for 400 random result sets of 0 to 39 rows, the bar count is 13 when rows exceed 12 and otherwise the row count. The bar values sum to the executed rows' sum. `otherCount` is the number of rows over 12. The caption contains "Other" if and only if grouping applied, and states the folded count. Each value label with separators removed equals the original number.
  - Non-number values (`"1,234"`, `null`, `"12"`) are skipped, not parsed. A float sum of three 0.1 values gives 0.3, not 0.30000000000000004.
- Headless Microsoft Edge, real `static/app.js` and `static/style.css` with the real `index.html` markup (Jinja tags stripped) and a stubbed `fetch`, four canned `/api/chat` answers:
  - Four animal types (25,000; 18,000; 500; 15,653): 4 bars, labels `25,000`, `18,000`, `15,653`, `500`, which sum to 59,153 like the 4 table rows. Title "Count by animal type".
  - 20 categories: 13 bars, the last labeled Other with 36,124, and the caption "...The remaining 8 categories are folded into one bar labeled Other...". The table below had all 20 rows.
  - 12 monthly points: 12 dots, no bar labels, a values line with all 12 exact values (for example 10,100 and 12,144), title "Count by intake month", x axis "Intake month".
  - Hostile category `<img src=x onerror=alert(1)>` and `A & "B"`: shown as text, zero `img` elements injected, unmapped columns `weird_col` and `total_x` used as raw names, value label `1,234,567` fit inside the viewBox.
  - Every SVG: `role="img"`, `aria-labelledby` resolving to the `title` and `desc` ids, desc text pointing to the table. Axis text, column label, and bar values computed to `12px`. SVG rendered 560 px wide. All text boxes sat inside the viewBox.
  - Block order in each answer: text, chart, table, View SQL, timestamp. Chart wrapper `animation-name: none`.
  - With the chart box forced to 300 px wide: the box scrolled (scrollWidth 588), the SVG stayed 560 px, and axis text stayed 12 px. The box took keyboard focus with a `solid 3px` outline. Document horizontal overflow was 0.
  - Screenshots (900 px wide) of the 13-bar and 12-point charts looked as intended.
- Copy check: no "Chatbot Assistant", "Oracle APEX", or "Granite" in the templates, `app.js`, `style.css`, or `config.py`.
- The temporary harness folder in the OS temp directory was deleted.

### Ambiguities and the reading taken

- "Focusable points or a compact values line": I chose the values line. The SVG has `role="img"`, which makes its children presentational for assistive technology, so focusable points inside it would conflict with the role. The values line is plain text outside the SVG and shows every point, so no value depends on hover or focus. With many points the line wraps to several lines.
- "Disclose Other": the existing rule puts the bars beyond the largest 12 into one "Other" bar. If there are exactly 13 categories, "Other" holds 1 category and has the same value as that category. I kept the rule and disclosed it as "1 category". I did not change when grouping starts. If a real category is itself named "Other", it is indistinguishable from the folded bar on the chart. The table shows the truth.
- "12 pixels": read as 12 CSS pixels on screen, not 12 SVG units. That meant dropping the fluid `width="100%"`. The trade-off is that the chart no longer shrinks on phones and scrolls sideways inside its own box. Axis tick numbers on line charts are still compact ("12.1K") and rounded to whole numbers. They are scale marks, and the exact values are in the values line.
- "Plain-language chart titles": titles are built from the label map, "Count by animal type", not written sentences. Labels in the map are my wording. `count` stays "Count", as in design.md.
- Non-number rows: the earlier code plotted a null value as 0 and let a non-number break the sum. They are now skipped and the caption says how many. The task did not ask for this, but it follows from "exact executed values".
- Sort order is unchanged: bars are sorted by value, largest first, and the table keeps the returned order, so the two lists can differ in order.
- The caption always ends with "The table below lists every row." That is accurate because Task 1 shows a table whenever rows exist. If the row count is over 25 the table starts with 25 rows and a Show all rows control, so "every row" means "reachable there".
- Reduced motion is not touched here. The chart box has no animation of its own.

### Unverified

- Not run against the live application or a real `/api/chat` answer (stubbed payloads, field names from Task 0).
- Screen reader output was not tested. The `role="img"` plus `aria-labelledby`, the group label, and the values line were checked in the DOM only.
- Narrow viewports (360 by 640, 390 by 844) were not rendered. Headless Edge has a minimum window width. Only a 300 px chart box inside a wide window was tested for sideways scroll.
- Real keyboard scrolling of the chart box with arrow keys and real Tab order were not exercised. `focus()` was called and the outline was read.
- The 12 px text size and fill colors were read from computed style. The contrast ratios were computed from the hex values, not measured from rendered pixels, and the bar color against its neighbors was not checked.
- The existing chart message `.message` still runs the shared `fadeIn` animation (flagged in Tasks 1, 3, and 5). The chart therefore fades in as part of its message, even though the chart's own rules have no animation. Task 8 should remove it for answers.
- `.message-timestamp` (#999 on white, ratio 2.85) is not a chart label and was not changed. Task 8 can fix it.
- Very long category names (truncated at 14 characters, with the full name only in the table), negative values, and results where many rows lack numbers were not visually checked. Firefox and Safari were not run.
- The existing pytest suite was not rerun for this task. No Python file was touched.

## Task 8: Accessibility and mobile

### What was built

Files changed: `static/style.css`, `static/app.js`, `templates/index.html`, `templates/login.html` (one line). `templates/pricing.html` was not edited. No Python, auth, billing, environment, or secret file was touched.

- Live region: `<div id="answer-announcer" class="visually-hidden" aria-live="polite" aria-atomic="true">` in index.html. `answerAnnouncement(text, result, queries)` (top level, exported) builds one line: "Answer ready. <first 240 characters of the answer text> N rows are in the table below." (or "The query returned no rows."). The row count is `result.rows.length`, never parsed from text. `announce()` clears the region and sets the text 60 ms later so an identical answer is still read. The conversation itself is not a live region, so nothing is read twice. Copy SQL also announces "SQL copied to the clipboard."
- Icon-only buttons: the only one is the SQL copy button. It now has `type="button"`, `aria-label="Copy SQL"` (changes to "SQL copied" for 1.5 s), and its SVG is `aria-hidden`. The logout and View SQL icons are `aria-hidden` and sit next to visible text. A DOM audit found one button or link without text, and it carries the label.
- Touch targets (measured in headless Edge at 360 by 640 and 390 by 844, on the first screen and after answers): every visible button, link, textarea, and focusable region was 44 by 44 pixels or larger. Changes: Send, Logout, View SQL, and Upgrade to Pro got `min-height: 44px`; the copy-SQL button is now a 44 by 44 target pinned to the corner of the SQL box (the SQL box has 52 px right padding and a 44 px minimum height); the pricing header links and the "Sign in to upgrade" link became `inline-flex` with 44 px minimums (done from style.css, so pricing.html's CSS is untouched).
- Focus rings: one global `:focus-visible { outline: 3px solid #4c3fa6; outline-offset: 2px }`. On the gradient header and the pricing header the ring is white. Inside the dark SQL box it is white with a negative offset. Tab traversal with real key events showed a solid 3 px ring on Send, Logout (white), all four cards, the textarea, table buttons, the table scroll region, and View SQL. `#4c3fa6` on white is 8.17:1 and on `#f5f5f5` 7.50:1; white on `#5a67d8` is 4.81:1.
- Viewport units: `100vh` is declared first and `100dvh` right after it for the body, the container (`90vh`/`90dvh` and `100vh`/`100dvh`), and the login page. A scan of the computed stylesheet found no bare `100vh` left. The pricing page's own `.pricing-page { min-height: 100vh }` sits in pricing.html's inline CSS, which is out of scope for CSS edits. style.css adds `body .pricing-page { min-height: 100dvh }` inside `@supports`, which wins on specificity and leaves that file untouched.
- Compact header: `index.html` adds `chat-header--compact` when `user` is set. Compact header is one row, 56 px tall at 360 and 390 wide and 60 px at 1100 wide (desktop screenshot checked), with the subtitle hidden, a 32 px logo, an 18 px (16 px at 480 and under) one-line heading with ellipsis, and the avatar hidden at 480 and under so the row fits at 360. Without `user` the full header shows (checked with `?anon=1`).
- Input pinned above the keyboard (480 px and narrower): the container always fills the visible area and the input row is its last flex child. `pinToVisualViewport()` in app.js sets `--app-height` and `--app-top` from `window.visualViewport` (on visualViewport resize and scroll, window resize, orientation change, and breakpoint change) and adds `has-visual-viewport` to `<html>`. CSS then makes the container `position: fixed` with that height and offset, and the body non-scrolling. Without visualViewport the container is plain 100dvh. The first screen scrolls inside itself when the visible area is short. Padding uses `env(safe-area-inset-bottom, 0px)`.
- Example cards: at 480 and under each card is `flex: 0 0 100%` of the row with `scroll-snap-stop: always`, so the row snaps one card at a time with a few pixels of the next card showing. Measured at 360 and 390: exactly one card fully visible, a 0.4-card scroll snapped back to 0, and a 1.5-card scroll landed with one card centered (offset 0).
- Reflection sweep: `::after` on `.example-card` and `#send-button` only. A translucent diagonal band runs once (`animation: reflection-sweep 0.7s ease-out 1`) and is attached only to `:hover:not(:disabled)` inside `@media (hover: hover)`, so it plays once per hover and not on touch. Checked with a real mouse move: the card showed `reflection-sweep x1 0.7s` while hovered and `none` after leaving; the Send button likewise; no other element had a sweep.
- Message rise carry-over (see decisions below). Timestamp and label contrast (see table).
- Containment: result table, chart box, and SQL wrapper are `width/max-width: 100%; min-width: 0`; `.message` has `max-width: 100%`; message text uses `overflow-wrap: anywhere`; `.conversation-display` has `overflow-x: hidden` as a backstop (nothing needed it in the measurements).
- One consolidated `@media (prefers-reduced-motion: reduce)` block at the end of style.css. It sets `animation: none`, `animation-timeline: auto`, `transition: none`, and `scroll-behavior: auto` (all `!important`) on `*`, `*::before`, `*::after`, resets the hover lift on Send and the login provider buttons, and hides the sweep pseudo-elements. The earlier small blocks from Task 3 (hero reveal, cards, row scroll, field transitions) and Task 5 (loading pulse) were removed and folded in. Because the selector is universal and `!important`, it also covers login.html's inline loading dots and hover transition, which load style.css.

### Carry-over flags resolved

| Flag | Resolution |
|---|---|
| `.message { animation: fadeIn }` animated whole answers | Removed. `.message` has no animation. The rise (`message-rise`, 0.25 s, 10 px and fade) now applies only to `.user-message .message-content`, the bubble that holds the user's own typed question. Measured: every element inside the assistant message and the error message computes `animation-name: none`; the user bubble computes `message-rise 0.25s`. Under reduced motion the bubble computes `none`. The old `fadeIn` keyframes are gone. |
| Login provider-button dots and hover | Checked. The dots (`.provider-button.loading::after`) animate a loading indicator only, never an error or a price, and the hover lift and `transition: all 0.3s` touch only the buttons. Left as is, and covered by the reduced-motion block (measured: dots `dots` and 0.3 s transition without the media query, `none` and 0 s with it). The login error text has no animation (removed in Task 5). |
| Pricing prices must not animate | Measured: all four `.plan-price` elements compute `animation-name: none` and `transition-duration: 0s`. Prices read `$0 / month` and `$9 / month`, unchanged. |
| `.message-timestamp` `#999` | Now `#5b6470` at 12 px. Contrast on the real background (`#f5f5f5`) is 5.50:1. The old `#999` was 2.85:1 on white (the figure in the work order) and 2.61:1 on `#f5f5f5`, where it actually sits. |
| 11 px floated label contrast | Measured with the WCAG formula: floated `#4c3fa6` on `#f6f6fb` is 7.59:1 and on the disabled `#ececf1` 6.94:1; resting `#596070` is 5.85:1 and 5.35:1. Colors already passed. The text was small, so the floated label is now 12 px (same 16 px line box, so the field height is unchanged). |
| Hero and cards in the reduced-motion block | Folded in. Under emulated reduce: no element has a running animation, no element has a transition, cards compute `transform: none` and `opacity: 1`, the hero block computes opacity 1 with `animation-name: none` (the reveal class stays on the element because `animationend` never fires; it is inert), `scroll-behavior` is `auto` on html, the card row, and the conversation, and card text and order are unchanged. |

### Contrast measurements (WCAG relative luminance, computed in Node)

| Pair | Ratio |
|---|---|
| White on old gradient start `#667eea` (Send button, user bubble, header text) | 3.66 (fails 4.5) |
| White on new gradient start `#5a67d8` | 4.81 |
| White on gradient end `#764ba2` | 6.37 |
| Header subtitle, white at 90% on `#667eea` (old) | 3.28 |
| Header logout button, white on 20% white over header (old) | 3.35 |
| Logout button text on 22% black tint over `#5a67d8` (new) | about 6 by estimate, not separately computed |
| Error text `#c33` on `#fee` | 4.58 |
| Empty-notice `#374151` on `#f6f6fb` | 9.57 |
| Loading line `#4b5563` on `#f0f0f0` | 6.63 |
| SQL text `#e6edf3` on `#1f2328` | 13.37 |

Decision: the brand gradient used behind white text (header, user bubble, Send button) now starts at `#5a67d8` instead of `#667eea`, held in a `--brand-gradient` variable. The header subtitle lost its 90 percent opacity, the user email is solid white, and the logout button uses a dark tint with a stronger border. The page background gradient, login, and pricing gradients (out of CSS scope) still use `#667eea`.

### Viewport checks at 360 by 640 and 390 by 844

How: a local temporary server (outside the repo, deleted afterward) rendered the real templates with Jinja and answered `/api/chat` with canned payloads in the real response shape. Headless Edge was driven over the DevTools protocol using `Emulation.setDeviceMetricsOverride` with mobile emulation at exactly 360 by 640 and 390 by 844. This bypasses the minimum window width, so the layout viewport and media queries really were 360 and 390 wide. Real clicks were not used for asking (the form was submitted by event); mouse hover and Tab keys were real input events.

- No horizontal page scroll: `documentElement.scrollWidth` equaled the viewport width (360 and 390) on the first screen, after four answers (line chart, bar chart, empty result, a wide 14-plus-column table with a 120-character unbroken string and long SQL), and with the View SQL box open. No visible element extended past the viewport unless an overflow container clipped it. The same held for login and pricing at both sizes and for the desktop 1100 by 800 view.
- Wide content scrolls in its own region: the 30-row, 16-column table was 3,232 px wide inside a 294 px (360) or 324 px (390) scroll region; each chart box was 588 px inside a 320 or 350 px region. SQL text wraps inside its box (`pre-wrap`) instead of scrolling, so it never widens the page. This was my reading of "scrolls inside its own region". The box still has `overflow-x: auto` as a guard.
- Pinned input: at both sizes the input bar's bottom edge equaled the viewport height on the first screen and after answers. To approximate a keyboard, the emulated viewport was shrunk to 352 and 464 pixels tall: after the events settled (a 500 ms wait was too short once, 800 to 1,500 ms worked) `--app-height` followed the new height and the input bar sat at the bottom of the shorter area. The first screen scrolled inside itself (185 px tall, scrollable) instead of being clipped.
- Screenshots of the first screen, an answer, the shortened viewport, login, and pricing at 360 and 390 were viewed. They showed the compact header on one row, one example card with the next card hidden by the row edge, the table region with its own scrollbar, and the input row at the bottom.

### Ambiguities and the reading taken

- Where "message rise" lives: the task says it may apply only to the user's own bubble or to something with no answer data. I picked the user bubble. Alternative (remove it everywhere) was rejected because reduced-motion requirement 11.11 names a message rise to remove.
- Reflection sweep on touch devices: gated by `(hover: hover)` so it does not replay on tap or stick on touch screens. Desktop mouse and trackpad hover plays it once per entry.
- Sweep over text: the band is translucent and crosses question text and the Send label for 0.7 s. That is allowed by the task. Text contrast during the sweep was not measured. The card sweep text is example question text, not answer data.
- Compact header "after sign-in": read as "whenever the template has a `user`". The page requires sign-in, so in practice always. The unsigned header (`?anon=1`) keeps the full layout.
- Avatar hidden at 480 and under: it is decorative (the name is already hidden there) and the row would exceed 360 px otherwise.
- "Pinned": the whole chat container follows the visual viewport and the input row is its bottom flex child, not `position: sticky` on the form. Same result, and `visualViewport` is only needed for the on-screen keyboard.
- `viewport-fit=cover` was not added to the viewport meta tag. The `env(safe-area-inset-bottom)` padding therefore resolves to 0 on most devices until the owner opts in. Adding it would also need top and side insets; I left that alone as a layout risk I could not check on a device.
- Focus ring color: one purple for light surfaces and white for dark ones, instead of a two-tone ring. A few earlier rules keep their own near-identical purple (`#4c51bf` on the table buttons and region).
- `.conversation-display { overflow-x: hidden }` is a backstop. If someone adds an unconstrained wide block later, it would be clipped, not scrolled.
- Pricing page: `pricing.html` edits are limited to headings and copy, so its inline CSS and its `100vh` were not edited. The dynamic unit and the 44 px targets are applied through style.css.
- The login page's `min-height: 100vh` was edited (adding the `100dvh` line). That is a CSS change inside login.html, which the work order lists as a scoped file with no copy-only restriction.
- Real `/api/chat` data was not used. Table and chart field names follow Task 0.

### Unverified

- A real phone or a real on-screen keyboard: iOS Safari and Android Chrome keyboard behavior, `visualViewport` firing while the keyboard animates, address-bar collapse, and `dvh` on those browsers were not tested. The keyboard check is a resized emulated viewport, which exercises the handler and the CSS, not the browser keyboard.
- Safari and Firefox were not run. `animation-timeline: view()` is unsupported there, so cards use the plain scroll-snap path (untested). Android Chrome touch scrolling and snap feel were not tested; snap was checked only by programmatic scrolls.
- Screen reader output: no NVDA, JAWS, VoiceOver, or TalkBack run. The live region's text was read from the DOM after an answer (for example "Answer ready. ... 30 rows are in the table below.") and not heard. Whether polite announcements collide with the existing `role="status"` loading strip, table status, and empty notice was not tested.
- Ring visibility was read from computed outline values and viewed in one screenshot. The `#4c3fa6` ring over the gradient Send button was not separately measured (the ring sits outside the button on white).
- The 44 px target audit covered visible `button`, `a[href]`, `[tabindex="0"]`, `summary`, `input`, `textarea`, `select`. Hidden states (open SQL box on other answers, the Show first 25 rows state, the Retry button) were partly covered: Retry was not rendered in this run (it is already `min-height: 44px` from Task 5).
- Contrast: all ratios are computed from hex values. The logout tint over the gradient and the white sheen during the sweep were estimated, not measured from pixels. Text over gradient positions between the end colors was not sampled.
- The gradient change was not compared against the favicon, logo, and social images, which still use `#667eea`.
- Reduced motion was checked with emulated media (`Emulation.setEmulatedMedia`), not an OS setting. JavaScript still adds the hero class under reduced motion; CSS neutralizes it.
- `animation-timeline` removal under reduced motion was checked through computed values (cards `transform: none`, opacity 1), not by scrolling.
- The existing pytest suite was not rerun in this task (no Python file changed). Task 11 owns that.
- Temporary files: the harness folder in the OS temp directory could not be fully deleted (a lock from a closed process). It is outside the repository and holds no secrets.

## Task 9: Continuity

### What was built

Files changed: `static/app.js`, `static/style.css`, `templates/index.html`. No other file was edited. No Python, route, auth, billing, environment, or secret file was touched. `modules/app_core.py` was read only, to see what the history and clear routes return.

- Removed the on-load clear. `clearSessionOnLoad()` and its call are gone, so loading the page sends no `POST /api/session/clear` and no longer empties the display. A grep for `clearSessionOnLoad` over the scoped files finds nothing.
- Reload keeps the conversation (see "History route: what it returns and what I chose").
- New conversation control: a `<button id="new-conversation" class="new-conversation-btn">` in a `.conversation-tools` row just above the question field, in `templates/index.html`. It is hidden while the conversation is empty and shown as soon as there is any message. It is disabled while a question or a clear is running.
- Copy answer: a native button under each answer (`.copy-answer-btn`, visible text "Copy answer", `aria-label` "Copy answer: <question>", question shortened to 80 characters). It copies the answer text only, as plain text: the same wording the page shows, without the `**`, `*`, and backtick marks, list markers kept (`- ` and `1. `), nothing HTML-escaped. It leaves out the table, chart, SQL, and timestamp. The result goes to the existing live region ("Answer copied to the clipboard." or "Copy is not available in this browser."), and the button text reads "Copied" for 1.5 seconds.
- Rerun: a native button under each question bubble (`.rerun-btn`, "Rerun", `aria-label` "Rerun question: <question>"). It re-asks that question once as a new exchange at the end of the conversation, with its own question bubble and answer. It is disabled while any request or clear runs, and the request path also refuses a second call, so a double click produces one request.
- Both controls are 44 by 44 pixels or larger, and use the global 3 px `:focus-visible` ring.
- Hero reveal and first screen: a short inline script in `<head>` adds `has-saved-conversation` to `<html>` when the tab holds a saved conversation, and CSS hides `.first-screen` for that class. `app.js` now runs its setup immediately when the script tag executes (the live region, the last element before it, already exists) instead of waiting for `DOMContentLoaded`. It restores the conversation first, then runs the first-screen and hero checks, so a returning user gets no reveal. After the restore, the class is removed and the `hidden` attribute decides, so an emptied conversation shows the first screen again.
- Restored content is never animated: restored messages get `message--restored`, which sets `animation: none` on the one animated element (the user bubble's rise). Restored answers are not announced to the live region.
- Logout also removes the saved copy, so the next person signing in on that tab never sees it.
- Pure helpers are at the top level and exported through the guarded `module.exports`: `answerToPlainText`, `loadConversation`, `saveConversationEntry`, `clearStoredConversation`, `clearOutcome`, `historyVerdict`, `actionLabel`.

### History route: what it returns and what I chose

Read in `app.py` (line 292) and `modules/app_core.py` (`impl_get_history`, read only). `GET /api/session/history` returns `{session_id, messages: [{role, content, timestamp, tool_calls}], message_count, created_at, last_activity}`, or 404 `NO_SESSION` when the session is not valid. It holds message text only. It has no rows, no columns, no table name, and no queries (the rows and `queries` exist only in the `/api/chat` response and are not stored in the session).

Choice: it cannot rebuild a table, chart, or View SQL block, so I kept a `sessionStorage` copy of each completed exchange (`awdc.conversation`: `{v, sessionId, entries[{question, answer, queries, result, askedAt, time}]}`) and redraw from it through `addMessageToDisplay`, the same render path as a live answer. I use the history route only to check that the server session still exists (see below). `sessionStorage` also means the copy ends when the tab closes, which matches the per-tab feel of the old clear-on-load behavior and keeps conversations off shared disk storage.

Storage details: only successful answers are stored (errors and in-flight questions are not). The last 50 exchanges are kept. If the browser refuses a write (storage full), the oldest exchanges are dropped until it fits. Unreadable or malformed stored data is ignored and the page starts empty. An exchange that cannot be drawn is skipped as a whole.

Session check on reload: after redrawing, the page calls `GET /api/session/history` once. It treats the server session as ended when the route returns 404, reports a different `session_id`, or reports `message_count` 0. In that case the display and stored copy are cleared and a plain notice appears: "Your earlier session ended, so the saved conversation was cleared. Ask a new question to start again." That implements "preserved while the session exists". If the check cannot be made (401, 5xx, offline, unreadable reply), the saved copy stays. The check never clears anything if the user has already asked, reran, or cleared since the page loaded.

### New conversation: confirmation and failure handling

- Confirmation: native `window.confirm()`, asked once, only when the display holds at least one answer: "Start a new conversation? This clears the answers on this page and the conversation history on the server." Reason: it is keyboard and screen reader friendly with no new markup, and it blocks other input while open. Cancel changes nothing and sends nothing. With no answers on screen (for example only an error), no confirmation is shown.
- Order: the existing `POST /api/session/clear` runs first. Only when the server confirms are the display and the stored copy cleared, together. Outcomes: 200 clears all three. 404 (no server session, so nothing server-side to clear) is treated as cleared. 401 sends the browser to `/login` as the old on-load call did, and clears nothing. Any other status, or a network error, is a failure.
- Failure: nothing is cleared (display, stored copy, and server history stay as they were), and a `role="alert"` notice says: "The conversation could not be cleared on the server, so nothing was changed. Your answers are still here. Try New conversation again." The button is enabled again and takes focus. So there is no half-cleared state.
- Success: the notice is cleared, "Started a new conversation." goes to the live region, the first screen returns, and the question field takes focus. Text typed in the field is left alone.

### 401 question flow from Task 5 still works

Checked end to end: a 401 on send saves the question (`awdc.pendingQuestion`), the browser goes to `/login`, and on return the exact text (including `<b>&`) is back in the field, unsent, and the key is consumed. Because the stub gave the returning user a new session id, the stale saved conversation was cleared with the notice while the restored question stayed in the field. The 5-minute `/api/user` expiry check was not changed.

### Checks run (temporary files, deleted afterward; nothing committed)

- `node --check static/app.js`: exit 0.
- Inline Node checks against the real `static/app.js`, 2,986 checks, 0 failed: plain-text copy (a fixed sample, null and undefined, blank edges, code spans untouched, no HTML entities added over 400 generated texts, underscores kept); saved-copy round trip for 1 to 8 exchanges over 100 runs (entries equal, newest session id kept); the 50-exchange cap; the quota path (oldest dropped, newest kept, impossible quota returns false without throwing); blocked storage never throws; eight malformed stored values give an empty or filtered copy; `clearOutcome` for 200, 404, 401 and ten failing statuses; `historyVerdict` for ended, same, and unknown cases; `actionLabel` bounds.
- Real browser: a temporary Flask stub server (the real `templates/index.html` and `static` files, stateful stub `/api/chat`, `/api/session/history`, `/api/session/clear`, with switchable failure modes), driven by headless Microsoft Edge over the DevTools protocol, using real navigation and reloads with the same tab's `sessionStorage`, real `fetch` calls, native `confirm()` dialogs handled through the protocol, real Tab, Enter, and Space key events, and emulated 360 by 640 and 390 by 844 mobile viewports. 66 of 66 checks passed. (A first run had one failure in my own test, a history call counter that did not account for earlier loads. The test was corrected and the run repeated: 66 of 66.) Results:
  - Fresh load: no `POST /api/session/clear`, hero reveal class present, first screen visible, New conversation hidden, no history call.
  - Two answers (bar chart with four rows, line chart with 12 rows): the stored copy held both with rows, queries, and session id. Live counts: 2 tables, 2 charts, 2 View SQL toggles, 2 Copy answer, 2 Rerun.
  - Copy answer put exactly "Total: 59,153 animals for animal_type / - Dog: 25,000 / - Cat_x: 18,000 / 1. first / 2. second" on the (captured) clipboard call, with the markup marks removed and no table, SQL, or time. The live region said "Answer copied to the clipboard."
  - Reload: a per-frame probe from the start of the document (about 30 animation frames) never saw the first screen visible and never saw the hero reveal class. The restored conversation HTML was identical to the live HTML except the `message--restored` class. No restored element had a running animation. Tables, charts, and collapsed View SQL were present. View SQL opened, and Copy table worked on restored content. The page made one history GET, no clear, and no chat call. Restored answers were not announced.
  - Rerun: a double click plus a click on another Rerun button made exactly one request with the same question. Rerun and New conversation were disabled while pending and enabled afterward. A new live user bubble ran `message-rise`, restored bubbles did not.
  - Session ended (server 404, different session id, empty server history): display and stored copy cleared, notice shown, first screen back, no clear POST. History 500: the saved copy stayed and no notice appeared.
  - New conversation: cancel changed nothing and sent nothing. Server clear 500 and an offline clear each left display, stored copy, and server history intact, said so in an alert, and left the controls usable with focus on the button. Success cleared the display, stored copy, and server history together, hid the button, showed the first screen, announced it, and focused the field. A reload afterward showed the empty first screen with no history call. Clear 404 cleared the display and stored copy. Clear 401 went to `/login` with the stored copy intact. An error-only conversation showed the button, showed no confirmation, and cleared.
  - Hostile content: a question `<img src=x onerror=alert(1)> html question` and an answer containing `<b>` and `<script>` restored as text with no injected elements, and Copy answer kept the raw characters. Tampered and garbage stored values did not break the page.
  - Keyboard: Shift+Tab from the field reached New conversation with a computed 3 px solid outline (and View SQL, the table region, table buttons, and the chart box). Copy answer by Enter copied the text, and Rerun by Space sent one request, both with a 3 px ring.
  - 360 by 640 and 390 by 844 with a restored conversation: no horizontal page scroll (`scrollWidth` equals `clientWidth`), every visible button, link, textarea, and focusable region at least 44 by 44, and the input bar bottom equal to the viewport height. A screenshot at 360 was viewed: New conversation sits above the field and the field and Send button stay at the bottom.
  - Reduced motion (emulated): the restored page had no running animations and no hero.
  - Logout click: the saved copy was removed.
- `Select-String` over templates, `app.js`, `style.css`, and `config.py` for "Chatbot Assistant", "Oracle APEX", "Granite", and "clearSessionOnLoad": no matches. `git status` shows no change to `.env.example`, `modules/app_core.py`, or `tests/test_billing.py`.

### Ambiguities and the reading taken

- "Use the history route if it carries enough, otherwise sessionStorage": it does not carry rows or queries, so sessionStorage. The route is still used for the existence check, which I read as the meaning of "while the session exists".
- Clearing a saved conversation whose server session ended deletes content the user could still read. I took "preserved while the session exists" literally and told the user in plain words. The alternative (keep it visible with a warning that follow-ups start without context) was rejected because the page would then show answers the server no longer knows about.
- `message_count` of 0 is treated as ended, even if the session id still matches (for example, history cleared in another tab).
- A question still pending at reload, and any failed question, is not restored. Only completed answers are saved. After an error, a reload drops that question bubble.
- "Rerun on earlier questions": every question bubble gets a Rerun button, including the newest, disabled while its own request is pending. A rerun adds a new exchange at the end, not a replacement. Retry (Task 5) is unchanged and still re-asks without a new bubble.
- Copy answer reads the original answer text and strips only the marks the page's own formatter would turn into emphasis or code. It does not renumber lists. A literal `*` pair such as `2 * 3 * 4` loses its asterisks, matching what the page displays.
- Native `confirm()` was chosen over an inline confirmation (smaller, accessible by default). Its look is the browser's and cannot be styled. In an embedded browser that suppresses dialogs, `confirm()` may return false and the button would appear to do nothing. Not seen in Edge.
- 404 from `/api/session/clear` is read as success because the server has no session to clear. If the server had a session that merely looked invalid, history could remain server-side. Not checkable without the live backend.
- Placement of the button: above the field in the input area, not in the header, to avoid crowding the compact header at 360 pixels. It costs about 52 pixels of height when shown.
- Restored timestamps show the original time of day (text only, no date), as the live ones do.
- The setup now runs before `DOMContentLoaded`, which relies on the script tag being last in the body, as it is. The guard falls back to `DOMContentLoaded` if the live region is not yet parsed.
- Other tabs: `sessionStorage` is per tab, so a second tab has no saved conversation but shares the server session (and its history). Not changed.

### Unverified

- No live backend. All `/api/chat`, history, and clear replies came from the stub, which follows the shapes read in `modules/app_core.py`. Whether the deployed session store keeps `session_id` and history across reloads (the config names a filesystem session type, but I did not confirm it is active) was not checked. If it does not persist, reloads would show the "session ended" notice instead of the saved conversation.
- The real clipboard: the harness captured the `navigator.clipboard.writeText` argument and resolved it. The legacy `execCommand` fallback and a real paste were not exercised.
- The native `confirm()` was exercised only through the DevTools dialog handler, not by a person.
- First paint timing: "never visible in any of about 30 sampled frames" is not proof about the very first compositor frame. The head script's class is the actual guard. A slow script download was not simulated, but the head class makes that case safe by design.
- Real phones, on-screen keyboards, Safari and Firefox, and screen reader output (live region lines, `role="alert"` on a failed clear, button labels) were not tested. Contrast of the new buttons and notice was chosen from existing dark values (#4c3fa6 on white 8.17:1, #374151 on #f6f6fb, #8a1f1f on #fee) and not separately measured with a tool.
- Quota behavior with a real full browser store was tested with a shim in Node, not in Edge.
- A restored answer's `timestamp` is the locale time string saved at the time, so a different locale or clock setting is not re-rendered.
- The existing pytest suite was not rerun in this task (no Python changed). Task 11 owns that.
- Temporary files: the harness folder and its Edge profile folders in the OS temp directory were deleted, and the stub server and browser were stopped.

## Task 10: Quick actions

### What was built

Files changed: `templates/index.html`, `static/app.js`, `static/style.css`. No other file was edited. `templates/pricing.html`, `templates/login.html`, `config.py`, and every backend, auth, billing, environment, and secret file were not touched in this task. `app.py` was read only, to get the real pricing route name.

- Route name (read only): `app.py` has `@app.route('/pricing', methods=['GET'])` on `def pricing()`, so the endpoint is `pricing` and the path is `/pricing`. The template uses `{{ url_for('pricing') }}`.
- Menu: a native `<details class="quick-menu">` in the header, inside `.user-info`, before the profile and Logout. Its `<summary>` is a 44 by 44 button with a three-line icon and the text "Quick actions". At 480 pixels and narrower the text is visually hidden (it stays the accessible name) and only the icon shows. The panel is a `<nav aria-label="Quick actions">` with three real links: Example questions (`#examples`), Data coverage (`#coverage`), Pricing (`/pricing`). Each link is 44 pixels tall, with a 3 px purple focus ring inside the white panel (the header's white ring rule is overridden there) and a 3 px white ring on the summary.
- Where each action also exists in normal page content (not only in the menu):
  - Example questions: the existing four cards (`id="examples"` on the card row) in the first screen block.
  - Data coverage: a new `<section id="coverage">` with an `h2` in the same first screen block.
  - Pricing: a plain "Pricing" link under the coverage text, also to `/pricing`. The pricing page already has a "Back to chat" link for signed-in users, so `pricing.html` needed no edit.
- Example questions when a conversation exists: the first screen block is hidden by then. Choosing Example questions or Data coverage shows that block again as a closable panel (`first-screen--panel`: purpose sentence hidden, up to 55 percent of the height, 45 percent at 480 and narrower, scrolls inside itself). Focus moves to the first example card, or to the Data coverage heading (`tabindex="-1"`). The panel has a 44 px Close button and closes on Escape (focus returns to the summary). Choosing a card sends the question once and the panel closes with the conversation change. `syncFirstScreen` also removes the panel state whenever the conversation changes. With an empty conversation the block is already visible, so the same items only move focus.
- Without JavaScript the two in-page links are plain anchors to `#examples` and `#coverage`, and Pricing is an ordinary link. (The whole app needs JavaScript to ask a question, so this is a fallback only.)
- Keyboard behavior (all in `static/app.js`, inside the existing setup function):
  - Enter and Space on the summary open and close it (native `details` behavior).
  - Escape closes it and focuses the summary.
  - It closes when focus moves to an element outside it (Tab past Pricing, Shift+Tab out of the summary), on a click outside it, and when an item is chosen. A focus change to the browser itself closes it too (`document.hasFocus()` check).
  - Tab order inside is summary, then the three links in order.
- Layout: the header is `position: relative; z-index: 30` and the panel is positioned under it, right-aligned, `min(18rem, 100% - 24px)` wide (100% - 16px at 480 and narrower), so it cannot pass the screen edge. The panel's `display: flex` is applied only under `.quick-menu[open]`, so the closed state stays with the browser. At 480 and narrower the compact header uses smaller gaps, a 28 px logo, and slightly tighter Logout padding so the product name keeps its room next to the new button.
- Motion: none added. No animation or transition on any new rule, and `scrollIntoView` is called without a smooth option. The existing consolidated `prefers-reduced-motion` block needs no change. Answers, tables, chart data, SQL, errors, and prices were not touched.

### Coverage copy and the omission log

- Text: "Answers come from municipal shelter records. Each answer lists the exact rows it was built from, and View SQL shows the query that ran." The text names no county, no record count, and no date range.
- Omission: nothing was verified in this session. The application was not reachable in earlier tasks (`http://localhost:5000/` timed out in Tasks 0 and 2). Reaching real data needs the database credentials in `.env` and an OAuth sign-in, and I did not read `.env`, sign in, or query the database. So every figure is omitted. The 59,153 and 24.5 figures from the work order are acceptance targets, not coverage figures, and are not published anywhere. A `Select-String` for `59,153`, `59153`, and `24.5` over the templates, `app.js`, `style.css`, and `config.py` finds only a code comment in `app.js` line 106 (a `"24.5123"` decimal example from Task 1), which is not visible text.

### Checks run (temporary files in the OS temp folder, deleted afterward; nothing committed)

- `node --check static/app.js`: exit 0.
- A temporary Flask stub server rendered the real `templates/index.html` with the real `static` files and answered `/api/chat`, history, clear, and `/pricing` with canned data. Headless Microsoft Edge was driven over the DevTools protocol with real key events (Enter, Space, Escape, Tab, Shift+Tab) and real mouse clicks, at emulated mobile 360 by 640 and 390 by 844. Final run: 65 of 65 checks passed. A first run had one failure in my own test: it expected a closed panel to have no layout boxes, but the closed `details` content is skipped by `content-visibility` and still reports boxes. I changed the CSS so `display: flex` applies only when open, and the test to use `checkVisibility()` and a hit test. A second change came from measuring: at 360 the product name was cut with an ellipsis ("AWDC Query Sto...") once the menu button was added. The tighter compact spacing fixed it (measured: the heading is no longer clipped at 360 or 390).
- Results at both 360 and 390 (the same checks ran at each size):
  - No horizontal page scroll with the menu closed and open, and with the panel mode open (`scrollWidth` equals `clientWidth`).
  - Header stays one row, 56 px tall. Summary is 44 by 44. Logout ends at 348 of 360 and 378 of 390. The open panel sits inside the viewport (360: left 64, right 352).
  - Three items, each at least 44 by 44.
  - Enter opens. Escape closes and focus is back on the summary. Space opens and Space again closes.
  - Focus rings: summary `3px solid rgb(255, 255, 255)` with `:focus-visible`; first item `3px solid rgb(76, 63, 166)`.
  - Tab goes summary, Example questions, Data coverage, Pricing, with the menu still open; one more Tab closes it and focus lands on Logout. Shift+Tab out of the summary closes it. A click outside closes it.
  - Example questions on the empty screen: menu closes, focus on the first card, no panel mode, no hash change.
  - After a card was chosen with Enter (one question, conversation present, first screen hidden): Example questions shows the panel with the Close button and focus on the first card; Escape closes it and focuses the summary; Data coverage shows the panel with the heading focused and inside the panel; the Close button (76 by 44) hides it and focuses the summary; a card chosen from the panel sent exactly one question and the panel closed.
  - The Pricing item navigated to `/pricing`.
  - Panel mode at 360 left 163 px for the conversation (288 px panel on a 640 px screen) and 301 px at 390 by 844.
- Emulated reduced motion and normal motion: `.quick-menu-summary`, `.quick-menu-panel`, `.quick-menu-item`, `.coverage-note`, and `.examples-close` all computed `animation-name: none` and `transition-duration: 0s`.
- Desktop 1100 by 800: label "Quick actions" visible, panel inside the chat container, header 56 px. Screenshots at 360 and 1100 were viewed (the broken logo image comes from the stub, which sends no metadata).
- Copy check: no "Chatbot Assistant", "Oracle APEX", or "Granite" in the templates, `app.js`, `style.css`, or `config.py`. `git status` shows no change to `.env.example`, `modules/app_core.py`, or `tests/test_billing.py`. The `pricing.html` diff predates this task (Task 2: heading and head tags) and no price was changed.

### Ambiguities and the reading taken

- "Details-based menu or plain header menu": a `<details>` menu, matching design.md.
- "Every action also exists in normal page navigation": read as each destination also being reachable without the menu. Examples and coverage are in the first screen block, which is only visible on the empty screen, so with a conversation the menu is the way back to them. Pricing has no always-visible link on the chat page apart from the menu and the coverage block. I did not add a permanent footer or header link, to keep the compact header clear.
- "Show or focus the four example cards": I show the first screen block again as a panel and focus the first card. This adds a new state to the first screen (closable panel) beyond Requirement 5.1, which says the row shows while the conversation is empty. The empty-screen behavior is unchanged.
- Coverage section lives in the first screen block, so it adds about 140 px of content below the example cards on the empty screen. That block scrolls inside itself. The cards stay at the top.
- Coverage wording: says what the app does and leaves figures out. It does not say how many counties, rows, or dates, and it does not say the data is complete or current.
- Closing on focus loss: Tab out and Shift+Tab out close it. When focus leaves to nothing (a click on a non-focusable area) the click handler closes it. In Safari, clicking a `summary` does not focus it, so the focus-out path for that browser was not tested.
- The menu has no arrow-key navigation. The task asked for Enter, Space, Escape, Tab, and visible focus only, and a disclosure with links does not need it.
- The summary label is icon only at 480 px and narrower. The accessible name stays "Quick actions".
- The pricing page was left alone. A back link already exists there for signed-in users, so no copy change was made.

### Unverified

- No coverage figure (counties, record count, date range) was verified. All were omitted by design.
- No live application, real sign-in, or real `/api/chat` answers. The stub follows the response shapes from Task 0.
- No real phone, on-screen keyboard, Safari, Firefox, or screen reader (the menu name, the `nav` label, and the focus move to the panel were checked in the DOM, not heard).
- Tab order was checked with Chrome's key events in headless Edge only. The `details` summary toggle with Enter and Space is native browser behavior and was observed in Edge, not in other browsers.
- Contrast of the new text was chosen from existing dark values (`#1f2937` and `#374151` on white and `#f5f5f5`, `#4c3fa6` links) and not separately measured. White on the summary uses the same tint as Logout.
- The existing pytest suite was not rerun in this task (no Python changed). Task 11 owns that.
- The heading ellipsis check covered 360 and 390 with a 12-character stub name ("Pat Example") hidden at those widths; a longer real name does not change the compact row at 480 and narrower, where the name is hidden.
- Temporary files: the stub server, browser, and the temp folder were all removed.

## Task 11: Verification

### Summary

| Item | Result |
|---|---|
| Existing pytest suite | 292 passed, 18 failed. The same 18 tests fail on a clean checkout of HEAD (66e838a). No regression from this session. |
| Acceptance items | 7 PASS with the qualifier "stubbed data" (items 1, 3, 4, 5, 6, 7, 8), 1 PASS from static text checks (item 10), 1 FAIL that is pre-existing and not caused by this session (item 9), 1 NOT VERIFIED because the live app was unreachable (item 2). |
| Live app at http://localhost:5000 | Not reachable (request timed out after 4 seconds). Not started, because that needs the credentials in `.env` and an OAuth sign-in. |
| Defect fixed in scope | One visible British spelling in `templates/login.html` ("cancelled" to "canceled"). It predates this session. |
| Scope check | `git diff --name-only` lists only scoped files. The three Stripe files are untouched and unstaged. No stray temp files in the repo. |

Every browser result below comes from the real `static/app.js` and `static/style.css` and the real templates, loaded in headless Microsoft Edge (version 159) against a temporary local stub server. The stub server and driver script lived in the OS temp folder, outside the repo, and were deleted afterward. Where a row says "stubbed data", the numbers, rows, SQL, and errors were canned by me and the real backend was never involved. A stubbed PASS shows that the frontend renders and behaves correctly for a response of that shape. It does not show that the live data or the live backend produce that response.

### 1. Existing test suite

Command: `venv\Scripts\python.exe -m pytest tests -p no:cacheprovider -q` run from the repo root with the repo venv (`PYTHONDONTWRITEBYTECODE=1`, so no `.pyc` or cache files were written by these runs).

| Run | Passed | Failed | Errors |
|---|---|---|---|
| Working tree (this session's changes), real `.env` loaded by the app | 292 | 18 | 0 |
| Working tree, final rerun after the login.html copy fix | 292 | 18 | 0 |
| Clean HEAD (66e838a) in a temporary `git worktree`, same placeholder environment | 292 | 18 | 0 |

The 18 failing tests are identical by name in the working tree and in the clean checkout:

- 7 `process_conversation` tests, all stopping at `TypeError: Client.__init__() got an unexpected keyword argument 'proxies'` inside the installed `openai` client:
  - `tests/test_chart_rendering.py::TestProcessConversationLastResult::test_last_result_is_none_when_no_data_query`
  - `tests/test_chart_rendering.py::TestProcessConversationLastResult::test_last_result_captured_from_yb_query_table`
  - `tests/test_chart_rendering.py::TestProcessConversationLastResult::test_last_result_is_most_recent_query`
  - `tests/test_sql_transparency.py::TestProcessConversationQueryHarvesting::test_queries_collected_from_yb_query_table`
  - `tests/test_sql_transparency.py::TestProcessConversationQueryHarvesting::test_duplicate_queries_deduplicated`
  - `tests/test_sql_transparency.py::TestProcessConversationQueryHarvesting::test_non_query_tools_not_in_queries`
  - `tests/test_sql_transparency.py::TestProcessConversationQueryHarvesting::test_queries_empty_when_no_tools_called`
- 1 logging test: `tests/test_error_handling.py::test_logging_configuration` (`assert 0 == 10`).
- 7 integration tests that get HTTP 401 where the test expects 200 (or a missing `message_count` key from the 401 body):
  - `tests/test_integration.py::TestEndToEndFlow::test_chat_message_flow_without_tools`
  - `tests/test_integration.py::TestEndToEndFlow::test_chat_message_flow_with_tool_execution`
  - `tests/test_integration.py::TestErrorHandling::test_llm_api_error_handling`
  - `tests/test_integration.py::TestErrorHandling::test_tool_execution_error_handling`
  - `tests/test_integration.py::TestSessionIntegration::test_session_persistence`
  - `tests/test_integration.py::TestSessionIntegration::test_session_history_retrieval`
  - `tests/test_integration.py::TestSessionIntegration::test_session_clear`
- 3 Flask route tests: `tests/test_unit.py::TestFlaskRoutes::test_index_route` (302 where 200 expected), `test_chat_route_missing_message` and `test_chat_route_empty_message` (401 where 400 expected).

Cause of the 7 `proxies` failures (read from the environment, no change made): the venv has `httpx 0.28.1` and `openai 1.3.0`, while `requirements.txt` pins `httpx==0.27.2`. `httpx` 0.28 removed the `proxies` argument that `openai` 1.3.0 still passes. This is local venv drift. It is also why the "7 failures" that Task 1 saw are a subset of these 18. The other 11 failures are authentication and logging expectations that the OAuth-protected routes no longer meet. I did not investigate them further and did not touch any backend or test file.

Baseline method and its limit: `git worktree add --detach %TEMP%\awdc-base-wt HEAD`, run with the same repo venv, then `git worktree remove` and `git worktree prune`. Nothing was stashed, reset, or discarded. The worktree has no `.env` (it is untracked), so a first baseline run with no environment produced 58 errors and was discarded as invalid. I then tried to load the values from `.env` into the baseline process, and the tool refused that action. I did not work around the refusal. The valid baseline therefore used placeholder values, set in both the baseline run and one working-tree run: `SECRET_KEY` and `LLM_API_KEY` dummies and a dummy Google OAuth client with `OAUTH2_ENABLED=true`. The placeholders were set only in the shell process, not written to any file, and were removed afterward. They are not real credentials. The working-tree run with the real `.env` (no overrides) also gave 292 passed and 18 failed with the same names. The comparison is not byte-for-byte the same environment (the working tree also had `.env`), but both give the same pass, fail, and test names. After the run, `git worktree list` shows only the main checkout and the temp folder is gone.

Result: the 18 failures are pre-existing and not caused by this session's changes. This session changed no Python file apart from the two default strings in `config.py`, and the suite does not depend on them.

### 2. Acceptance table

PASS (stubbed data) means the check ran against the real frontend with the stubbed responses described in the "What was stubbed" list below.

| # | Item | Result | Reason |
|---|---|---|---|
| 1 | A non-chartable result still shows its rows | PASS (stubbed data) | Stub returned a 3-row, 3-column text result (`shelter_name`, `city`, `status`). No chart rendered. The table showed 3 of 3 rows, with "North Shelter" in the first cell, in the order text, table, View SQL, time. Not checked against a real non-chartable answer. |
| 2 | Animal type counts sum to 59,153 across chart, table, and CSV | NOT VERIFIED | The running application was not reachable, and I did not start it. The live total was never seen. For the frontend path only: with stubbed rows (Dog 27,104, Cat 21,388, Other 9,205, Bird 1,456, chosen by me to total 59,153) the chart bar labels, the table cells, and the downloaded CSV (a real Blob read back) each summed to 59,153 with 4 data rows. That proves chart, table, and CSV read the same rows. It says nothing about the real figure. |
| 3 | Monthly intakes show a line chart and a twelve row table with exact values | PASS (stubbed data) | Stub returned 12 monthly rows (`2024-01` to `2024-12`, values 4,821 to 7,455). The page drew one line chart with 12 points (`role="img"`, title "Intakes by intake month"), a table with exactly 12 body rows whose digits equal the stub values with separators (4,821; 4,310; and so on), a "Values:" line listing all 12 exact values, and the count line "Showing 12 of 12 rows." Order: text, chart, table, View SQL, time. The real monthly numbers were not seen. |
| 4 | Average length of stay near 24.5 days, rows visible with no chart | PASS (stubbed data) | Stub returned one column (`avg_length_of_stay`) with the number 24.5. The table showed one row reading 24.5, no chart rendered (the chart rule needs two columns), and the answer text said "about 24.5 days". The live value (and whether the backend sends a number or a decimal string such as "24.5123") was not seen. A decimal string was checked in Task 1 and displays unchanged. |
| 5 | Empty, forced failure, slow, and expired session each end with the question intact and one clear next action | PASS (stubbed data) | All five cases ran, see "Item 5 detail" below. For the expired-session case the return from sign-in was simulated by navigating back to `/`. The real OAuth round trip was not exercised. |
| 6 | Keyboard-only run from load to SQL copy with visible focus at each step | PASS (stubbed data) | Run with key events only (Tab, Shift+Tab, Enter, no pointer events). Every counted stop showed a 3 px solid outline. See "Item 6 detail". The clipboard write was captured, not made into the real system clipboard. |
| 7 | Reduced motion removes every animation | PASS (stubbed data) | With `prefers-reduced-motion: reduce` emulated, 0 elements (including `::before` and `::after`, 291 elements audited on the first screen) had a non-`none` animation name or a non-zero transition, and `document.getAnimations()` was empty on the first screen, after answers, on login, and on pricing. See "Item 7 detail". Emulated media, not an operating system setting. |
| 8 | Mobile sizes 360 by 640 and 390 by 844 show no horizontal page scroll | PASS (stubbed data) | Emulated mobile viewports (DevTools device metrics, so media queries really saw 360 and 390). `scrollWidth` equaled the viewport width on the first screen, after five answers and one error, with the quick menu open, and on login and pricing, at both sizes. A scroll attempt moved nothing and no visible element sat outside the viewport. Not a physical phone. |
| 9 | Existing backend tests pass, and the SQL toggle still shows table, SQL, parameters, and row count | FAIL (pre-existing, not caused by this session) | Backend tests: 292 pass and 18 fail, and the same 18 fail on clean HEAD (see section 1), so the item as written is not met, but this session did not cause it and did not change the result. SQL toggle: PASS (stubbed data). Collapsed by default (`display: none`, `aria-expanded="false"`), and when opened it showed "animal_intakes — 12 rows", the SQL text, and "Parameters: 2024-01-01". |
| 10 | Copy check | PASS | After the one fix below. `Select-String` over `templates/index.html`, `templates/login.html`, `templates/pricing.html`, `static/app.js`, `static/style.css`, and `config.py`: 0 matches for "Chatbot Assistant", "Oracle APEX", and "Granite" (also 0 for "APEX", "watsonx", and "Watson"). A British-spelling scan (colour, behaviour, centre, organise and the -ise family, favourite, grey, analyse, catalogue, licence, cancelled, labelled, modelled, travelled and similar, plus a generic scan of every -ise, -our, -tre, -ogue, -lled word in the six files and `static/images/README.md`) found one visible string: "cancelled". The other hits were `aria-labelledby` (an ARIA attribute name, not visible text) and the CSS and JS words "falling", "rolling", and similar, which are not British forms. |

What was stubbed (for every "stubbed data" result): the Flask stub in the temp folder rendered the real `templates/*.html` with a made-up user ("Pat Example") and the config default metadata, served the real `static` folder, and answered these routes with canned JSON in the real response shape (`response`, `result.{table,columns,rows}`, `queries[]`, `session_id`, `message_count`): `/api/chat`, `/api/session/history`, `/api/session/clear`, `/api/user`, plus simple `/login`, `/logout`, `/auth/<provider>`, and `/pricing`. Canned data: the four example questions (12 monthly rows, 4 animal types totaling 59,153, one 24.5-day average, 3 peak months), a 3-row non-chartable shelter list, an empty result (`row_count` 0, `result: null`), a 500 error, a 401, a 6.5 second delay, and a 52 second hang. Nothing came from the database, the model, billing, or OAuth.

### Item 5 detail

| Case | What I did | What the page did |
|---|---|---|
| Empty result | Typed "EMPTY county query" and pressed Enter. | Notice: "The query ran and returned no rows. Try widening the county or date range." No chart, no table, View SQL present. The question stays in the conversation as the user bubble and a Rerun button. The field is empty, since the question was answered. Next action: widen the county or date range (stated), with Rerun available. |
| Forced failure | Stub returned HTTP 500 with technical text. | One sentence: "The server could not answer that question right now." The technical text did not appear. The typed question went back into the field. One Retry button. Clicking Retry made exactly one more request. |
| Slow response | Stub waited 6.5 seconds. | At 5 seconds the line "The database may be waking up. This can take a few more seconds." showed with exactly one loading indicator, and the form was disabled. The answer then arrived, the note cleared, the form re-enabled, and no error showed. |
| Timeout | Stub hung for 52 seconds. A real 45 second wait. | The request stopped at 45 seconds (measured 45). Sentence: "This is taking longer than expected, so the request was stopped." The question was in the field, one Retry button, form enabled, loading indicator hidden. |
| Expired session | Stub returned 401 for the question "EXPIRE session question". | The question was saved to `sessionStorage` and the browser went to `/login`, which showed "AWDC Query Studio" and 5 sign-in buttons (the next action). On return to `/`, the field held the exact question, unsent (1 chat request in total, no user bubble), and the storage key was removed. The return was simulated by navigating to `/`. |

### Item 6 detail

Path, using key events only, in a fresh page with an empty conversation (desktop 1100 by 800):

1. At load the page focused the question field itself. This initial stop is recorded but not counted: the field showed the accent underline fully drawn and no outline ring, because `:focus-visible` does not match for focus set by script before any key is pressed.
2. Tab went to Send (3 px ring), then once to the browser's own UI (focus left the page; this is a headless-browser harness stop, not an app stop), then Quick actions (white 3 px ring), Logout (white 3 px ring), and the first example card, "Monthly intake trend" (3 px ring).
3. Enter on the card sent the question. The answer rendered and focus returned to the question field (3 px ring).
4. Shift+Tab went to New conversation (3 px ring), then View SQL (3 px ring). Enter opened it (`aria-expanded="true"`).
5. Tab went to the Copy SQL button (3 px white ring on the dark SQL box). Enter wrote the SQL to the clipboard: exactly one write, equal to the SQL text shown.

Every counted stop had a solid outline 3 px wide. Rings are purple (`rgb(76, 63, 166)`) on light surfaces and white on the gradient header and the dark SQL box.

Qualifiers: key events were sent through the DevTools protocol, not typed on a physical keyboard. `Clipboard.prototype.writeText` was wrapped to record the text, so the real system clipboard and a paste were not tested. Tab order after the answer relied on Shift+Tab from the field, because the answer sits above the input in the page. A screen reader was not used.

### Item 7 detail

Normal motion (reference, to show the audit can see animations): the audit counted offending elements plus running animations of 15 on the first screen, 17 after answers, 5 on login, and 0 on pricing. Hovering an example card and the Send button each ran `reflection-sweep`, and example cards, provider buttons, and the Logout link showed transitions and the card scroll animation.

Reduced motion emulated: 0 offending elements and 0 running animations on all five states (first screen right after load, 600 ms later, after two answers plus an error with View SQL open, login, and pricing). Hover on a card and on Send showed animation name `none` and 0 running animations. `scroll-behavior` computed `auto` on the page, the example row, and the conversation. The two prices ($0 and $9) computed animation `none` and transition `0s` in both modes. Content and order were unchanged.

Qualifiers: the media feature was emulated through the DevTools protocol, not set in the operating system. The hero reveal class is still added by script, and the stylesheet neutralizes its effect (computed animation `none`). Only Edge was tested.

### Item 8 detail

Pages measured at each size: first screen; after asking three example questions plus a non-chartable list, an empty result, and a forced failure (the answers include a line chart, a bar chart, a wide table region, an error, and every View SQL box open); the quick actions menu open; login; pricing. Results at both sizes: document and body `scrollWidth` equal to the viewport width, a scripted `scrollTo(80, 0)` did not move the page, and no visible element extended past the viewport outside an overflow container. The input bar bottom sat exactly at the viewport bottom (640 of 640 and 844 of 844). Emulated mobile viewports, not a physical phone or a real on-screen keyboard.

### Pricing mismatch flag

- The pricing page shows Free at `$0 / month` and Pro at `$9 / month`. The work order says project records say $10. The owner needs to decide which is right.
- I did not find "$10" in any tracked or session text file outside the spec and the work order (searched `.md`, `.html`, `.py`, `.txt`, `.json`, `.yaml`, excluding `venv` and `.vercel`). The $10 figure is therefore known to me only from the work order, not from a record I could read. Unverified.
- Prices were left untouched. `git diff` of `templates/pricing.html` against HEAD shows 13 added lines and 1 removed line: two favicon links, the Open Graph block (title, description, image, width, height, type, site name), and the `<h1>` changing from `{{ metadata.app_name }}` to the literal "AWDC Query Studio". Every line containing `$`, `plan-price`, `amount`, or `/ month` is identical at HEAD and in the working tree (6 lines each, compared after normalizing line endings). The only price text is `$0 <span>/ month</span>` and `$9 <span>/ month</span>`.
- Stripe price amounts in the billing code were not read or compared. Billing files are out of scope.

### Scope confirmation

- `git diff --name-only` (14 files): `config.py`, `static/app.js`, `static/images/README.md`, `static/images/apple-touch-icon.png`, `static/images/favicon-16x16.png`, `static/images/favicon-32x32.png`, `static/images/favicon.svg`, `static/images/logo.png`, `static/images/og-image.png`, `static/images/twitter-card.png`, `static/style.css`, `templates/index.html`, `templates/login.html`, `templates/pricing.html`. All are Scoped_Files.
- `git status --short` adds only untracked paths: `.kiro/` (spec files, not part of the commit), `SESSION-REPORT.md`, `static/images/favicon.ico`, and `static/images/logo.svg`. Nothing is staged (`git diff --cached --name-only` is empty).
- `.env.example`, `modules/app_core.py`, and `tests/test_billing.py`: no diff and not staged.
- `config.py` diff is two lines: the `APP_NAME` and `APP_DESCRIPTION` defaults.
- `git ls-files --others --exclude-standard` lists only the five `.kiro` spec files, `SESSION-REPORT.md`, `favicon.ico`, and `logo.svg`. No temp, harness, log, profile, or zip file is in the repo. The ignored `.pytest_cache` and `__pycache__` folders existed before this task, and this task's test runs used `-p no:cacheprovider` and `PYTHONDONTWRITEBYTECODE=1`. The temporary worktree, the stub server, the driver, the Edge profile, and the pytest output files were all in the OS temp folder and have been removed. No local server or headless browser from this task is left running. `.env` was not printed. A tool block stopped my one attempt to load it into a process, and I did not retry.

### Defect found and fixed in scope

- `templates/login.html` line 296, inside the sign-in error map: `'access_denied': 'Authentication was cancelled or denied.'` is now `'Authentication was canceled or denied.'`. The string is visible to a user who declines a sign-in, so it falls under American English throughout (item 10). The British spelling is in HEAD, so it predates this session and was not introduced by this session's code. It is a one-word copy change in a scoped file. Nothing else in login.html changed in this task.
- The fix was not re-driven in a browser. A `Select-String` confirms the new spelling at `templates/login.html:296` and no "cancelled" left in the scoped files.
- No acceptance item failed because of this session's frontend code, so no other fix was made.

### Ambiguities in this task and the reading taken

- "Run the failing tests against a clean checkout": the worktree has no `.env`, so a plain run is not comparable. I compared the whole suite using identical placeholder environment values in both runs, after the tool blocked loading `.env` into a process. The comparison is by test names and counts.
- Item 9 has two halves and the first is literally unmet for a pre-existing reason. I marked it FAIL and stated plainly that it is not caused by this session, instead of PASS (it is not) or NOT VERIFIED (it was measured).
- Item 2 asked for the check "when the running application is reachable". It was not, so it is NOT VERIFIED. I added the stubbed sum as a pipeline check and labeled it as such.
- Item 5 "question intact" for the empty and slow cases: the question is intact in the conversation (user bubble, with Rerun), not in the field, because the question was answered. For failure, timeout, and expired session the question is in the field.
- Item 5 "one clear next action": counted as one stated instruction or one control. Empty: the notice names the action (widen the county or date range) and Rerun exists. Failure and timeout: one Retry button. Expired: sign-in page. Slow: none needed, the answer arrives.
- Item 6 counting: the first stop (script focus at load) and the browser UI stop are not counted as keyboard steps and are listed above. The ring check applied to every other stop.
- Item 8 emulation reading: DevTools mobile device metrics at exactly 360 by 640 and 390 by 844 count as "mobile sizes" for the no horizontal scroll check, with the physical-device gap stated.
- Item 10 scope: the work order lists the Scoped_Files for the copy check. I also scanned `static/images/README.md` for British spellings and found none. The spelling "canceled" is the common American form, although "cancelled" is also accepted in American usage. I took the stricter reading.
- Pricing diff: `pricing.html` has LF line endings in the working tree and Git warns about future CRLF conversion. The warning is about line endings and not content. I compared price lines after normalizing line endings.

### Consolidated list of unverified claims across the whole session

Live application and data
1. The live application was never reached (`http://localhost:5000/` timed out in Tasks 0, 2, and 11). No real `/api/chat` answer was seen at any point. Every response shape comes from reading `app.py`, `modules/app_core.py`, and `modules/llm_service.py`, and every browser result used stubbed responses.
2. The figures 59,153 (animal type total) and 24.5 (average length of stay) were never confirmed against the application or database. Data coverage copy states no county, record count, or date range for the same reason.
3. Whether the four example questions produce the intended results (line chart for the monthly trend, and so on) depends on the live model and data. Not seen.
4. Whether the backend sends integer sums as numbers or strings, and decimals as strings such as "24.5123". The table adds separators to numbers and to decimal strings only. Integer-looking strings are left as they come.
5. Whether the deployed session store keeps `session_id` and history across reloads. If it does not, a reload shows the "session ended" notice instead of the saved conversation.
6. Whether the real server's history or billing counts an aborted or retried request again. Aborting the browser request does not stop a query already running on the server, and a retry may add the question to history again.
7. Deployed `APP_NAME` and `APP_DESCRIPTION` environment overrides. The visible headings are hard-coded, but the page title, `og:site_name`, and description tags follow the environment and could still show an old value.
8. The real OAuth sign-in round trip and the post-sign-in redirect target. The return from sign-in was simulated by navigating to `/`.
9. `og:image` URLs use the existing `APP_URL` (default `http://localhost:5000`). Shared links would not resolve in production unless `APP_URL` is set there. Not changeable in scope.
10. The "$10 in project records" pricing claim was not found in any record I could read, and the Stripe price amounts in billing code were not compared.
11. HTTP 404 from `/api/session/clear` is treated as success. If the server had a session that merely looked invalid, history could remain server-side.

Browsers, devices, and assistive technology
12. No physical phone, no real on-screen keyboard, no Safari, no Firefox, no Android Chrome. `visualViewport`, `dvh`, address-bar behavior, touch scrolling, and snap feel were checked only in emulated viewports and headless Edge.
13. Scroll-driven card animation was never seen updating during live scrolling (headless virtual time produced no frames in Task 3). Only keyframes and two screenshot positions were checked. Browsers without `animation-timeline` support (the fallback path) were never run.
14. The hero reveal ending and its class being removed (`animationend` did not fire in virtual time). Only the 450 ms duration was read.
15. No screen reader (NVDA, JAWS, VoiceOver, TalkBack) was run. Live region text, `role="alert"` and `role="status"` interplay, the chart `aria-labelledby`, the quick menu `nav` label, and button labels were read from the DOM only, not heard.
16. Real keyboard typing, paste, undo, IME, and Shift+Enter newline insertion were not tested. Enter and Shift+Enter were tested with synthetic key events, and the newline relies on the browser default.
17. The real system clipboard, a paste, the `execCommand` copy fallback, and a real file download were not exercised. The clipboard write and the CSV Blob were captured by wrappers.
18. The native `confirm()` for New conversation was driven through the DevTools dialog handler, not by a person. A browser that suppresses dialogs could make the button appear to do nothing.
19. The first-paint guarantee that a returning user never sees the empty first screen is a design property (the head script sets a class) plus about 30 sampled frames, not a measurement of the very first compositor frame.
20. Favicon rendering in a tab strip, the iOS home-screen icon, and the OG and Twitter previews on real platforms were not viewed. `favicon.ico` was built by script and never opened by a browser or validator. The pricing page was rendered but not screenshotted. The social images and icons still use the old `#667eea` gradient start while the app header now starts at `#5a67d8`.
21. Contrast: every ratio was computed from hex values with the WCAG formula, not measured from rendered pixels. The logout button tint and the sweep sheen over the gradient were estimated. The white text over positions between the two gradient colors and the social image text over the lighter gradient end were not sampled. Several newer text colors (cards, Retry, empty notice, quick menu, new buttons) were chosen as dark values and not measured with a tool.
22. Reduced motion was checked with emulated media in Edge, not with an operating system setting. The `animation-timeline` removal under reduced motion was checked through computed values, not by scrolling.
23. Real timer behavior: Task 5 used virtual time for the 4 and 45 second waits. Task 11 ran a real 45 second wait once against a stub. No real network stall or sleeping database was tried.
24. Wide table behavior with a very wide real result, sticky header while scrolling vertically, very long category names, negative values, many rows with no numbers, and long single words were not checked visually. The 200 row backend cap appeared only in stubbed code paths (Task 1).
25. `viewport-fit=cover` was not added, so `env(safe-area-inset-bottom)` padding resolves to 0 on most devices until the owner opts in.
26. A second browser tab shares the server session but not the saved conversation (`sessionStorage` is per tab). Not exercised.
27. Safari's behavior of not focusing a `summary` on click (affects the quick menu closing on focus loss) was not tested.
28. The quota path of `sessionStorage` was tested with a shim in Node, not with a full browser store.
29. A restored answer's time shows the locale string saved at that time. A different locale or clock setting is not re-rendered.

Process
30. The test baseline comparison used placeholder environment values rather than the real `.env` (the tool blocked reading it). The names and counts match, but the environments were not identical.
31. The 11 non-`proxies` pytest failures were attributed to authentication and logging expectations from their assertion messages. I did not read their test bodies or fix them.
32. Task temporary folders from earlier tasks were reported as not fully deleted (Tasks 5 and 8). They are outside the repository. I did not re-check them in Task 11.

### Consolidated list of ambiguities and the reading taken (all sections)

Task 0
- Real response field names differ from design.md ("answer", "rows", "sql", "params", "row_count"). Reading: use the real names (`response`, `result.rows`, `result.columns`, `result.table`, `queries[]` with `table`, `sql`, `parameters`, `row_count`).
- Existing element ids differ from design.md (`message-input` vs `question-input`). Reading: keep the real ids and change template and script together.
- The `/api/session/history` content was unchecked in Task 0. Reading: Task 9 follows design.md and uses a `sessionStorage` copy if the route lacks rows and queries.
- Data coverage figures: omit unless verified. Reading: omitted everywhere, each omission logged.

Task 1
- Which numbers get separators: numbers always, numeric strings only with a decimal point, integer-looking strings left alone (so ZIP codes keep no commas).
- Row count line describes only the rows the backend returned (cap 200) and says so at the cap.
- "Show all rows" is a toggle (Show all rows, then Show first 25 rows) so keyboard focus is not lost.
- Copy table and CSV use raw values. The table uses separators. CSV fields beginning with `=`, `+`, `-`, or `@` are not prefixed, so values round trip. Spreadsheet formula risk flagged for the owner.
- Column headers show raw names until Task 7 added labels (later reading: chart labels use the map, table headers still show raw column names).
- The `.message` fade-in was left for Task 8, which removed it from answers.

Task 2
- The heading text is hard-coded in the three templates so it is correct whatever `APP_NAME` is deployed. Page title and meta tags follow the config default or override.
- `APP_TAGLINE` still defaults to "Ask questions about your data". It is outside the two permitted config lines and no template shows it.
- The purpose sentence sits in its own block above the conversation so clearing the conversation does not remove it.
- Raster assets were generated from hand-written SVG and HTML with headless Edge (Edge cannot make an ICO, so `favicon.ico` was packed by a one-off stdlib script). The first icon attempt was discarded.
- Social image text contrast was not computed.

Task 3
- The four card questions are my wording. Result quality depends on the live model.
- "Returning signed-in user": the hero reveal is guarded by the DOM state (no conversation children), so it holds once Task 9 restored conversations.
- A card click overwrites typed text. Clicks while a request is pending are ignored. Edge cards reach their 0.96 and 0.85 floor only as they exit the scroll port.
- "Plain scroll area" when scroll-driven animation is unsupported: cards keep snap and base shadow, with no animation.

Task 4
- The single-line input became a textarea (same id) so Shift+Enter and three-line growth work.
- The label floats on `:focus` or `:not(:placeholder-shown)`, and `:focus-within` drives the underline.
- `:focus-visible` on a text control also matches mouse focus, so the ring shows for pointer users too. The placeholder is a single space. The label wording "Ask a question" is mine. "Short transition" was read as 0.15 s. Enter now listens on `keydown`.
- Enter on a whitespace-only field does nothing but still blocks the newline.

Task 5
- Kept `#loading` (status strip) and removed the typing message as the one loading indicator. The waking line is inside the same element.
- On failure the question returns to the field only if the field is empty. A fixed sentence replaces the server message, except for HTTP 402, which keeps the server's plain sentence and still offers Retry.
- Retry does not add a second user bubble. A retry may add the question to server history twice.
- Empty result decision uses executed queries (every query reported 0 rows and no result rows). Answer text and `data.result` alone are not used.
- The 5-minute session check also saves the typed text on 401. The restored question gets no "restored" message.
- login.html fade-in on error text and its keyframes were removed (an error must not animate). The provider-button dots and hover stayed.
- Aborting does not cancel server work and may still count toward a billing limit.

Task 6
- Both `_italic_` and `__bold__` rules were removed (double underscores also damage identifiers like `__init__`). Asterisk emphasis was kept because it already existed. Bullets are hyphen lists only. Numbered lists are limited to one to three digits so a year is not a list. Nesting and indentation are ignored. `formatMarkdown` was renamed `formatAnswer`.

Task 7
- "Focusable points or a compact values line": chose the values line, because children of a `role="img"` SVG are presentational.
- "Other" grouping rule kept (top 12 plus Other) and disclosed in the caption, including when Other holds 1 category. A real category named "Other" is indistinguishable on the chart.
- "12 pixels" was read as 12 CSS pixels, so the SVG is drawn at its natural 560 px and scrolls inside its own box on narrow screens. Axis tick numbers stay compact.
- Rows with a non-number value are skipped in the plot and counted in the caption. Bars stay sorted by value while the table keeps the returned order.

Task 8
- "Message rise" kept only on the user's own question bubble. Reflection sweep gated to hover-capable devices. The compact header applies whenever a user is present. The avatar is hidden at 480 px and narrower. The input is pinned by making the whole container follow the visual viewport.
- `viewport-fit=cover` was not added (layout risk on a device I could not check). `pricing.html` inline CSS was not edited, so its dynamic height and touch targets are applied from `style.css`. The brand gradient start moved from `#667eea` to `#5a67d8` where white text sits on it.

Task 9
- A `sessionStorage` copy holds completed exchanges (history route has no rows or queries). The history route is used only to confirm the server session still exists, and a saved conversation is cleared with a plain notice when the server session ended.
- Failed and pending questions are not restored. Rerun adds a new exchange at the end. Native `confirm()` was chosen. New conversation clears nothing if the server clear fails, and 404 counts as cleared.
- `message_count` of 0 counts as ended. The page setup now runs before `DOMContentLoaded`.

Task 10
- Quick actions is a `<details>` menu. Example questions and Data coverage live in the first screen block, so with a conversation present the menu shows that block again as a closable panel. Pricing has no permanent link on the chat page apart from the menu and the coverage block.
- Coverage copy states what the app does and no figures. There is no arrow-key navigation in the menu. The menu label is icon only at 480 px and narrower.

Task 11
- Listed in the section above.

## Finish (Task 12)

Commit message (exact): Kubow UI pass for Query Studio (work order 2026-12-11)

Committed files (18), staged by name:
- SESSION-REPORT.md
- config.py
- static/app.js
- static/style.css
- templates/index.html
- templates/login.html
- templates/pricing.html
- static/images/README.md
- static/images/apple-touch-icon.png
- static/images/favicon-16x16.png
- static/images/favicon-32x32.png
- static/images/favicon.svg
- static/images/favicon.ico (new)
- static/images/logo.png
- static/images/logo.svg (new)
- static/images/og-image.png
- static/images/twitter-card.png

Protected files: `.env.example`, `modules/app_core.py`, and `tests/test_billing.py` showed no modification in `git status --short` and `git diff --name-only`. None was staged or edited.

Reading taken: `.kiro/` (spec folder) and the zip were deliberately NOT committed. The work order says to commit only the files the session changed, and the spec folder is planning scaffolding. This is a reading, not a stated instruction.

Nothing was pushed. Nothing was deployed. No git config was changed, no hooks were skipped, no commit was amended.

`awdc-kubow-session.zip` is created after the commit, at the repo root, and is left untracked. `.gitignore` was not edited.
