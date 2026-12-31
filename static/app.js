// Chat functionality for the MCP chatbot application

// -----------------------------------------------------------------------
// Result table helpers (top level so they can be checked without a browser).
// Every value shown, copied, or downloaded comes from the executed rows in
// data.result.rows. Nothing is parsed from the model's answer text.
// -----------------------------------------------------------------------

var TABLE_ROW_LIMIT = 25;      // rows shown before "Show all rows"
var BACKEND_ROW_CAP = 200;     // the backend never returns more than this

/** Escape text for use in HTML element content and quoted attributes. */
function escapeHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Inline formatting for one already-escaped line: **bold**, *italic*, `code`.
 * Single and double underscores are left alone so column names such as
 * animal_type and __init__ render unchanged. Code spans are split out first so
 * their contents are never emphasized. Only fixed tags are added; the
 * captured text is already escaped, so no input can create markup.
 */
function formatInline(escaped) {
    return escaped.split(/(`[^`]+`)/).map(function(part, i) {
        if (i % 2 === 1) return '<code>' + part.slice(1, -1) + '</code>';
        return part
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>');
    }).join('');
}

/**
 * Turn answer text into safe HTML. escapeHtml runs on the whole text first,
 * and every later step only wraps that escaped text in fixed tags (strong, em,
 * code, br, ul, ol, li). Lines starting with "- " become a ul. Lines starting
 * with one to three digits, a dot or parenthesis, and a space become an ol.
 * The only number placed in markup is the list start, taken from digits.
 */
function formatAnswer(rawText) {
    var escaped = escapeHtml(rawText === null || rawText === undefined ? '' : rawText);
    var lines = escaped.replace(/\r\n?/g, '\n').split('\n');
    var out = [];
    var text = [];      // pending plain lines, joined with <br>
    var list = null;    // { type: 'ul' | 'ol', start: string, items: [] }

    function flushText() {
        while (text.length && text[0] === '') text.shift();
        while (text.length && text[text.length - 1] === '') text.pop();
        if (text.length) out.push(text.map(formatInline).join('<br>'));
        text = [];
    }
    function flushList() {
        if (!list) return;
        var open = '<' + list.type + (list.type === 'ol' && list.start !== '1' ? ' start="' + list.start + '"' : '') + '>';
        out.push(open + list.items.map(function(it) {
            return '<li>' + formatInline(it) + '</li>';
        }).join('') + '</' + list.type + '>');
        list = null;
    }

    lines.forEach(function(line) {
        var bullet = /^\s*-\s+(\S.*)$/.exec(line);
        var number = bullet ? null : /^\s*(\d{1,3})[.)]\s+(\S.*)$/.exec(line);
        if (bullet || number) {
            var type = bullet ? 'ul' : 'ol';
            if (list && list.type !== type) flushList();
            if (!list) {
                flushText();
                list = { type: type, start: bullet ? '' : String(parseInt(number[1], 10)), items: [] };
            }
            list.items.push(bullet ? bullet[1] : number[2]);
        } else {
            flushList();
            text.push(line);
        }
    });
    flushList();
    flushText();
    return out.join('');
}

/**
 * Add thousands separators to a numeric value without changing any digit.
 * Numbers use their exact JavaScript string form. Numeric strings (for
 * example Decimal values serialized as text) are accepted when they are
 * plain decimals without leading zeros. Anything else comes back unchanged.
 */
function formatNumber(value) {
    if (value === null || value === undefined) return '';
    var s = String(value);
    if (typeof value === 'number' && !isFinite(value)) return s;
    var m = /^(-?)(0|[1-9]\d*)(\.\d+)?$/.exec(s);
    if (!m) return s;
    return m[1] + m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (m[3] || '');
}

/** True when a table cell should be right-aligned and formatted as a number. */
function isNumericCell(value) {
    if (typeof value === 'number') return isFinite(value);
    // Flask serializes Decimal as a string such as "24.5123"; format only
    // those, so identifiers like "90210" are never given separators.
    return typeof value === 'string' && /^-?(0|[1-9]\d*)\.\d+$/.test(value);
}

/** Plain-text form of a cell, used for copy and CSV (no separators). */
function cellToText(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

/** Column names for a result, falling back to the keys of the first row. */
function resultColumns(rows, columns) {
    if (Array.isArray(columns) && columns.length > 0) return columns;
    if (Array.isArray(rows) && rows.length > 0 && rows[0] && typeof rows[0] === 'object') {
        return Object.keys(rows[0]);
    }
    return [];
}

/** Tab-separated text: header row, then every row. Tabs and line breaks inside a cell become spaces. */
function rowsToTsv(rows, columns) {
    var cols = resultColumns(rows, columns);
    function clean(v) { return cellToText(v).replace(/[\t\r\n]+/g, ' '); }
    var lines = [cols.map(clean).join('\t')];
    rows.forEach(function(row) {
        lines.push(cols.map(function(c) { return clean(row[c]); }).join('\t'));
    });
    return lines.join('\n');
}

/** CSV (RFC 4180): every field quoted, quotes doubled, CRLF line breaks. */
function rowsToCsv(rows, columns) {
    var cols = resultColumns(rows, columns);
    function q(v) { return '"' + cellToText(v).replace(/"/g, '""') + '"'; }
    var lines = [cols.map(q).join(',')];
    rows.forEach(function(row) {
        lines.push(cols.map(function(c) { return q(row[c]); }).join(','));
    });
    return lines.join('\r\n');
}

/** Download all rows as a CSV file. A byte order mark lets Excel read UTF-8. */
function downloadCsv(rows, columns, filename) {
    var blob = new Blob(['\uFEFF' + rowsToCsv(rows, columns)], {type: 'text/csv;charset=utf-8'});
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'query-results.csv';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function() { URL.revokeObjectURL(url); }, 1000);
}

/** Copy text to the clipboard. Resolves true on success, false otherwise. */
function copyText(text) {
    function legacy() {
        try {
            var ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            var ok = document.execCommand('copy');
            document.body.removeChild(ta);
            return ok;
        } catch (e) {
            return false;
        }
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function() { return true; }, function() { return legacy(); });
    }
    return Promise.resolve(legacy());
}

/** "Showing 25 of 60 rows" */
function rowCountLine(shown, total) {
    return 'Showing ' + formatNumber(shown) + ' of ' + formatNumber(total) + ' row' + (total === 1 ? '' : 's');
}

/** Number of body rows visible for a given total and expanded state. */
function visibleRowCount(total, expanded) {
    return expanded ? total : Math.min(total, TABLE_ROW_LIMIT);
}

/** HTML for the header row. Column names are escaped. */
function tableHeadHtml(columns) {
    return '<tr>' + columns.map(function(c) {
        return '<th scope="col">' + escapeHtml(c) + '</th>';
    }).join('') + '</tr>';
}

/** HTML for the first `limit` body rows. Every cell value is escaped. */
function tableBodyHtml(rows, columns, limit) {
    return rows.slice(0, limit).map(function(row) {
        return '<tr>' + columns.map(function(c) {
            var v = row[c];
            if (v === null || v === undefined) {
                return '<td class="cell-null">\u2014</td>';
            }
            if (isNumericCell(v)) {
                return '<td class="cell-num">' + escapeHtml(formatNumber(v)) + '</td>';
            }
            return '<td>' + escapeHtml(cellToText(v)) + '</td>';
        }).join('') + '</tr>';
    }).join('');
}

/**
 * Build the result table block: toolbar (row count line, Show all rows,
 * Copy table, Download CSV) and a scroll region with a sticky header row.
 * opts: {tableName, filename}
 */
function renderTable(rows, columns, opts) {
    opts = opts || {};
    var cols = resultColumns(rows, columns);
    var total = rows.length;
    var expanded = false;

    var wrap = document.createElement('div');
    wrap.className = 'result-table';

    var label = 'Result rows' + (opts.tableName ? ' from ' + opts.tableName : '');
    var cap = total >= BACKEND_ROW_CAP ? ' Results are capped at ' + BACKEND_ROW_CAP + ' rows.' : '';
    wrap.innerHTML =
        '<div class="result-table-toolbar">' +
            '<p class="result-table-count"></p>' +
            '<div class="result-table-actions">' +
                (total > TABLE_ROW_LIMIT
                    ? '<button type="button" class="table-btn" data-action="toggle" aria-expanded="false">Show all rows</button>'
                    : '') +
                '<button type="button" class="table-btn" data-action="copy">Copy table</button>' +
                '<button type="button" class="table-btn" data-action="csv">Download CSV</button>' +
            '</div>' +
        '</div>' +
        '<div class="result-table-scroll" role="region" tabindex="0" aria-label="' + escapeHtml(label) + '">' +
            '<table class="result-table-grid"><thead>' + tableHeadHtml(cols) + '</thead><tbody></tbody></table>' +
        '</div>' +
        '<p class="result-table-status" role="status" aria-live="polite"></p>';

    var countEl = wrap.querySelector('.result-table-count');
    var tbody = wrap.querySelector('tbody');
    var statusEl = wrap.querySelector('.result-table-status');
    var toggleBtn = wrap.querySelector('[data-action="toggle"]');

    function paint() {
        var shown = visibleRowCount(total, expanded);
        tbody.innerHTML = tableBodyHtml(rows, cols, shown);
        countEl.textContent = rowCountLine(shown, total) + '.' + cap;
        if (toggleBtn) {
            toggleBtn.textContent = expanded ? 'Show first ' + TABLE_ROW_LIMIT + ' rows' : 'Show all rows';
            toggleBtn.setAttribute('aria-expanded', String(expanded));
        }
    }

    function say(text) { statusEl.textContent = text; }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', function() {
            expanded = !expanded;
            paint();
        });
    }

    wrap.querySelector('[data-action="copy"]').addEventListener('click', function() {
        copyText(rowsToTsv(rows, cols)).then(function(ok) {
            say(ok ? 'Copied ' + formatNumber(total) + ' row' + (total === 1 ? '' : 's') + ' to the clipboard.'
                   : 'Copy is not available in this browser.');
        });
    });

    wrap.querySelector('[data-action="csv"]').addEventListener('click', function() {
        try {
            downloadCsv(rows, cols, opts.filename);
            say('Downloaded ' + formatNumber(total) + ' row' + (total === 1 ? '' : 's') + ' as CSV.');
        } catch (e) {
            say('Download is not available in this browser.');
        }
    });

    paint();
    return wrap;
}

/** File name for the CSV download, taken from the result table name. */
function csvFilename(tableName) {
    var base = String(tableName || '').toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    return (base || 'query-results') + '.csv';
}

// -----------------------------------------------------------------------
// Request states: waking notice, timeout, failures, empty result, and the
// question saved across a 401 sign-in. Pure helpers live here so Node can
// check them. Nothing in this section is animated.
// -----------------------------------------------------------------------

var WAKING_DELAY_MS = 4000;       // show the "database may be waking" line after this long
var REQUEST_TIMEOUT_MS = 45000;   // stop waiting and offer Retry after this long
var PENDING_QUESTION_KEY = 'awdc.pendingQuestion';
var WAKING_NOTE = 'The database may be waking up. This can take a few more seconds.';
var EMPTY_RESULT_NOTE = 'The query ran and returned no rows. Try widening the county or date range.';

/**
 * One human sentence for a failed request. kind is one of:
 * timeout, network, http, parse, empty, display. For HTTP 402 (plan limit)
 * the backend already sends a plain sentence, so that text is shown.
 */
function failureSentence(kind, status, serverMessage) {
    switch (kind) {
        case 'timeout':
            return 'This is taking longer than expected, so the request was stopped.';
        case 'http':
            if (status === 402 && typeof serverMessage === 'string' && serverMessage.trim()) {
                return serverMessage.trim();
            }
            return 'The server could not answer that question right now.';
        case 'parse':
            return 'The server sent a reply this page could not read.';
        case 'empty':
            return 'The server sent back an empty answer.';
        case 'display':
            return 'The answer arrived but could not be shown.';
        default:
            return 'The connection to the server failed, so that question did not finish.';
    }
}

/** An Error that carries the failure kind, HTTP status, and any server message. */
function chatFailure(kind, status, serverMessage) {
    var err = new Error('chat request failed: ' + kind);
    err.kind = kind;
    err.status = status;
    err.serverMessage = serverMessage;
    return err;
}

/**
 * True when a query ran and returned no rows. Decided from the executed
 * queries (data.queries[], each with row_count), not from the answer text
 * and not from data.result alone: result is null both when a query returned
 * zero rows and when no query ran at all. Empty means at least one query
 * ran, every one reported row_count 0, and no result rows came back.
 */
function isEmptyResult(queries, result) {
    if (result && Array.isArray(result.rows) && result.rows.length > 0) return false;
    if (!Array.isArray(queries) || queries.length === 0) return false;
    return queries.every(function(q) { return q && Number(q.row_count) === 0; });
}

/** Save the question for after sign-in. Blank questions and storage errors are ignored. */
function savePendingQuestion(question) {
    if (typeof question !== 'string' || !question.trim()) return false;
    try {
        sessionStorage.setItem(PENDING_QUESTION_KEY, question);
        return true;
    } catch (e) {
        return false;
    }
}

/** Return the saved question, or '' when none. Reading it removes it, so it never repeats. */
function restorePendingQuestion() {
    try {
        var q = sessionStorage.getItem(PENDING_QUESTION_KEY);
        if (q === null) return '';
        sessionStorage.removeItem(PENDING_QUESTION_KEY);
        return q;
    } catch (e) {
        return '';
    }
}

// -----------------------------------------------------------------------
// Continuity: the conversation survives a reload, New conversation clears it
// on purpose, and each answer can be copied or its question rerun.
//
// GET /api/session/history returns only {session_id, messages[{role, content,
// timestamp, tool_calls}], message_count, created_at, last_activity}. It has
// no rows and no queries, so it cannot rebuild a table, chart, or View SQL
// block. The page therefore keeps a sessionStorage copy of each completed
// exchange (question, answer text, executed result, queries) and uses the
// history route only to check that the server session still exists.
// Pure helpers live here so Node can check them. Nothing here is animated.
// -----------------------------------------------------------------------

var CONVERSATION_KEY = 'awdc.conversation';
var CONVERSATION_MAX_ENTRIES = 50;   // oldest exchanges drop first
var NEW_CONVERSATION_CONFIRM = 'Start a new conversation? This clears the answers on this page and the conversation history on the server.';
var CLEAR_FAILED_NOTICE = 'The conversation could not be cleared on the server, so nothing was changed. Your answers are still here. Try New conversation again.';
var SESSION_ENDED_NOTICE = 'Your earlier session ended, so the saved conversation was cleared. Ask a new question to start again.';
var ACTION_LABEL_MAX_CHARS = 80;

/**
 * Plain text of an answer for the clipboard: the same text the page shows,
 * without the emphasis marks (**bold**, *italic*, `code`). List lines keep
 * their "- " or "1. " marker. Nothing is HTML-escaped, because this is text.
 */
function answerToPlainText(raw) {
    var text = (raw === null || raw === undefined) ? '' : String(raw);
    function stripInline(s) {
        return s.split(/(`[^`]+`)/).map(function(part, i) {
            if (i % 2 === 1) return part.slice(1, -1);
            return part.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1');
        }).join('');
    }
    var lines = text.replace(/\r\n?/g, '\n').split('\n').map(function(line) {
        var item = /^\s*(-|\d{1,3}[.)])\s+(\S.*)$/.exec(line);
        var out = item ? item[1] + ' ' + stripInline(item[2]) : stripInline(line);
        return out.replace(/\s+$/, '');
    });
    while (lines.length && lines[0] === '') lines.shift();
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return lines.join('\n').replace(/^\s+/, '');
}

