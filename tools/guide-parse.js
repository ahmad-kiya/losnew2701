/* =============================================================================
 * GUIDE — PARSERS (plain functions, no file or DOM access)
 * -----------------------------------------------------------------------------
 * Used by tools/build-guide.js to turn the project's own documents into the
 * data shown by the Project Guide (../0-Guide). Kept separate so the rules can
 * be unit tested (tests/guide-parse.test.js).
 *
 *   parseProgress(md)        PROGRESS.md → [{ n, title, date, html, summary, ids, modules, screens }]
 *   parseGaps(md)            docs/gaps.md → { coverage, beyond, notBuilt, decisions, sf, oq, actions, history }
 *   mdToHtml(md, opts)       small Markdown → HTML (headings, lists, tables, bold, code, links)
 *   parseTable(lines)        Markdown table lines → [{ header: cell }]
 *   extractLiteral(src, m)   the [...] / {...} literal that follows marker m in a JS source
 *   expandIds(text)          "SF-04…06, OQ-29" → ["SF-04","SF-05","SF-06","OQ-29"]
 *   inferModules(title, body)
 * ========================================================================== */
"use strict";

/* ------------------------------------------------------------ Modules */
// Order matters: the first match in the title wins the "primary" slot.
var MODULES = [
  { id: "lead", label: "Lead", re: /\blead\b|leads\b|dedupe|loan simulator|calculate emi|re-initiate|contact no/i },
  { id: "application", label: "Application & workflow", re: /application|preliminary|verification|credit assessment|offering|disburs|inbox|overview|workflow|customer 360|personal info|basic details|stage/i },
  { id: "dashboard", label: "Dashboard", re: /dashboard/i },
  { id: "reports", label: "Reports", re: /reports?|MIS|audit trail/i },
  { id: "masters", label: "Masters", re: /\bproduct\b|sub product|scheme|master/i },
  { id: "ui", label: "UI & preferences", re: /spacing|theme|preference|density|icon|panel|login|back to top|header|section (menu|list|nav)|searchable select|lookup|photo|colour/i },
  { id: "process", label: "Process & docs", re: /development process|gaps register|claude\.md|project guide/i }
];

function inferModules(title, body) {
  var found = MODULES.filter(function (m) { return m.re.test(title); }).map(function (m) { return m.id; });
  if (found.length) return found;
  // No hint in the title: take the two modules the body mentions most
  var scored = MODULES.map(function (m) {
    var g = new RegExp(m.re.source, "gi");
    return { id: m.id, n: (String(body).match(g) || []).length };
  }).filter(function (x) { return x.n > 0; }).sort(function (a, b) { return b.n - a.n; });
  return scored.slice(0, 2).map(function (x) { return x.id; });
}

/* ---------------------------------------------------------------- IDs */
function pad(n) { return (n < 10 ? "0" : "") + n; }

function expandIds(text) {
  var out = [];
  var add = function (id) { if (out.indexOf(id) < 0) out.push(id); };
  var re = /\b(SF|OQ)-(\d{2})(?:\s*(?:…|\.\.\.|–)\s*(?:(?:SF|OQ)-)?(\d{2})\b)?/g, m;
  while ((m = re.exec(String(text)))) {
    var a = +m[2], b = m[3] ? +m[3] : a;
    if (b < a || b - a > 50) b = a;
    for (var i = a; i <= b; i++) add(m[1] + "-" + pad(i));
  }
  return out.sort();
}