/** True when a stored exchange has the shape the render path needs. */
function isValidEntry(e) {
    return !!e && typeof e === 'object'
        && typeof e.question === 'string' && e.question !== ''
        && typeof e.answer === 'string'
        && (e.queries === undefined || e.queries === null || Array.isArray(e.queries))
        && (e.result === undefined || e.result === null
            || (typeof e.result === 'object' && !Array.isArray(e.result)));
}

/** The stored copy: {sessionId, entries}. Missing, unreadable, or malformed data gives an empty copy. */
function loadConversation() {
    var empty = {sessionId: '', entries: []};
    try {
        var raw = sessionStorage.getItem(CONVERSATION_KEY);
        if (!raw) return empty;
        var data = JSON.parse(raw);
        if (!data || data.v !== 1 || !Array.isArray(data.entries)) return empty;
        return {
            sessionId: typeof data.sessionId === 'string' ? data.sessionId : '',
            entries: data.entries.filter(isValidEntry).map(function(e) {
                return {
                    question: e.question, answer: e.answer,
                    queries: Array.isArray(e.queries) ? e.queries : [],
                    result: e.result || null,
                    askedAt: typeof e.askedAt === 'string' ? e.askedAt : '',
                    time: typeof e.time === 'string' ? e.time : ''
                };
            })
        };
    } catch (e) {
        return empty;
    }
}

/**
 * Append one completed exchange to the stored copy. Keeps at most
 * CONVERSATION_MAX_ENTRIES, and drops the oldest exchanges if the browser
 * refuses the write (storage full). Returns false when nothing could be saved.
 */
function saveConversationEntry(entry, sessionId) {
    if (!isValidEntry(entry)) return false;
    var current = loadConversation();
    var sid = (typeof sessionId === 'string' && sessionId) ? sessionId : current.sessionId;
    var entries = current.entries.concat([entry]).slice(-CONVERSATION_MAX_ENTRIES);
    for (;;) {
        try {
            sessionStorage.setItem(CONVERSATION_KEY, JSON.stringify({v: 1, sessionId: sid, entries: entries}));
            return true;
        } catch (e) {
            if (entries.length <= 1) return false;
            entries = entries.slice(1);
        }
    }
}

/** Remove the stored copy. Returns true when the key is gone. */
function clearStoredConversation() {
    try {
        sessionStorage.removeItem(CONVERSATION_KEY);
        return true;
    } catch (e) {
        return false;
    }
}

/**
 * What a POST /api/session/clear response means for New conversation:
 * 'cleared' (200), 'nothing' (404, there is no server session to clear, so
 * the server side is already empty), 'login' (401), or 'failed' (anything
 * else, including a network error where status is 0 or undefined).
 */
function clearOutcome(status) {
    if (status === 200) return 'cleared';
    if (status === 404) return 'nothing';
    if (status === 401) return 'login';
    return 'failed';
}

/**
 * Whether the restored conversation still matches the server session.
 * 'ended' when the server has no valid session (404), reports a different
 * session id, or holds no messages. 'same' when it still holds the session.
 * 'unknown' for anything else (401, 5xx, unreadable body): keep the copy.
 * stored is {sessionId, entries}.
 */
function historyVerdict(status, data, stored) {
    if (status === 404) return 'ended';
    if (status !== 200 || !data || typeof data !== 'object') return 'unknown';
    if (stored && stored.sessionId && typeof data.session_id === 'string'
        && data.session_id !== stored.sessionId) {
        return 'ended';
    }
    if (Number(data.message_count) === 0) return 'ended';
    return 'same';
}

/** aria-label for a per-message action: "Rerun question: <question>", shortened. */
function actionLabel(prefix, question) {
    var q = String(question === null || question === undefined ? '' : question).replace(/\s+/g, ' ').trim();
    if (q.length > ACTION_LABEL_MAX_CHARS) q = q.slice(0, ACTION_LABEL_MAX_CHARS - 1).replace(/\s+\S*$/, '') + '\u2026';
    return q ? prefix + ': ' + q : prefix;
}

// -----------------------------------------------------------------------
// Chart helpers (pure, so they can be checked without a browser).
// Every chart value comes from the executed rows in data.result.rows.
// Nothing is parsed from the model's answer text.
// -----------------------------------------------------------------------

var CHART_MAX_BARS = 12;       // largest categories drawn before the rest fold into "Other"

// Plain-language names for result columns. Unmapped columns keep their raw name.
var COLUMN_LABELS = {
    animal_type: 'Animal type',
    intake_date: 'Intake date',
    intake_date_month: 'Intake month',
    intake_month: 'Intake month',
    intake_count: 'Intakes',
    intake_type: 'Intake type',
    intake_condition: 'Intake condition',
    outcome_type: 'Outcome type',
    outcome_date: 'Outcome date',
    length_of_stay: 'Length of stay (days)',
    avg_length_of_stay: 'Average length of stay (days)',
    count: 'Count'
};

/** Mapped plain-language label for a column, or the raw name when unmapped. */
function columnLabel(name) {
    var key = (name === null || name === undefined) ? '' : String(name);
    return Object.prototype.hasOwnProperty.call(COLUMN_LABELS, key) ? COLUMN_LABELS[key] : key;
}

/** "Intakes by animal type": mapped labels read as a phrase, raw names stay as they are. */
function chartTitle(valueCol, labelCol) {
    var by = columnLabel(labelCol);
    if (Object.prototype.hasOwnProperty.call(COLUMN_LABELS, String(labelCol))) {
        by = by.charAt(0).toLowerCase() + by.slice(1);
    }
    return columnLabel(valueCol) + ' by ' + by;
}

/**
 * (label, value) pairs from executed rows. A row whose value is not a finite
 * JavaScript number is counted in `skipped` and not plotted. It stays in the table.
 */
function chartPairs(rows, labelCol, valueCol) {
    var pairs = [], skipped = 0;
    (rows || []).forEach(function(row) {
        var v = row ? row[valueCol] : undefined;
        if (typeof v !== 'number' || !isFinite(v)) { skipped++; return; }
        var l = row[labelCol];
        pairs.push({label: (l === null || l === undefined) ? '' : String(l), value: v});
    });
    return {pairs: pairs, skipped: skipped};
}

/**
 * Sort pairs by value, largest first. When there are more than maxBars, keep
 * the largest maxBars and fold every remaining category into one "Other" pair
 * whose value is the sum of the folded values. otherCount is how many
 * categories were folded in (0 when nothing was grouped).
 */
function groupSmallCategories(pairs, maxBars) {
    var sorted = pairs.slice().sort(function(a, b) { return b.value - a.value; });
    if (sorted.length <= maxBars) return {rows: sorted, otherCount: 0};
    var top = sorted.slice(0, maxBars);
    var rest = sorted.slice(maxBars);
    var sum = rest.reduce(function(s, p) { return s + p.value; }, 0);
    if (!Number.isInteger(sum)) sum = parseFloat(sum.toFixed(9));
    top.push({label: 'Other', value: sum});
    return {rows: top, otherCount: rest.length};
}

/**
 * Caption under a chart. Mentions "Other" only when categories were folded in,
 * and then states how many. info: {type, otherCount, shown, skipped, totalRows}
 */
function chartCaption(info) {
    var parts = [];
    if (info.otherCount > 0) {
        parts.push('Showing the ' + formatNumber(info.shown) + ' largest categories. '
            + (info.otherCount === 1
                ? 'The remaining 1 category is folded into one bar labeled Other.'
                : 'The remaining ' + formatNumber(info.otherCount) + ' categories are folded into one bar labeled Other.'));
    } else if (info.type === 'line') {
        parts.push('Exact values for every point are listed under the chart.');
    } else {
        parts.push('Exact values are labeled on each bar.');
    }
    if (info.skipped > 0) {
        parts.push(formatNumber(info.skipped) + (info.skipped === 1 ? ' row without a number is' : ' rows without a number are') + ' not plotted.');
    }
    if (info.totalRows >= BACKEND_ROW_CAP) {
        parts.push('Results are capped at ' + formatNumber(BACKEND_ROW_CAP) + ' rows.');
    }
    parts.push('The table below lists every row.');
    return parts.join(' ');
}

/** Text for a line chart's compact values line: one "label: value" item per point. */
function lineValueItems(pairs) {
    return pairs.map(function(p) { return {label: p.label, value: formatNumber(p.value)}; });
}

/**
 * One short line for the polite live region when an answer is complete.
 * Uses the plain answer text (first ANNOUNCE_MAX_CHARS characters) and the
 * executed row count, never numbers parsed from the text.
 */
var ANNOUNCE_MAX_CHARS = 240;
function answerAnnouncement(text, result, queries) {
    var plain = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
    if (plain.length > ANNOUNCE_MAX_CHARS) {
        plain = plain.slice(0, ANNOUNCE_MAX_CHARS - 1).replace(/\s+\S*$/, '') + '\u2026';
    }
    if (plain && !/[.!?\u2026:]$/.test(plain)) {
        plain += '.';
    }
    var line = 'Answer ready.' + (plain ? ' ' + plain : '');
    var rows = result && Array.isArray(result.rows) ? result.rows.length : 0;
    if (rows > 0) {
        line += ' ' + formatNumber(rows) + (rows === 1 ? ' row is' : ' rows are') + ' in the table below.';
    } else if (isEmptyResult(queries, result)) {
        line += ' The query returned no rows.';
    }
    return line;
}