/* ------------------------------------------------------------- Tables */
function splitRow(line) {
  var s = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  var cells = [], cur = "", code = false;
  for (var i = 0; i < s.length; i++) {
    var c = s[i];
    if (c === "`") code = !code;
    if (c === "|" && !code && s[i - 1] !== "\\") { cells.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  cells.push(cur.trim());
  return cells;
}

function isTableSep(line) { return /^\s*\|?\s*:?-{2,}/.test(line) && /^[\s|:-]+$/.test(line); }

function parseTable(lines) {
  var rows = lines.filter(function (l) { return /^\s*\|/.test(l); });
  if (rows.length < 2) return [];
  var head = splitRow(rows[0]);
  return rows.slice(isTableSep(rows[1]) ? 2 : 1).map(function (l) {
    var cells = splitRow(l), o = {};
    head.forEach(function (h, i) { o[h] = cells[i] == null ? "" : cells[i]; });
    return o;
  });
}

/* ----------------------------------------------------------- Markdown */
function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// opts.link(url) → rewritten href (or null to drop the link)
// opts.viewHref(name) → href for a prototype view mentioned in `code` (or null)
function inline(text, opts) {
  opts = opts || {};
  var codes = [];
  var s = String(text).replace(/`([^`]+)`/g, function (_, c) {
    var href = opts.viewHref ? opts.viewHref(c) : null;
    var html = "<code>" + esc(c) + "</code>";
    codes.push(href ? '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + html + "</a>" : html);
    return "\u0000" + (codes.length - 1) + "\u0000";
  });
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_, label, url) {
    var href = opts.link ? opts.link(url.replace(/&amp;/g, "&")) : url;
    return href ? '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + label + "</a>" : label;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/(^|[\s(])_([^_]+)_(?=[\s).,]|$)/g, "$1<em>$2</em>");
  s = s.replace(/\[ \]/g, "☐").replace(/\[x\]/gi, "☑");
  return s.replace(/\u0000(\d+)\u0000/g, function (_, i) { return codes[+i]; });
}

function plain(text) {
  return String(text)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ").trim();
}

function mdToHtml(md, opts) {
  var lines = String(md).replace(/\r/g, "").split("\n");
  var out = [], para = [], stack = []; // stack of { indent, tag }

  function flushPara() {
    if (para.length) { out.push("<p>" + inline(para.join(" "), opts) + "</p>"); para = []; }
  }
  function closeLists(toIndent) {
    while (stack.length && stack[stack.length - 1].indent > toIndent) {
      out.push("</li></" + stack.pop().tag + ">");
    }
  }

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (!line.trim()) { flushPara(); continue; }
    if (/^\s*---+\s*$/.test(line)) { flushPara(); closeLists(-1); continue; }

    var h = /^(#{1,6})\s+(.*)$/.exec(line);
    if (h) {
      flushPara(); closeLists(-1);
      var lvl = Math.min(6, h[1].length + 2);
      out.push("<h" + lvl + ">" + inline(h[2], opts) + "</h" + lvl + ">");
      continue;
    }

    if (/^\s*\|/.test(line)) {
      flushPara(); closeLists(-1);
      var block = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) block.push(lines[i++]);
      i--;
      var head = splitRow(block[0]);
      var body = block.slice(block[1] && isTableSep(block[1]) ? 2 : 1);
      out.push('<div class="table-responsive"><table class="table table-sm table-bordered align-top"><thead><tr>' +
        head.map(function (c) { return "<th>" + inline(c, opts) + "</th>"; }).join("") + "</tr></thead><tbody>" +
        body.map(function (r) {
          return "<tr>" + splitRow(r).map(function (c) { return "<td>" + inline(c, opts) + "</td>"; }).join("") + "</tr>";
        }).join("") + "</tbody></table></div>");
      continue;
    }

    var li = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (li) {
      flushPara();
      var indent = li[1].length, tag = /\d/.test(li[2]) ? "ol" : "ul";
      closeLists(indent);
      var top = stack[stack.length - 1];
      if (!top || top.indent < indent) {
        out.push("<" + tag + ">");
        stack.push({ indent: indent, tag: tag });
      } else {
        out.push("</li>");
      }
      out.push("<li>" + inline(li[3], opts));
      continue;
    }

    // Indented continuation of a list item
    if (stack.length && /^\s+\S/.test(line)) { out.push(" " + inline(line.trim(), opts)); continue; }

    closeLists(-1);
    para.push(line.trim());
  }
  flushPara();
  closeLists(-1);
  return out.join("");
}

/* ----------------------------------------------------------- Sections */
// Splits Markdown into level-2 sections: [{ heading, body }]
function sections(md, level) {
  var marker = new RegExp("^" + "#".repeat(level || 2) + "\\s+(.*)$");
  var out = [], cur = null;
  String(md).replace(/\r/g, "").split("\n").forEach(function (line) {
    var m = marker.exec(line);
    if (m) { cur = { heading: m[1].trim(), body: [] }; out.push(cur); return; }
    if (cur) cur.body.push(line);
  });
  return out.map(function (s) { return { heading: s.heading, body: s.body.join("\n").trim() }; });
}

// Short summary, one item per top-level bullet: { lead, text }.
//   "- **Sync:** dragging a slider …" → { lead: "Sync", text: "dragging a slider …" }
//   "- **Sliders** in the panel …"     → { lead: "", text: "Sliders in the panel …" }
// With no bullets: the first sentence of the body.
function summarize(body, max) {
  max = max || 6;
  var items = [];
  String(body).split("\n").forEach(function (l) {
    var m = /^[-*]\s+(.*)$/.exec(l);
    if (!m) return;
    var b = /^\*\*([^*]+?):\*\*\s*(.*)$/.exec(m[1]) || /^\*\*([^*]+?)\*\*:\s*(.*)$/.exec(m[1]);
    if (b) items.push({ lead: plain(b[1]), text: clip(plain(b[2]), 100) });
    else items.push({ lead: "", text: clip(plain(m[1]), 110) });
  });
  if (!items.length) {
    var first = plain(String(body).split(/\n\s*\n/)[0] || "");
    if (first) items.push({ lead: "", text: clip(first.split(/(?<=\.)\s/)[0], 160) });
  }
  return items.slice(0, max);
}

function clip(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; }

function mentionedViews(text, known) {
  var out = [];
  (String(text).match(/[\w-]+\.html/g) || []).forEach(function (f) {
    if ((!known || known.indexOf(f) >= 0) && out.indexOf(f) < 0) out.push(f);
  });
  return out;
}

function parseProgress(md, opts) {
  opts = opts || {};
  return sections(md, 2).map(function (s) {
    var m = /^(\d+)\.\s+(.*)$/.exec(s.heading);
    if (!m) return null;
    var title = m[2], date = null;
    var d = /\s*\((\d{4}-\d{2}-\d{2})\)\s*$/.exec(title);
    if (d) { date = d[1]; title = title.slice(0, d.index); }
    return {
      n: +m[1],
      title: plain(title),
      date: date,
      summary: summarize(s.body),
      ids: expandIds(title + "\n" + s.body),
      modules: inferModules(title, s.body),
      screens: mentionedViews(title + "\n" + s.body, opts.views),
      html: mdToHtml(s.body, opts.md)
    };
  }).filter(Boolean);
}

/* --------------------------------------------------------------- Gaps */
function parseGaps(md, opts) {
  opts = opts || {};
  var top = sections(md, 2);
  var find = function (re) { return (top.filter(function (s) { return re.test(s.heading); })[0] || { body: "" }).body; };
  var lines = function (s) { return s.split("\n"); };

  var register = find(/^7\./);
  var sub = sections(register, 3);
  var sfBody = (sub.filter(function (s) { return /^7\.1/.test(s.heading); })[0] || { body: "" }).body;
  var oqBody = (sub.filter(function (s) { return /^7\.2/.test(s.heading); })[0] || { body: "" }).body;
  var actBody = (sub.filter(function (s) { return /^7\.3/.test(s.heading); })[0] || { body: "" }).body;

  // OQ tables are grouped under bold lines: **Lead (BRD §13)**
  var oq = [], group = "", block = [];
  var flush = function () {
    parseTable(block).forEach(function (r) { r.group = group; oq.push(r); });
    block = [];
  };
  lines(oqBody).forEach(function (l) {
    var g = /^\*\*(.+)\*\*\s*$/.exec(l.trim());
    if (g) { flush(); group = g[1]; return; }
    if (/^\s*\|/.test(l)) block.push(l); else if (block.length) flush();
  });
  flush();

  var md2 = opts.md;
  var cellHtml = function (rows) {
    return rows.map(function (r) {
      var o = {};
      Object.keys(r).forEach(function (k) { o[k] = k === "group" ? r[k] : inline(r[k], md2); });
      return o;
    });
  };

  return {
    coverage: cellHtml(parseTable(lines(find(/^3\./)))),
    beyond: cellHtml(parseTable(lines(find(/^4\./)))),
    notBuilt: cellHtml(parseTable(lines(find(/^5\./)))),
    decisions: cellHtml(parseTable(lines(find(/^6\./)))),
    sf: parseTable(lines(sfBody)).map(function (r) {
      return { id: plain(r.ID), feature: inline(r.Feature, md2), text: plain(r.Feature), segment: plain(r.Segment),
        ref: plain(r.Ref), order: plain(r["Build order"]), status: plain(r.Status), notes: inline(r.Notes, md2) };
    }),
    oq: oq.map(function (r) {
      return { id: plain(r.ID), group: r.group, question: inline(r.Question, md2), text: plain(r.Question),
        builtAs: inline(r["Built as now"], md2), segment: plain(r.Segment), ref: plain(r.Ref), status: plain(r.Status) };
    }),
    actions: lines(actBody).map(function (l) {
      var m = /^\s*[-*]\s+\[( |x)\]\s+(.*)$/i.exec(l);
      return m ? { done: m[1].toLowerCase() === "x", html: inline(m[2], md2) } : null;
    }).filter(Boolean),
    history: lines(find(/^8\./)).map(function (l) {
      var m = /^\s*[-*]\s+(\d{4}-\d{2}-\d{2}):\s*(.*)$/.exec(l);
      return m ? { date: m[1], html: inline(m[2], md2), ids: expandIds(m[2]) } : null;
    }).filter(Boolean)
  };
}

/* --------------------------------------------------- JS literal reader */
// Returns the source text of the array / object literal after `marker`.
function extractLiteral(src, marker) {
  var at = src.indexOf(marker);
  if (at < 0) return null;
  var i = at + marker.length;
  while (i < src.length && src[i] !== "[" && src[i] !== "{") i++;
  var open = src[i], close = open === "[" ? "]" : "}", depth = 0, quote = null;
  for (var j = i; j < src.length; j++) {
    var c = src[j];
    if (quote) {
      if (c === "\\") { j++; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === "/" && src[j + 1] === "/") { j = src.indexOf("\n", j); if (j < 0) break; continue; }
    if (c === "[" || c === "{") depth++;
    else if (c === "]" || c === "}") { depth--; if (depth === 0 && c === close) return src.slice(i, j + 1); }
  }
  return null;
}

module.exports = {
  MODULES: MODULES,
  inferModules: inferModules,
  expandIds: expandIds,
  parseTable: parseTable,
  mdToHtml: mdToHtml,
  inline: inline,
  plain: plain,
  summarize: summarize,
  parseProgress: parseProgress,
  parseGaps: parseGaps,
  extractLiteral: extractLiteral
};