// Inert in browsers. Lets inline Node checks load the pure helpers.
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        answerAnnouncement: answerAnnouncement,
        columnLabel: columnLabel, chartTitle: chartTitle, chartPairs: chartPairs,
        groupSmallCategories: groupSmallCategories, chartCaption: chartCaption,
        lineValueItems: lineValueItems, COLUMN_LABELS: COLUMN_LABELS, CHART_MAX_BARS: CHART_MAX_BARS,
        failureSentence: failureSentence, chatFailure: chatFailure, isEmptyResult: isEmptyResult,
        savePendingQuestion: savePendingQuestion, restorePendingQuestion: restorePendingQuestion,
        PENDING_QUESTION_KEY: PENDING_QUESTION_KEY,
        answerToPlainText: answerToPlainText, loadConversation: loadConversation,
        saveConversationEntry: saveConversationEntry, clearStoredConversation: clearStoredConversation,
        clearOutcome: clearOutcome, historyVerdict: historyVerdict, actionLabel: actionLabel,
        CONVERSATION_KEY: CONVERSATION_KEY, CONVERSATION_MAX_ENTRIES: CONVERSATION_MAX_ENTRIES,
        escapeHtml: escapeHtml, formatAnswer: formatAnswer, formatNumber: formatNumber, isNumericCell: isNumericCell,
        rowsToTsv: rowsToTsv, rowsToCsv: rowsToCsv, rowCountLine: rowCountLine,
        visibleRowCount: visibleRowCount, tableHeadHtml: tableHeadHtml,
        tableBodyHtml: tableBodyHtml, csvFilename: csvFilename, TABLE_ROW_LIMIT: TABLE_ROW_LIMIT
    };
}

// Run the page setup only in a browser, so the helpers above can be loaded by Node.
// The script tag is the last thing in the body, so when the live region (the last
// element before it) already exists, every element the setup needs is parsed and
// setup runs now. That restores a saved conversation before the first paint
// instead of after DOMContentLoaded. Otherwise it waits for DOMContentLoaded.
var onDomReady = (typeof document !== 'undefined')
    ? function(fn) {
        if (document.readyState !== 'loading' || document.getElementById('answer-announcer')) {
            fn();
        } else {
            document.addEventListener('DOMContentLoaded', fn);
        }
    }
    : function() {};

onDomReady(function() {
    const chatForm = document.getElementById('chat-form');
    const messageInput = document.getElementById('message-input');
    const conversationDisplay = document.getElementById('conversation');
    const loadingIndicator = document.getElementById('loading');
    const loadingNote = document.getElementById('loading-note');
    const sendButton = document.getElementById('send-button');
    const announcer = document.getElementById('answer-announcer');
    const newConversationButton = document.getElementById('new-conversation');
    const conversationNotice = document.getElementById('conversation-notice');

    // Declared before the conversation is restored: the render path reads them.
    let requestInProgress = false;   // a question is being answered
    let wakingTimer = null;
    let clearingConversation = false; // New conversation is waiting on the server
    let sessionTouched = false;       // the user asked, reran, or cleared since load
    var chartSeq = 0;

    // Polite live region: screen readers hear a short line for each completed answer.
    // The text is cleared first so the same sentence twice in a row is still announced.
    function announce(text) {
        if (!announcer) {
            return;
        }
        announcer.textContent = '';
        setTimeout(function() { announcer.textContent = text; }, 60);
    }

    // On narrow screens, size the page to the visual viewport so the input row
    // stays above the on-screen keyboard. Without visualViewport (or on wide
    // screens) the CSS falls back to 100dvh, which already fills the screen.
    (function pinToVisualViewport() {
        const vv = window.visualViewport;
        if (!vv || typeof window.matchMedia !== 'function') {
            return;
        }
        const narrow = window.matchMedia('(max-width: 480px)');
        const root = document.documentElement;
        function update() {
            if (narrow.matches) {
                root.style.setProperty('--app-height', Math.round(vv.height) + 'px');
                root.style.setProperty('--app-top', Math.round(vv.offsetTop) + 'px');
                root.classList.add('has-visual-viewport');
            } else {
                root.style.removeProperty('--app-height');
                root.style.removeProperty('--app-top');
                root.classList.remove('has-visual-viewport');
            }
        }
        vv.addEventListener('resize', update);
        vv.addEventListener('scroll', update);
        window.addEventListener('resize', update);
        window.addEventListener('orientationchange', update);
        if (narrow.addEventListener) {
            narrow.addEventListener('change', update);
        }
        update();
    })();

    // Put back the saved conversation first, through the same render path as a
    // live answer (table, chart, View SQL). This runs before the first-screen
    // check below, so a returning user with a conversation never gets the hero
    // reveal. Restored messages are never animated.
    const storedConversation = loadConversation();
    const restoredCount = restoreConversation(storedConversation);

    // Show the purpose sentence only while the conversation is empty. The New
    // conversation button shows only while there is something to clear.
    const firstScreen = document.getElementById('first-screen');
    const examplesClose = document.getElementById('examples-close');
    function syncFirstScreen() {
        const hasContent = conversationDisplay.childElementCount > 0;
        if (firstScreen) {
            firstScreen.hidden = hasContent;
            // A panel opened from Quick actions ends when the conversation changes.
            firstScreen.classList.remove('first-screen--panel');
        }
        if (examplesClose) {
            examplesClose.hidden = true;
        }
        if (newConversationButton) {
            newConversationButton.hidden = !hasContent;
        }
    }
    if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(syncFirstScreen).observe(conversationDisplay, { childList: true });
    }
    syncFirstScreen();
    // The head script hid the first screen early for a saved conversation. From
    // here the hidden attribute decides, so an emptied conversation shows it again.
    document.documentElement.classList.remove('has-saved-conversation');

    // Hero reveal: only on the empty first screen, once, under 600 ms. It never
    // runs when the conversation already has content, and it animates only the
    // first-screen block, so the input is usable and focusable immediately.
    if (firstScreen && !firstScreen.hidden && conversationDisplay.childElementCount === 0) {
        firstScreen.classList.add('first-screen--reveal');
        firstScreen.addEventListener('animationend', function(e) {
            if (e.target === firstScreen) {
                firstScreen.classList.remove('first-screen--reveal');
            }
        });
    }

    // Example question cards: fill the input and submit once. sendMessage
    // ignores the call while a request is in flight, so a double click or a
    // click during a pending answer cannot submit twice.
    const exampleRow = document.querySelector('.example-row');
    if (exampleRow) {
        exampleRow.addEventListener('click', function(e) {
            const card = e.target.closest ? e.target.closest('.example-card') : null;
            if (!card || card.disabled || requestInProgress) {
                return;
            }
            const question = card.getAttribute('data-question');
            if (!question) {
                return;
            }
            messageInput.value = question;
            resizeMessageInput();
            sendMessage();
        });
    }

    // Quick actions menu: a plain details element with three links. Enter and
    // Space on the summary open it (native). Escape closes it and returns focus to
    // the summary. It also closes when focus leaves it, on a click outside it, and
    // when an item is chosen. Example questions and Data coverage live in the first
    // screen block; once a conversation exists that block is hidden, so choosing
    // either item shows it again as a closable panel and moves focus into it.
    // Pricing is a normal link to the pricing page. No motion is added here.
    const quickMenu = document.getElementById('quick-menu');
    const quickSummary = document.getElementById('quick-menu-summary');
    function closeQuickMenu(returnFocus) {
        if (!quickMenu || !quickMenu.open) {
            return;
        }
        quickMenu.open = false;
        if (returnFocus && quickSummary) {
            quickSummary.focus();
        }
    }
    function closeFirstScreenPanel(returnFocus) {
        if (!firstScreen || !firstScreen.classList.contains('first-screen--panel')) {
            return;
        }
        firstScreen.classList.remove('first-screen--panel');
        firstScreen.hidden = conversationDisplay.childElementCount > 0;
        if (examplesClose) {
            examplesClose.hidden = true;
        }
        if (returnFocus && quickSummary) {
            quickSummary.focus();
        }
    }
    if (quickMenu && quickSummary) {
        quickMenu.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && quickMenu.open) {
                e.preventDefault();
                closeQuickMenu(true);
            }
        });
        quickMenu.addEventListener('focusout', function(e) {
            const next = e.relatedTarget;
            if (next) {
                if (!quickMenu.contains(next)) {
                    closeQuickMenu(false);
                }
                return;
            }
            // No next element: focus went to the browser itself, or to a part of the
            // page that cannot take focus (the click handler below covers that).
            setTimeout(function() {
                if (quickMenu.open && typeof document.hasFocus === 'function' && !document.hasFocus()) {
                    closeQuickMenu(false);
                }
            }, 0);
        });
        document.addEventListener('click', function(e) {
            if (quickMenu.open && !quickMenu.contains(e.target)) {
                closeQuickMenu(false);
            }
        });
        quickMenu.addEventListener('click', function(e) {
            const item = e.target.closest ? e.target.closest('a.quick-menu-item') : null;
            if (!item) {
                return;
            }
            closeQuickMenu(false);
            if (item.id === 'quick-pricing') {
                return; // ordinary navigation to the pricing page
            }
            e.preventDefault();
            if (firstScreen && conversationDisplay.childElementCount > 0) {
                firstScreen.hidden = false;
                firstScreen.classList.add('first-screen--panel');
                if (examplesClose) {
                    examplesClose.hidden = false;
                }
            }
            let target = null;
            if (item.id === 'quick-examples') {
                const firstCard = document.querySelector('.example-card');
                target = firstCard && !firstCard.disabled ? firstCard : null;
            }
            if (!target) {
                target = document.getElementById('coverage-heading');
            }
            if (target) {
                target.focus();
                if (target.scrollIntoView) {
                    target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                }
            }
        });
    }
    if (examplesClose) {
        examplesClose.addEventListener('click', function() {
            closeFirstScreenPanel(true);
        });
    }
    if (firstScreen) {
        firstScreen.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && firstScreen.classList.contains('first-screen--panel')) {
                e.preventDefault();
                closeFirstScreenPanel(true);
            }
        });
    }

    // Confirm the saved conversation still belongs to a live server session.
    verifyRestoredSession(storedConversation, restoredCount);

    if (newConversationButton) {
        newConversationButton.addEventListener('click', newConversation);
    }

    // Handle form submission
    chatForm.addEventListener('submit', function(e) {
        e.preventDefault();
        sendMessage();
    });

    // Enter sends. Shift+Enter falls through and inserts a newline. Enter
    // while an IME composition is open confirms the composition, not a send.
    messageInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
            e.preventDefault();
            sendMessage();
        }
    });

    // Grow the field with its text up to the CSS max-height (three lines),
    // then it scrolls inside. Clearing the inline height returns it to one line.
    function resizeMessageInput() {
        messageInput.style.height = 'auto';
        if (messageInput.value) {
            messageInput.style.height = messageInput.scrollHeight + 'px';
        } else {
            messageInput.style.height = '';
        }
    }
    messageInput.addEventListener('input', resizeMessageInput);

    function sendMessage() {
        const message = messageInput.value.trim();

        if (!message || requestInProgress || clearingConversation) {
            return;
        }

        // Display user message, clear the field, then ask
        const askedAt = addMessageToDisplay('user', message);
        messageInput.value = '';
        resizeMessageInput();
        askQuestion(message, askedAt);
    }

    // Rerun: ask an earlier question once more. It is a new exchange at the
    // end of the conversation, with its own question bubble and answer.
    function rerunQuestion(question) {
        if (!question || requestInProgress || clearingConversation) {
            return;
        }
        const askedAt = addMessageToDisplay('user', question);
        askQuestion(question, askedAt);
    }

    function askQuestion(message, askedAt) {
        sessionTouched = true;
        showNotice('');
        runRequest(message, askedAt);
    }

    // Retry resubmits the same question once. The question bubble from the
    // first attempt is still on screen, so it is not added again.
    function retryQuestion(message) {
        if (requestInProgress) {
            return;
        }
        if (messageInput.value.trim() === message) {
            messageInput.value = '';
            resizeMessageInput();
        }
        runRequest(message);
    }

    function runRequest(message, askedAt) {
        requestInProgress = true;
        removeRetryButtons();
        setFormEnabled(false);
        showLoading(true);

        // Stop waiting after REQUEST_TIMEOUT_MS and abort the request
        const controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
        let timedOut = false;
        const timeoutId = setTimeout(function() {
            timedOut = true;
            if (controller) {
                controller.abort();
            }
        }, REQUEST_TIMEOUT_MS);
        let redirecting = false;

        fetch('/api/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message: message }),
            signal: controller ? controller.signal : undefined
        })
        .then(response => {
            // 401: keep the question, then use the redirect the page already uses
            if (response.status === 401) {
                return { unauthorized: true };
            }
            return response.json().then(
                data => {
                    if (!response.ok) {
                        throw chatFailure('http', response.status, data && data.message);
                    }
                    return data;
                },
                () => {
                    throw chatFailure(response.ok ? 'parse' : 'http', response.status);
                }
            );
        })
        .then(data => {
            if (data && data.unauthorized) {
                redirecting = true;
                savePendingQuestion(message);
                window.location.href = '/login';
                return;
            }
            if (!data || !data.response) {
                throw chatFailure('empty');
            }
            let answeredAt;
            try {
                answeredAt = addMessageToDisplay('assistant', data.response, data.queries || [], data.result || null, {
                    question: message
                });
            } catch (renderError) {
                console.error('Could not render answer:', renderError);
                throw chatFailure('display');
            }
            // Keep a copy of what was drawn so a reload can draw it again
            saveConversationEntry({
                question: message,
                answer: data.response,
                queries: data.queries || [],
                result: data.result || null,
                askedAt: askedAt || answeredAt || '',
                time: answeredAt || ''
            }, data.session_id);
        })
        .catch(error => {
            const kind = timedOut ? 'timeout' : ((error && error.kind) || 'network');
            displayError(failureSentence(kind, error && error.status, error && error.serverMessage), message);
        })
        .finally(() => {
            clearTimeout(timeoutId);
            requestInProgress = false;

            // Re-enable form and hide loading
            setFormEnabled(true);
            showLoading(false);
            if (!redirecting) {
                messageInput.focus();
            }
        });
    }
    // opts (all optional): restored (a saved message redrawn on load, never
    // animated and never announced), question (the question an answer belongs
    // to, used in button labels), time (text for the timestamp line).
    // Returns the timestamp text it showed.
    function addMessageToDisplay(role, content, queries, result, opts) {
        opts = opts || {};
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}-message` + (opts.restored ? ' message--restored' : '');
        
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        
        // Apply basic markdown formatting for assistant messages
        if (role === 'assistant') {
            messageContent.innerHTML = formatAnswer(content);
        } else {
            messageContent.textContent = content;
        }
        
        messageDiv.appendChild(messageContent);

        // Per-message control, right under the text and outside the content
        // blocks, so the block order stays text, chart, table, View SQL.
        if (role === 'assistant') {
            messageDiv.appendChild(buildCopyAnswerControl(content, opts.question));
        } else if (role === 'user') {
            messageDiv.appendChild(buildRerunControl(content));
        }

        // Empty result: at least one query ran and every one returned zero rows.
        if (role === 'assistant' && isEmptyResult(queries, result)) {
            const emptyNote = document.createElement('p');
            emptyNote.className = 'empty-notice';
            emptyNote.setAttribute('role', 'status');
            emptyNote.textContent = EMPTY_RESULT_NOTE;
            messageDiv.appendChild(emptyNote);
        }

        // Order inside an answer: text, chart (when one qualifies), table, View SQL.
        if (role === 'assistant' && result) {
            var chartSpec = classifyChart(result);
            if (chartSpec) {
                messageDiv.appendChild(buildChart(result, chartSpec));
            }
        }

        // Result table — every answer that carries executed rows, chartable or not
        if (role === 'assistant' && result && Array.isArray(result.rows) && result.rows.length > 0) {
            messageDiv.appendChild(renderTable(result.rows, result.columns, {
                tableName: result.table,
                filename: csvFilename(result.table)
            }));
        }

        // "View SQL" transparency toggle — only for assistant messages with queries.
        // Always the last block inside the answer, after the chart and table.
        if (role === 'assistant' && Array.isArray(queries) && queries.length > 0) {
            messageDiv.appendChild(buildSqlToggle(queries));
        }
        
        const timestamp = document.createElement('div');
        timestamp.className = 'message-timestamp';
        const shownTime = opts.time || new Date().toLocaleTimeString();
        timestamp.textContent = shownTime;
        
        messageDiv.appendChild(timestamp);
        
        conversationDisplay.appendChild(messageDiv);
        
        // Scroll to bottom
        conversationDisplay.scrollTop = conversationDisplay.scrollHeight;

        // Tell screen readers the answer is complete (the conversation itself is
        // not a live region). A redrawn answer was already heard, so it is not repeated.
        if (role === 'assistant' && !opts.restored) {
            announce(answerAnnouncement(messageContent.textContent, result, queries));
        }
        return shownTime;
    }

    // Copy answer: the answer text only, as plain text. It leaves out the
    // table, chart, SQL, and timestamp. Result goes to the live region.
    function buildCopyAnswerControl(answerText, question) {
        const row = document.createElement('div');
        row.className = 'message-actions';

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'msg-action-btn copy-answer-btn';
        button.textContent = 'Copy answer';
        button.setAttribute('aria-label', actionLabel('Copy answer', question));
        button.addEventListener('click', function() {
            copyText(answerToPlainText(answerText)).then(function(ok) {
                announce(ok ? 'Answer copied to the clipboard.' : 'Copy is not available in this browser.');
                button.textContent = ok ? 'Copied' : 'Copy failed';
                setTimeout(function() { button.textContent = 'Copy answer'; }, 1500);
            });
        });
        row.appendChild(button);
        return row;
    }

    // Rerun: ask this earlier question once more. Disabled while a request or a
    // clear is running, like Send, so one click cannot become two requests.
    function buildRerunControl(question) {
        const row = document.createElement('div');
        row.className = 'message-actions';

        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'msg-action-btn rerun-btn';
        button.textContent = 'Rerun';
        button.setAttribute('aria-label', actionLabel('Rerun question', question));
        button.disabled = requestInProgress || clearingConversation;
        button.addEventListener('click', function() {
            rerunQuestion(question);
        });
        row.appendChild(button);
        return row;
    }

    /**
     * Build a collapsed "View SQL" disclosure widget for the given queries array.
     * Each entry: {table, sql, parameters, row_count}
     * The widget is closed by default; clicking the toggle opens/closes it.
     */
    function buildSqlToggle(queries) {
        const wrapper = document.createElement('div');
        wrapper.className = 'sql-toggle-wrapper';

        const toggle = document.createElement('button');
        toggle.className = 'sql-toggle-btn';
        toggle.setAttribute('aria-expanded', 'false');
        toggle.type = 'button';
        toggle.innerHTML =
            '<svg class="sql-toggle-icon" aria-hidden="true" focusable="false" width="12" height="12" viewBox="0 0 24 24" ' +
            'fill="none" stroke="currentColor" stroke-width="2.5" ' +
            'stroke-linecap="round" stroke-linejoin="round">' +
            '<polyline points="9 18 15 12 9 6"></polyline></svg>' +
            ' View SQL';

        const body = document.createElement('div');
        body.className = 'sql-toggle-body';
        body.style.display = 'none';

        queries.forEach(function(q, idx) {
            const block = document.createElement('div');
            block.className = 'sql-block';

            // Table + row count header
            const header = document.createElement('div');
            header.className = 'sql-block-header';
            header.textContent = q.table + ' \u2014 ' + q.row_count + ' row' + (q.row_count !== 1 ? 's' : '');
            block.appendChild(header);

            // SQL pre with copy button
            const preWrap = document.createElement('div');
            preWrap.className = 'sql-pre-wrap';

            const pre = document.createElement('pre');
            pre.className = 'sql-pre';
            pre.textContent = q.sql;
            preWrap.appendChild(pre);

            const copyBtn = document.createElement('button');
            copyBtn.className = 'sql-copy-btn';
            copyBtn.type = 'button';
            copyBtn.title = 'Copy SQL';
            // Icon-only button: the label is its accessible name
            copyBtn.setAttribute('aria-label', 'Copy SQL');
            copyBtn.innerHTML =
                '<svg aria-hidden="true" focusable="false" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
                'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>' +
                '<path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>' +
                '</svg>';
            copyBtn.addEventListener('click', function() {
                navigator.clipboard.writeText(q.sql).then(function() {
                    copyBtn.title = 'Copied!';
                    copyBtn.setAttribute('aria-label', 'SQL copied');
                    announce('SQL copied to the clipboard.');
                    setTimeout(function() {
                        copyBtn.title = 'Copy SQL';
                        copyBtn.setAttribute('aria-label', 'Copy SQL');
                    }, 1500);
                }).catch(function() {
                    // Fallback for browsers without clipboard API
                    const ta = document.createElement('textarea');
                    ta.value = q.sql;
                    document.body.appendChild(ta);
                    ta.select();
                    document.execCommand('copy');
                    document.body.removeChild(ta);
                });
            });
            preWrap.appendChild(copyBtn);
            block.appendChild(preWrap);

            // Parameters line (only when non-empty)
            if (Array.isArray(q.parameters) && q.parameters.length > 0) {
                const params = document.createElement('div');
                params.className = 'sql-params';
                params.textContent = 'Parameters: ' + q.parameters.join(', ');
                block.appendChild(params);
            }

            body.appendChild(block);
        });

        toggle.addEventListener('click', function() {
            const open = body.style.display !== 'none';
            body.style.display = open ? 'none' : 'block';
            toggle.setAttribute('aria-expanded', String(!open));
            toggle.querySelector('.sql-toggle-icon').style.transform = open ? '' : 'rotate(90deg)';
        });

        wrapper.appendChild(toggle);
        wrapper.appendChild(body);
        return wrapper;
    }


    // -----------------------------------------------------------------------
    // Chart classification and inline SVG rendering
    // All data comes from result.rows — nothing from the model's answer text.
    // -----------------------------------------------------------------------

    /**
     * Determine whether result is chartable and what chart type to use.
     * Returns {type, labelCol, valueCol} or null.
     *
     * Rules (applied in order):
     *   1. date/month bucket col + numeric col → "line"
     *   2. categorical text col + numeric col → "bar"
     *   3. otherwise → null (no chart)
     *
     * A column is "date-like" if its name contains date/month/year/period/week/day
     * OR if the first non-null value looks like an ISO date (YYYY-MM... or YYYY-01-01...).
     * A column is "numeric" if the first non-null value is a JS number (not a string).
     */
    function classifyChart(result) {
        if (!result || !Array.isArray(result.columns) || !Array.isArray(result.rows)) return null;
        if (result.rows.length === 0) return null;
        var cols = result.columns;
        if (cols.length < 2) return null;

        // Find first non-null value for each column
        function firstVal(col) {
            for (var i = 0; i < result.rows.length; i++) {
                var v = result.rows[i][col];
                if (v !== null && v !== undefined && v !== '') return v;
            }
            return null;
        }

        function isDateLike(col) {
            var nameLower = col.toLowerCase();
            if (/date|month|year|period|week|day/.test(nameLower)) return true;
            var v = firstVal(col);
            if (typeof v === 'string' && /^\d{4}-\d{2}/.test(v)) return true;
            return false;
        }

        function isNumeric(col) {
            var v = firstVal(col);
            return typeof v === 'number';
        }

        // Try date+numeric pair
        for (var i = 0; i < cols.length; i++) {
            if (isDateLike(cols[i])) {
                for (var j = 0; j < cols.length; j++) {
                    if (j !== i && isNumeric(cols[j])) {
                        return {type: 'line', labelCol: cols[i], valueCol: cols[j]};
                    }
                }
            }
        }

        // Try categorical+numeric pair (first categorical col, first numeric col)
        var catCol = null, numCol = null;
        for (var i = 0; i < cols.length; i++) {
            var v = firstVal(cols[i]);
            if (typeof v === 'string' && !isDateLike(cols[i]) && catCol === null) catCol = cols[i];
            if (isNumeric(cols[i]) && numCol === null) numCol = cols[i];
        }
        if (catCol && numCol) {
            return {type: 'bar', labelCol: catCol, valueCol: numCol};
        }

        return null;
    }

    /**
     * Build the chart container element (visible by default).
     * The View SQL toggle is no longer inlined here. addMessageToDisplay
     * appends it after the table so the order is text, chart, table, SQL.
     */
    function buildChart(result, spec) {
        var wrapper = document.createElement('div');
        wrapper.className = 'chart-wrapper';

        // Title row
        var titleRow = document.createElement('div');
        titleRow.className = 'chart-title-row';
        var titleSpan = document.createElement('span');
        titleSpan.className = 'chart-title';
        var title = chartTitle(spec.valueCol, spec.labelCol);
        titleSpan.textContent = title;
        titleRow.appendChild(titleSpan);
        wrapper.appendChild(titleRow);

        // The chart scrolls inside its own box on narrow screens, so keep it reachable by keyboard.
        wrapper.setAttribute('tabindex', '0');
        wrapper.setAttribute('role', 'group');
        wrapper.setAttribute('aria-label', 'Chart: ' + title);

        // Build the SVG chart. A builder returns {svg, desc, info, values}.
        var built = spec.type === 'line'
            ? buildLineChart(result, spec)
            : buildBarChart(result, spec);
        built.info.totalRows = result.rows.length;
        if (built.svg) {
            var id = 'chart-' + (++chartSeq);
            annotateSvg(built.svg, id, title, built.desc);
            wrapper.appendChild(built.svg);
        }

        // Compact values line (line charts): every point with its exact value, as text
        if (built.values && built.values.length > 0) {
            var valuesEl = document.createElement('p');
            valuesEl.className = 'chart-values';
            var lead = document.createElement('span');
            lead.className = 'chart-values-lead';
            lead.textContent = 'Values: ';
            valuesEl.appendChild(lead);
            built.values.forEach(function(item, i) {
                var span = document.createElement('span');
                span.className = 'chart-value-item';
                span.textContent = item.label + ': ' + item.value + (i < built.values.length - 1 ? ';' : '');
                valuesEl.appendChild(span);
                if (i < built.values.length - 1) valuesEl.appendChild(document.createTextNode(' '));
            });
            wrapper.appendChild(valuesEl);
        }

        var caption = document.createElement('p');
        caption.className = 'chart-caption';
        caption.textContent = chartCaption(built.info);
        wrapper.appendChild(caption);

        return wrapper;
    }

    /** Make the SVG a described image: role img, a title element, and a desc that points to the table. */
    function annotateSvg(svg, id, title, desc) {
        var ns = 'http://www.w3.org/2000/svg';
        var titleEl = document.createElementNS(ns, 'title');
        titleEl.setAttribute('id', id + '-title');
        titleEl.textContent = title;
        var descEl = document.createElementNS(ns, 'desc');
        descEl.setAttribute('id', id + '-desc');
        descEl.textContent = desc;
        svg.insertBefore(descEl, svg.firstChild);
        svg.insertBefore(titleEl, svg.firstChild);
        svg.setAttribute('role', 'img');
        svg.setAttribute('aria-labelledby', id + '-title ' + id + '-desc');
        svg.setAttribute('focusable', 'false');
    }

    /** Format a number for axis ticks (compact notation for large values). Value labels use formatNumber instead. */
    function fmtNum(n) {
        if (n === null || n === undefined) return '';
        if (Math.abs(n) >= 1e6) return (n / 1e6).toFixed(1) + 'M';
        if (Math.abs(n) >= 1e3) return (n / 1e3).toFixed(1) + 'K';
        return String(n);
    }

    /**
     * Create an SVG element drawn at its natural size, so axis text renders at
     * its stated size in CSS pixels. The chart wrapper scrolls when it is narrower.
     */
    function makeSvg(w, h) {
        var el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        el.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        el.setAttribute('width', w);
        el.setAttribute('height', h);
        el.style.display = 'block';
        el.style.maxWidth = 'none';
        return el;
    }

    /** SVG text element helper. */
    function svgText(x, y, txt, cls) {
        var el = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        el.setAttribute('x', x);
        el.setAttribute('y', y);
        if (cls) el.setAttribute('class', cls);
        el.textContent = txt;
        return el;
    }

    function buildLineChart(result, spec) {
        var prepared = chartPairs(result.rows, spec.labelCol, spec.valueCol);
        var data = prepared.pairs.sort(function(a, b) { return a.label < b.label ? -1 : a.label > b.label ? 1 : 0; });
        var info = {type: 'line', otherCount: 0, shown: data.length, skipped: prepared.skipped};
        if (data.length === 0) return {svg: null, desc: '', info: info, values: []};

        var W = 560, H = 220;
        var PAD_L = 52, PAD_R = 32, PAD_T = 16, PAD_B = 52;
        var plotW = W - PAD_L - PAD_R;
        var plotH = H - PAD_T - PAD_B;

        var values = data.map(function(d) { return d.value; });
        var minV = Math.min.apply(null, values);
        var maxV = Math.max.apply(null, values);
        if (minV === maxV) { minV = 0; }

        function xPos(i) { return PAD_L + (data.length > 1 ? i / (data.length - 1) : 0.5) * plotW; }
        function yPos(v) { return PAD_T + plotH - ((v - minV) / (maxV - minV || 1)) * plotH; }

        var svg = makeSvg(W, H);

        // Y grid lines + labels (5 ticks)
        var TICKS = 5;
        for (var t = 0; t <= TICKS; t++) {
            var yv = minV + (maxV - minV) * t / TICKS;
            var ypx = yPos(yv);
            var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', PAD_L); line.setAttribute('x2', W - PAD_R);
            line.setAttribute('y1', ypx); line.setAttribute('y2', ypx);
            line.setAttribute('class', 'chart-grid');
            svg.appendChild(line);
            svg.appendChild(svgText(PAD_L - 4, ypx + 4, fmtNum(Math.round(yv)), 'chart-axis-label chart-axis-right'));
        }

        // X axis labels (show up to 6 evenly spaced, so 12 px text does not overlap)
        var XLABELS = Math.min(6, data.length);
        for (var i = 0; i < XLABELS; i++) {
            var idx = Math.round(i * (data.length - 1) / (XLABELS > 1 ? XLABELS - 1 : 1));
            var xpx = xPos(idx);
            var lbl = data[idx].label;
            if (lbl.length > 10) lbl = lbl.slice(0, 7) + '…';
            svg.appendChild(svgText(xpx, H - PAD_B + 18, lbl, 'chart-axis-label chart-axis-center'));
        }

        // Axis lines
        var axisX = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        axisX.setAttribute('x1', PAD_L); axisX.setAttribute('x2', W - PAD_R);
        axisX.setAttribute('y1', PAD_T + plotH); axisX.setAttribute('y2', PAD_T + plotH);
        axisX.setAttribute('class', 'chart-axis');
        svg.appendChild(axisX);

        // Polyline
        var pts = data.map(function(d, i) { return xPos(i) + ',' + yPos(d.value); }).join(' ');
        var poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        poly.setAttribute('points', pts);
        poly.setAttribute('class', 'chart-line');
        svg.appendChild(poly);

        // Dots
        data.forEach(function(d, i) {
            var circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
            circle.setAttribute('cx', xPos(i));
            circle.setAttribute('cy', yPos(d.value));
            circle.setAttribute('r', data.length <= 24 ? 3 : 2);
            circle.setAttribute('class', 'chart-dot');
            svg.appendChild(circle);
        });

        // Axis column name label (plain language, raw name as fallback)
        svg.appendChild(svgText(PAD_L + plotW / 2, H - 6, columnLabel(spec.labelCol), 'chart-col-label chart-axis-center'));

        return {
            svg: svg,
            desc: 'Line chart of ' + columnLabel(spec.valueCol) + ' with ' + formatNumber(data.length)
                + (data.length === 1 ? ' point' : ' points') + '. Exact values are listed under the chart and in the table below it.',
            info: info,
            values: lineValueItems(data)
        };
    }

    function buildBarChart(result, spec) {
        var prepared = chartPairs(result.rows, spec.labelCol, spec.valueCol);
        var grouped = groupSmallCategories(prepared.pairs, CHART_MAX_BARS);
        var data = grouped.rows;
        var info = {type: 'bar', otherCount: grouped.otherCount, shown: CHART_MAX_BARS, skipped: prepared.skipped};
        if (data.length === 0) return {svg: null, desc: '', info: info, values: []};

        var valueTexts = data.map(function(d) { return formatNumber(d.value); });
        var maxLen = valueTexts.reduce(function(m, s) { return Math.max(m, s.length); }, 0);

        var BAR_H = 22, BAR_GAP = 6;
        var PAD_L = 118, PAD_R = Math.max(60, Math.ceil(maxLen * 7.4) + 12), PAD_T = 12, PAD_B = 26;
        var W = 560;
        var H = PAD_T + data.length * (BAR_H + BAR_GAP) + PAD_B;
        var plotW = W - PAD_L - PAD_R;

        var maxV = Math.max.apply(null, data.map(function(d) { return d.value; }));

        var svg = makeSvg(W, H);

        data.forEach(function(d, i) {
            var y = PAD_T + i * (BAR_H + BAR_GAP);
            var barW = maxV > 0 ? (d.value / maxV) * plotW : 0;

            // Bar
            var rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', PAD_L);
            rect.setAttribute('y', y);
            rect.setAttribute('width', Math.max(barW, 1));
            rect.setAttribute('height', BAR_H);
            rect.setAttribute('class', 'chart-bar');
            svg.appendChild(rect);

            // Category label (left)
            var lbl = d.label.length > 14 ? d.label.slice(0, 12) + '…' : d.label;
            svg.appendChild(svgText(PAD_L - 6, y + BAR_H / 2 + 4, lbl, 'chart-axis-label chart-axis-right'));

            // Exact value label (right of bar), with thousands separators
            svg.appendChild(svgText(PAD_L + Math.max(barW, 1) + 6, y + BAR_H / 2 + 4, valueTexts[i], 'chart-bar-value'));
        });

        // Value column label (bottom right, plain language with raw name as fallback)
        svg.appendChild(svgText(W - 8, H - 6, columnLabel(spec.valueCol), 'chart-col-label chart-axis-right'));

        return {
            svg: svg,
            desc: 'Bar chart of ' + columnLabel(spec.valueCol) + ' with ' + formatNumber(data.length)
                + (data.length === 1 ? ' bar' : ' bars') + '. Each bar is labeled with its exact value. The table below this chart lists every row.',
            info: info,
            values: []
        };
    }

    // One human sentence in the conversation. With a question, it also keeps
    // that question in the field (when the field is empty) and offers Retry.
    // Error text is never animated.
    function displayError(sentence, retryMessage) {
        const errorDiv = document.createElement('div');
        errorDiv.className = 'message error-message';

        const errorContent = document.createElement('div');
        errorContent.className = 'message-content';

        const errorText = document.createElement('p');
        errorText.className = 'error-text';
        errorText.setAttribute('role', 'alert');
        errorText.textContent = sentence;
        errorContent.appendChild(errorText);

        if (retryMessage) {
            const retryButton = document.createElement('button');
            retryButton.type = 'button';
            retryButton.className = 'retry-btn';
            retryButton.textContent = 'Retry';
            retryButton.addEventListener('click', function() {
                if (requestInProgress) {
                    return;
                }
                retryButton.disabled = true;
                if (errorDiv.parentNode) {
                    errorDiv.parentNode.removeChild(errorDiv);
                }
                retryQuestion(retryMessage);
            });
            errorContent.appendChild(retryButton);

            // Preserve the typed question without overwriting newer text
            if (!messageInput.value) {
                messageInput.value = retryMessage;
                resizeMessageInput();
            }
        }

        errorDiv.appendChild(errorContent);
        conversationDisplay.appendChild(errorDiv);

        // Scroll to bottom
        conversationDisplay.scrollTop = conversationDisplay.scrollHeight;
    }

    // Only the newest error keeps a Retry control
    function removeRetryButtons() {
        document.querySelectorAll('.retry-btn').forEach(function(btn) {
            if (btn.parentNode) {
                btn.parentNode.removeChild(btn);
            }
        });
    }

    // While a request or a clear is running, every control that could start
    // another one is disabled: the field, Send, example cards, New conversation,
    // and the Rerun buttons. Copy answer stays available.
    function setFormEnabled(enabled) {
        messageInput.disabled = !enabled;
        sendButton.disabled = !enabled;
        document.querySelectorAll('.example-card, .rerun-btn').forEach(function(card) {
            card.disabled = !enabled;
        });
        if (newConversationButton) {
            newConversationButton.disabled = !enabled;
        }
    }

    // One loading indicator (#loading). After WAKING_DELAY_MS it also writes
    // one plain line saying the database may be waking.
    function showLoading(show) {
        clearTimeout(wakingTimer);
        wakingTimer = null;
        loadingNote.textContent = '';
        loadingIndicator.hidden = !show;
        if (show) {
            wakingTimer = setTimeout(function() {
                loadingNote.textContent = WAKING_NOTE;
            }, WAKING_DELAY_MS);
        }
    }

    // One plain line next to the New conversation button. Failures use role
    // "alert", other lines use "status". The role is set before the text so
    // screen readers pick up the right one. Never animated.
    function showNotice(text, isError) {
        if (!conversationNotice) {
            return;
        }
        conversationNotice.setAttribute('role', isError ? 'alert' : 'status');
        conversationNotice.className = 'conversation-notice' + (isError ? ' conversation-notice--error' : '');
        conversationNotice.textContent = text || '';
        conversationNotice.hidden = !text;
    }

    // Rebuild each saved exchange through addMessageToDisplay, the same render
    // path as a live answer. An exchange that cannot be drawn is skipped whole.
    // Returns how many exchanges were restored.
    function restoreConversation(stored) {
        let restored = 0;
        stored.entries.forEach(function(entry) {
            const before = conversationDisplay.childElementCount;
            try {
                addMessageToDisplay('user', entry.question, null, null, {
                    restored: true, time: entry.askedAt || entry.time
                });
                addMessageToDisplay('assistant', entry.answer, entry.queries, entry.result, {
                    restored: true, question: entry.question, time: entry.time
                });
                restored++;
            } catch (err) {
                console.error('Could not restore a saved answer:', err);
                while (conversationDisplay.childElementCount > before) {
                    conversationDisplay.removeChild(conversationDisplay.lastElementChild);
                }
            }
        });
        if (restored === 0 && stored.entries.length > 0) {
            // Nothing could be drawn, so do not keep a copy that cannot be shown
            clearStoredConversation();
        }
        conversationDisplay.scrollTop = conversationDisplay.scrollHeight;
        return restored;
    }

    // The history route returns only message text, never rows or queries, so it
    // cannot rebuild answers. It is used only to ask whether the server session
    // is still there. If it has ended (no session, a different session, or no
    // messages), the saved copy no longer matches anything the server knows, so
    // it is cleared with a plain notice. If the check cannot be made (sign-in
    // needed, server error, offline), the saved copy stays.
    function verifyRestoredSession(stored, count) {
        if (!count) {
            return;
        }
        fetch('/api/session/history', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            }
        })
        .then(function(response) {
            return response.json().then(
                function(data) { return historyVerdict(response.status, data, stored); },
                function() { return historyVerdict(response.status, null, stored); }
            );
        })
        .then(function(verdict) {
            // Never wipe the screen under a user who has already asked something
            if (verdict !== 'ended' || sessionTouched || requestInProgress) {
                return;
            }
            conversationDisplay.innerHTML = '';
            clearStoredConversation();
            showNotice(SESSION_ENDED_NOTICE, false);
        })
        .catch(function(error) {
            console.debug('Session history check:', error.message);
        });
    }

    // New conversation: one confirmation when answers exist, then the server
    // session is cleared first. Only when the server confirms (or has no
    // session to clear) are the display and the saved copy cleared too, so the
    // three never end up half cleared. If the server clear fails, nothing is
    // changed and the page says so.
    function newConversation() {
        if (requestInProgress || clearingConversation) {
            return;
        }
        const hasAnswers = conversationDisplay.querySelector('.assistant-message') !== null;
        if (hasAnswers && !window.confirm(NEW_CONVERSATION_CONFIRM)) {
            return;
        }
        sessionTouched = true;
        clearingConversation = true;
        showNotice('');
        setFormEnabled(false);

        fetch('/api/session/clear', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        })
        .then(function(response) {
            return clearOutcome(response.status);
        }, function() {
            return 'failed';
        })
        .then(function(outcome) {
            if (outcome === 'login') {
                // Same redirect the page always used for 401. Nothing was cleared.
                window.location.href = '/login';
                return outcome;
            }
            if (outcome === 'failed') {
                showNotice(CLEAR_FAILED_NOTICE, true);
                return outcome;
            }
            conversationDisplay.innerHTML = '';
            clearStoredConversation();
            announce('Started a new conversation.');
            return outcome;
        })
        .then(function(outcome) {
            clearingConversation = false;
            setFormEnabled(true);
            if (outcome === 'failed' && newConversationButton) {
                newConversationButton.focus();
            } else if (outcome !== 'login') {
                messageInput.focus();
            }
        });
    }

    // Logout button handler
    const logoutButton = document.getElementById('logout-button');
    if (logoutButton) {
        logoutButton.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Clear local conversation display and the saved copy, so the next
            // person signing in on this tab never sees it
            conversationDisplay.innerHTML = '';
            clearStoredConversation();
            
            // Redirect to logout endpoint
            window.location.href = '/logout';
        });
    }

    // Check session expiration periodically (every 5 minutes)
    setInterval(checkSessionExpiration, 5 * 60 * 1000);

    function checkSessionExpiration() {
        // Make a lightweight request to check if session is still valid
        fetch('/api/user', {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
            }
        })
        .then(response => {
            // Handle 401 Unauthorized - session expired
            if (response.status === 401) {
                // Keep any typed question for after sign-in, then show a message before redirecting
                savePendingQuestion(messageInput.value);
                displayError('Your session has expired. Redirecting to login...');
                setTimeout(() => {
                    window.location.href = '/login';
                }, 2000);
            }
        })
        .catch(error => {
            console.debug('Session check error:', error.message);
        });
    }

    // Put back a question saved before a 401 sign-in. Reading it removes it,
    // so it appears once. It is not sent: the user presses Send.
    const restoredQuestion = restorePendingQuestion();
    if (restoredQuestion && !messageInput.value) {
        messageInput.value = restoredQuestion;
        resizeMessageInput();
    }

    // Focus on input when page loads
    messageInput.focus();
});
