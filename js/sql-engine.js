/* =====================================================================
   FILE: js/sql-engine.js
   PURPOSE (beginner summary):
     A small SQL engine for the SQL Lab. It understands the part of BigQuery
     SQL that Chapter 5 teaches and runs it on the practice data
     (js/sql-data.js), inside the browser. Nothing is sent to Google.
   SUPPORTS: SELECT [DISTINCT], FROM (tables, wildcards events_*, UNNEST,
     sub-queries, JOIN / LEFT JOIN / CROSS JOIN), WHERE, GROUP BY, HAVING,
     ORDER BY, LIMIT/OFFSET, WITH, UNION, CASE, CAST, _TABLE_SUFFIX and the
     functions listed in FUNCS and AGGS.
   NOT SUPPORTED: window functions (OVER), arrays built by you, writing data.
   HOW IT WORKS: text → tokens → tree (parse) → checked functions (compile)
     → rows (run). Names and types are checked BEFORE any row is read, so a
     wrong name gives an error even when no row matches, as in BigQuery.
   USE: FN.sql.run(text, db) → { cols:[{name,type}], rows:[[…]], stats } or
     throws FN.sql.SqlError { message, tip, line, col }.
   DEPENDENCIES: none (also runs in Node for tests/sql-lab-check.js).
   ===================================================================== */
(function (root) {
  "use strict";
  var FN = (root.FN = root.FN || {});

  function SqlError(message, pos, tip) { this.message = message; this.pos = pos; this.tip = tip || ""; }
  SqlError.prototype = Object.create(Error.prototype);
  function fail(message, node, tip) { throw new SqlError(message, node && node.pos !== undefined ? node.pos : node, tip); }

  /* ---------------- 1. tokens ---------------- */
  var RESERVED = {};
  "ALL AND AS ASC BETWEEN BY CASE CAST CROSS DESC DISTINCT ELSE END EXCEPT EXISTS FALSE FROM FULL GROUP HAVING IF IN INNER INTERSECT INTERVAL IS JOIN LEFT LIKE LIMIT NOT NULL ON OR ORDER OUTER OVER QUALIFY RIGHT SELECT THEN TRUE UNION UNNEST USING WHEN WHERE WINDOW WITH EXTRACT".split(" ").forEach(function (w) { RESERVED[w] = 1; });

  function tokenize(s) {
    var out = [], i = 0, m;
    var re = {
      space: /(?:\s+|--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)/y,
      num: /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y,
      word: /[A-Za-z_][A-Za-z0-9_]*/y,
      op: /<>|!=|<=|>=|\|\||[=<>+\-*\/().,;\[\]]/y
    };
    function at(k) { re[k].lastIndex = i; return (m = re[k].exec(s)); }
    while (i < s.length) {
      if (at("space")) { i += m[0].length; continue; }
      var c = s[i], start = i;
      var raw = /[rR]/.test(c) && /['"]/.test(s[i + 1] || "");
      if (raw) c = s[++i];
      if (c === "'" || c === '"') {
        var v = ""; i++;
        while (i < s.length && s[i] !== c) {
          if (s[i] === "\n") fail("Syntax error: Unclosed string literal", start, "A text value needs a quote at both ends: " + c + "purchase" + c + ".");
          if (s[i] === "\\" && !raw) { i++; v += ({ n: "\n", t: "\t" })[s[i]] || s[i]; } else v += s[i];
          i++;
        }
        if (i >= s.length) fail("Syntax error: Unclosed string literal", start, "A text value needs a quote at both ends: " + c + "purchase" + c + ".");
        i++; out.push({ k: "str", v: v, pos: start }); continue;
      }
      if (c === "`") {
        var e = s.indexOf("`", i + 1);
        if (e < 0) fail("Syntax error: Unclosed identifier literal", start, "The table address needs a backtick ` at both ends.");
        out.push({ k: "id", v: s.slice(i + 1, e), quoted: true, pos: start }); i = e + 1; continue;
      }
      if (at("num")) { out.push({ k: "num", v: +m[0], float: /[.eE]/.test(m[0]), pos: start }); i += m[0].length; continue; }
      if (at("word")) { out.push({ k: "id", v: m[0], up: m[0].toUpperCase(), pos: start }); i += m[0].length; continue; }
      if (at("op")) { out.push({ k: "op", v: m[0] === "<>" ? "!=" : m[0], pos: start }); i += m[0].length; continue; }
      fail('Syntax error: Illegal input character "' + c + '"', start, /[‘’“”]/.test(c) ? "That is a curly quote (often from copying slides or Word). Use a straight quote: '" : "");
    }
    out.push({ k: "end", v: "end of query", pos: s.length });
    return out;
  }

  /* ---------------- 2. parser ---------------- */
  function parse(text) {
    var toks = tokenize(text), p = 0;
    function t() { return toks[p]; }
    function kw(w, o) { var x = toks[p + (o || 0)]; return x.k === "id" && !x.quoted && x.up === w; }
    function op(v) { return t().k === "op" && t().v === v; }
    function eatKw(w) { if (kw(w)) { p++; return true; } return false; }
    function eatOp(v) { if (op(v)) { p++; return true; } return false; }
    function shown() { var x = t(); return x.k === "end" ? "end of query" : x.k === "str" ? 'string "' + x.v + '"' : x.k === "id" ? (x.up && RESERVED[x.up] ? "keyword " + x.up : 'identifier "' + x.v + '"') : x.k === "num" ? "number" : '"' + x.v + '"'; }
    function unexpected(want, tip) { fail("Syntax error: " + (want ? "Expected " + want + " but got " : "Unexpected ") + shown(), t(), tip); }
    function needKw(w, tip) { if (!eatKw(w)) unexpected("keyword " + w, tip); }
    function needOp(v, tip) { if (!eatOp(v)) unexpected('"' + v + '"', tip); }
    function isName() { return t().k === "id" && (t().quoted || !RESERVED[t().up]); }
    function name(what) { if (!isName()) unexpected(what || "a name"); return toks[p++].v; }
    function alias() { if (eatKw("AS")) return name("a name after AS"); return isName() ? name() : null; }
    function list(f) { var a = [f()]; while (eatOp(",")) a.push(f()); return a; }

    function query() {
      var q = { ctes: [], pos: t().pos };
      if (eatKw("WITH")) q.ctes = list(function () { var n = name("a name for the WITH step"); needKw("AS"); needOp("("); var x = query(); needOp(")"); return { name: n, q: x }; });
      q.body = operand();
      while (kw("UNION")) { p++; var all = eatKw("ALL"); if (!all && !eatKw("DISTINCT")) unexpected("keyword ALL or keyword DISTINCT"); q.body = { union: true, all: all, a: q.body, b: operand(), pos: q.pos }; }
      if (eatKw("ORDER")) { needKw("BY"); q.order = list(function () { var e = expr(), d = eatKw("DESC"); if (!d) eatKw("ASC"); return { e: e, desc: d }; }); }
      if (eatKw("LIMIT")) { if (t().k !== "num") unexpected("a number"); q.limit = toks[p++].v; if (isName() && t().up === "OFFSET") { p++; if (t().k !== "num") unexpected("a number"); q.offset = toks[p++].v; } }
      return q;
    }
    function operand() {
      if (eatOp("(")) { var x = query(); needOp(")"); return { nested: x, pos: x.pos }; }
      return select();
    }
    function select() {
      var s = { pos: t().pos };
      if (!eatKw("SELECT")) unexpected("keyword SELECT", "Every query starts with SELECT (or WITH). This page only reads data.");
      s.distinct = eatKw("DISTINCT"); eatKw("ALL");
      s.items = [];
      do {
        if (kw("FROM") && s.items.length) break;                       // BigQuery allows a trailing comma
        s.items.push(item());
      } while (eatOp(","));
      if (eatKw("FROM")) s.from = from();
      if (eatKw("WHERE")) s.where = expr();
      if (eatKw("GROUP")) { needKw("BY"); s.group = list(expr); }
      if (eatKw("HAVING")) s.having = expr();
      if (kw("QUALIFY") || kw("WINDOW")) fail(t().up + " is not available in the SQL Lab", t(), "Chapter 5 does not use window functions, so this page leaves them out.");
      if (kw("WHERE")) fail("Syntax error: Unexpected keyword WHERE", t(), "Write the clauses in this order: SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.");
      return s;
    }
    function item() {
      var pos = t().pos;
      if (eatOp("*")) return { star: true, pos: pos, except: except() };
      var e = expr();
      if (e.t === "star") return { star: true, of: e.of, pos: pos, except: except() };
      var a = alias();
      return { e: e, alias: a, pos: pos };
    }
    function except() { if (!kw("EXCEPT")) return []; p++; needOp("("); var a = list(function () { return name().toLowerCase(); }); needOp(")"); return a; }
    function from() {
      var srcs = [source()];
      for (;;) {
        var s, pos = t().pos;
        if (eatOp(",")) { s = source(); s.join = "CROSS"; }
        else if (kw("CROSS")) { p++; needKw("JOIN"); s = source(); s.join = "CROSS"; }
        else if (kw("JOIN") || kw("INNER") || kw("LEFT")) {
          var left = eatKw("LEFT"); if (left) eatKw("OUTER"); else eatKw("INNER");
          needKw("JOIN"); s = source(); s.join = left ? "LEFT" : "INNER";
          if (eatKw("ON")) s.on = expr();
          else if (eatKw("USING")) { needOp("("); s.using = list(function () { return name(); }); needOp(")"); }
          else if (s.kind !== "unnest") unexpected("keyword ON or keyword USING");
        }
        else if (kw("RIGHT") || kw("FULL")) fail(t().up + " JOIN is not available in the SQL Lab", t(), "Use LEFT JOIN and swap the two tables.");
        else break;
        s.jpos = pos; srcs.push(s);
      }
      return srcs;
    }
    function source() {
      var pos = t().pos, s;
      if (eatKw("UNNEST")) { needOp("("); s = { kind: "unnest", e: expr(), pos: pos }; needOp(")"); }
      else if (eatOp("(")) { s = { kind: "query", q: query(), pos: pos }; needOp(")"); }
      else {
        if (!isName()) unexpected("a table name", "After FROM write the table address inside backticks: `project.dataset.table`.");
        var n = toks[p].v, quoted = toks[p].quoted; p++;
        while (op(".") || (op("-") && !quoted)) { n += toks[p++].v; n += t().v; p++; }
        if (op("*") && !quoted) fail('Syntax error: Unexpected "*"', t(), "A table address with a * must be inside backticks: `…events_*`.");
        s = { kind: "table", name: n, pos: pos };
      }
      s.alias = alias();
      if (s.kind === "unnest" && eatKw("WITH")) { if (!(t().up === "OFFSET")) unexpected("OFFSET"); p++; s.offset = alias() || "offset"; }
      return s;
    }

    /* expressions, lowest priority first */
    function expr() { return or(); }
    function bin(o, a, b, pos) { return { t: "bin", op: o, a: a, b: b, pos: pos }; }
    function or() { var a = and(), pos; while (kw("OR")) { pos = t().pos; p++; a = bin("OR", a, and(), pos); } return a; }
    function and() { var a = not(), pos; while (kw("AND")) { pos = t().pos; p++; a = bin("AND", a, not(), pos); } return a; }
    function not() { if (kw("NOT")) { var pos = t().pos; p++; return { t: "not", e: not(), pos: pos }; } return cmp(); }
    function cmp() {
      var a = add();
      for (;;) {
        var pos = t().pos, neg = false;
        if (t().k === "op" && /^(=|!=|<|>|<=|>=)$/.test(t().v)) { var o = toks[p++].v; if (o === "=" && op("=")) fail('Syntax error: Unexpected "="', t(), "SQL compares with one = sign, not two."); a = bin(o, a, add(), pos); continue; }
        if (kw("IS")) {
          p++; neg = eatKw("NOT");
          if (eatKw("NULL")) a = { t: "isnull", e: a, neg: neg, pos: pos };
          else if (kw("TRUE") || kw("FALSE")) { var v = t().up === "TRUE"; p++; a = { t: "istrue", e: a, v: v, neg: neg, pos: pos }; }
          else unexpected("keyword NULL");
          continue;
        }
        if (kw("NOT") && (kw("IN", 1) || kw("LIKE", 1) || kw("BETWEEN", 1))) { p++; neg = true; }
        if (eatKw("BETWEEN")) { var lo = add(); needKw("AND", "BETWEEN needs two values: BETWEEN '20210101' AND '20210131'."); a = { t: "between", e: a, lo: lo, hi: add(), neg: neg, pos: pos }; continue; }
        if (eatKw("LIKE")) { a = { t: "like", e: a, pat: add(), neg: neg, pos: pos }; continue; }
        if (eatKw("IN")) {
          if (eatKw("UNNEST")) { needOp("("); a = { t: "in", e: a, arr: expr(), neg: neg, pos: pos }; needOp(")"); continue; }
          needOp("(");
          if (kw("SELECT") || kw("WITH")) a = { t: "in", e: a, q: query(), neg: neg, pos: pos };
          else a = { t: "in", e: a, list: list(expr), neg: neg, pos: pos };
          needOp(")"); continue;
        }
        return a;
      }
    }
    function add() { var a = mul(), x; while (op("+") || op("-")) { x = toks[p++]; a = bin(x.v, a, mul(), x.pos); } return a; }
    function mul() { var a = unary(), x; while (op("*") || op("/") || op("||")) { x = toks[p++]; a = bin(x.v, a, unary(), x.pos); } return a; }
    function unary() { var x = t(); if (eatOp("-")) return { t: "neg", e: unary(), pos: x.pos }; if (eatOp("+")) return unary(); return postfix(); }
    function postfix() {
      var e = primary();
      for (;;) {
        var pos = t().pos;
        if (eatOp(".")) {
          if (eatOp("*")) return { t: "star", of: e, pos: pos };
          if (t().k !== "id") unexpected("a field name");
          e = { t: "field", e: e, name: toks[p++].v, pos: e.pos };
        } else if (eatOp("[")) {
          var kind = t().up; if (!/^(SAFE_)?(OFFSET|ORDINAL)$/.test(kind || "")) unexpected("OFFSET or ORDINAL", "Lists are read by position like this: items[OFFSET(0)].");
          p++; needOp("("); var i = expr(); needOp(")"); needOp("]"); e = { t: "index", e: e, kind: kind, i: i, pos: pos };
        } else return e;
      }
    }
    function typeName() { var n = t().up; if (t().k !== "id") unexpected("a type name"); p++; n = ({ INT: "INT64", INTEGER: "INT64", FLOAT: "FLOAT64", NUMERIC: "FLOAT64", BOOLEAN: "BOOL" })[n] || n; if (!/^(STRING|INT64|FLOAT64|BOOL|DATE|TIMESTAMP|DATETIME)$/.test(n)) fail("Type not found: " + n, toks[p - 1], "Use STRING, INT64, FLOAT64, BOOL, DATE or TIMESTAMP."); return n; }
    function primary() {
      var x = t(), e;
      if (x.k === "num") { p++; return { t: "lit", v: x.v, ty: x.float ? "FLOAT64" : "INT64", pos: x.pos }; }
      if (x.k === "str") { p++; return { t: "lit", v: x.v, ty: "STRING", pos: x.pos }; }
      if (eatOp("(")) {
        if (kw("SELECT") || kw("WITH")) { e = { t: "sub", q: query(), pos: x.pos }; needOp(")", "Close the mini-query with a bracket )."); return e; }
        e = expr(); needOp(")", "A bracket ( is still open."); return e;
      }
      if (x.k !== "id") unexpected();
      if (!x.quoted) {
        var u = x.up;
        if (u === "NULL") { p++; return { t: "lit", v: null, ty: null, pos: x.pos }; }
        if (u === "TRUE" || u === "FALSE") { p++; return { t: "lit", v: u === "TRUE", ty: "BOOL", pos: x.pos }; }
        if ((u === "DATE" || u === "TIMESTAMP") && toks[p + 1].k === "str") { p++; e = { t: "lit", v: toks[p].v, ty: "STRING", pos: toks[p].pos }; p++; return { t: "cast", e: e, ty: u, pos: x.pos }; }
        if (u === "CASE") {
          p++; e = { t: "case", whens: [], pos: x.pos }; if (!kw("WHEN")) e.base = expr();
          while (eatKw("WHEN")) { var c = expr(); needKw("THEN"); e.whens.push([c, expr()]); }
          if (!e.whens.length) unexpected("keyword WHEN");
          if (eatKw("ELSE")) e.els = expr(); needKw("END", "CASE must finish with END."); return e;
        }
        if (u === "EXISTS") { p++; needOp("("); e = { t: "exists", q: query(), pos: x.pos }; needOp(")"); return e; }
        if (u === "CAST" || u === "SAFE_CAST") { p++; needOp("("); e = { t: "cast", e: expr(), safe: u !== "CAST", pos: x.pos }; needKw("AS"); e.ty = typeName(); needOp(")"); return e; }
        if (u === "EXTRACT") { p++; needOp("("); e = { t: "extract", part: name("a date part").toUpperCase(), pos: x.pos }; needKw("FROM"); e.e = expr(); if (t().up === "AT") { p++; if (name().toUpperCase() !== "TIME" || name().toUpperCase() !== "ZONE") unexpected("TIME ZONE"); e.tz = expr(); } needOp(")"); return e; }
        if (toks[p + 1].k === "op" && toks[p + 1].v === "(" && (!RESERVED[u] || u === "IF" || u === "LEFT" || u === "RIGHT")) return call();
        if (u === "UNNEST") fail("Syntax error: Unexpected keyword UNNEST", x, "UNNEST belongs after FROM: (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'page_location').");
        if (u === "SELECT") fail("Syntax error: Unexpected keyword SELECT", x, "A query inside another query needs brackets around it: ( SELECT … ).");
        if (RESERVED[u]) unexpected("", u === "FROM" ? "Something is missing before FROM. Check for an extra comma or an empty column." : "");
      }
      p++; return { t: "id", name: x.v, pos: x.pos };
    }
    function call() {
      var x = toks[p]; p += 2;
      var c = { t: "call", name: x.up, args: [], pos: x.pos };
      if (eatKw("DISTINCT")) c.distinct = true;
      if (eatOp("*")) c.star = true;
      else if (!op(")")) c.args = list(function () { return t().k === "id" && /^(DAY|WEEK|MONTH|YEAR|HOUR|MINUTE|SECOND|QUARTER)$/.test(t().up || "") && (toks[p + 1].v === ")" || toks[p + 1].v === ",") && /_(DIFF|TRUNC)$/.test(x.up) ? { t: "lit", v: toks[p++].up, ty: "STRING", pos: x.pos } : expr(); });
      if (kw("ORDER") && c.name === "STRING_AGG") { p++; needKw("BY"); c.order = { e: expr(), desc: eatKw("DESC") }; eatKw("ASC"); }
      needOp(")", "A bracket is missing after " + x.up + "( … ).");
      if (kw("OVER")) fail("Window functions (OVER) are not available in the SQL Lab", t(), "Chapter 5 does not use them.");
      return c;
    }

    if (t().k === "end") fail("Syntax error: Unexpected end of query", 0, "Write a query first, for example SELECT COUNT(*) AS events FROM …");
    if (/^(INSERT|UPDATE|DELETE|CREATE|DROP|MERGE|ALTER|TRUNCATE)$/.test(t().up || "")) fail(t().up + " is not available in the SQL Lab", t(), "This page only reads data. Start with SELECT or WITH.");
    var q = query();
    eatOp(";");
    if (t().k !== "end") {
      var tip = "";
      if (/^(WHERE|GROUP|HAVING|ORDER|FROM|LIMIT)$/.test(t().up || "")) tip = "Write the clauses in this order: SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.";
      else if (op("(") || t().k === "str" || t().k === "id" || t().k === "num") tip = "Check the word just before this point. Often a comma, an operator (=, AND) or a quote is missing.";
      if (kw("SELECT") || kw("WITH")) tip = "Run one query at a time.";
      unexpected("end of input", tip);
    }
    return q;
  }

  /* ---------------- 3. types ---------------- */
  // A type is a word ("STRING"), {struct:{field:type}} or {array:type}; null = the NULL literal.
  function tyName(t) { return t === null ? "NULL" : typeof t === "string" ? t : t.array ? "ARRAY<" + tyName(t.array) + ">" : "STRUCT<" + Object.keys(t.struct).map(function (k) { return k + " " + tyName(t.struct[k]); }).join(", ") + ">"; }
  function short(t) { var n = tyName(t); return n.length > 60 ? n.slice(0, 57) + "...>" : n; }
  function isNum(t) { return t === "INT64" || t === "FLOAT64" || t === null; }
  function isStr(t) { return t === "STRING" || t === null; }
  function common(a, b) { if (a === null) return b; if (b === null) return a; if (tyName(a) === tyName(b)) return a; if (isNum(a) && isNum(b)) return "FLOAT64"; return undefined; }

  /* dates: DATE = "YYYY-MM-DD", DATETIME = "YYYY-MM-DD HH:MM:SS", TIMESTAMP = microseconds (number) */
  function pad(n, w) { return String(n).padStart(w || 2, "0"); }
  var zones = {};
  function local(us, tz) {
    var d = new Date(us / 1000);
    if (!tz || tz === "UTC") return d.toISOString().slice(0, 19).replace("T", " ");
    try { zones[tz] = zones[tz] || new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }); }
    catch (e) { fail("Invalid time zone: " + tz, undefined, "Use a name such as 'Asia/Amman' or 'UTC'."); }
    var o = {}; zones[tz].formatToParts(d).forEach(function (x) { o[x.type] = x.value; });
    return o.year + "-" + o.month + "-" + o.day + " " + o.hour + ":" + o.minute + ":" + o.second;
  }
  function validDate(s) { var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s); if (!m) return null; var r = m[1] + "-" + pad(m[2]) + "-" + pad(m[3]), d = new Date(r + "T00:00:00Z"); return isNaN(d) || d.toISOString().slice(0, 10) !== r ? null : r; }
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function strftime(f, dt) {
    var y = dt.slice(0, 4), mo = dt.slice(5, 7), d = dt.slice(8, 10), h = dt.slice(11, 13) || "00", mi = dt.slice(14, 16) || "00", s = dt.slice(17, 19) || "00", wd = new Date(dt.slice(0, 10) + "T00:00:00Z").getUTCDay();
    var map = { Y: y, m: mo, d: d, H: h, M: mi, S: s, F: y + "-" + mo + "-" + d, T: h + ":" + mi + ":" + s, A: DAYS[wd], a: DAYS[wd].slice(0, 3), B: MONTHS[+mo - 1], b: MONTHS[+mo - 1].slice(0, 3), y: y.slice(2), e: String(+d).padStart(2, " "), u: String(wd || 7), w: String(wd), "%": "%" };
    return f.replace(/%(.)/g, function (all, c) { return map[c] === undefined ? all : map[c]; });
  }
  function convert(v, from, to, pos) {
    if (v === null) return null;
    var bad = function () { fail(to === "INT64" || to === "FLOAT64" ? "Bad " + (to === "INT64" ? "int64" : "double") + " value: " + v : "Could not cast " + (from === "STRING" ? 'literal "' + v + '"' : tyName(from)) + " to type " + to, pos, to === "DATE" ? "A date looks like '2020-12-08'. For text like 20201208 use PARSE_DATE('%Y%m%d', event_date)." : ""); };
    if (from === to) return v;
    if (to === "STRING") return from === "TIMESTAMP" ? local(v) + "+00" : from === "FLOAT64" ? String(v) : String(v);
    if (to === "INT64") { if (from === "FLOAT64") return Math.sign(v) * Math.round(Math.abs(v)); if (from === "BOOL") return v ? 1 : 0; if (from === "STRING" && /^\s*[+-]?\d+\s*$/.test(v)) return +v; return bad(); }
    if (to === "FLOAT64") { if (from === "INT64") return v; if (from === "STRING" && v.trim() !== "" && !isNaN(+v)) return +v; return bad(); }
    if (to === "BOOL") { if (from === "INT64") return v !== 0; if (from === "STRING" && /^(true|false)$/i.test(v)) return /^true$/i.test(v); return bad(); }
    if (to === "DATE") { if (from === "TIMESTAMP") return local(v).slice(0, 10); if (from === "DATETIME") return v.slice(0, 10); if (from === "STRING") return validDate(v) || bad(); return bad(); }
    if (to === "TIMESTAMP") { if (from === "DATE") v += " 00:00:00"; else if (from !== "STRING" && from !== "DATETIME") return bad(); var x = Date.parse(/^\d{4}-\d\d-\d\d$/.test(v) ? v + "T00:00:00Z" : /([Zz]|[+-]\d\d(:?\d\d)?)$/.test(v.slice(10)) ? v.replace(" ", "T") : v.replace(" ", "T") + "Z"); return isNaN(x) ? bad() : x * 1000; }
    if (to === "DATETIME") { if (from === "TIMESTAMP") return local(v); if (from === "DATE") return v + " 00:00:00"; }
    return bad();
  }

  /* ---------------- 4. functions ---------------- */
  // Each entry: [min args, max args, type check → result type (or undefined = wrong types), function].
  // "strict" functions return NULL when any argument is NULL.
  function S(ok, ret) { return function (a) { return a.every(ok) ? ret : undefined; }; }
  function anyDate(t) { return t === "DATE" || t === "DATETIME" || t === "TIMESTAMP" || t === null; }
  function regex(p, f) { var i = ""; if (p.indexOf("(?i)") === 0) { p = p.slice(4); i = "i"; } try { return new RegExp(p, (f || "") + i); } catch (e) { fail("Cannot parse regular expression: " + e.message.replace(/^Invalid regular expression: /, "")); } }
  function round(x, n) { var k = Math.pow(10, n || 0), y = Math.abs(x) * k; return Math.sign(x) * Math.round(y + 1e-9 * Math.max(1, y) * 1e-3) / k; }
  function dayNo(d) { return Date.parse(d + "T00:00:00Z") / 864e5; }
  var FUNCS = {
    ROUND: [1, 2, S(isNum, "FLOAT64"), round],
    ABS: [1, 1, function (a) { return isNum(a[0]) ? a[0] : undefined; }, Math.abs],
    FLOOR: [1, 1, S(isNum, "FLOAT64"), Math.floor], CEIL: [1, 1, S(isNum, "FLOAT64"), Math.ceil], CEILING: [1, 1, S(isNum, "FLOAT64"), Math.ceil],
    MOD: [2, 2, S(isNum, "INT64"), function (a, b) { if (b === 0) fail("division by zero: MOD(" + a + ", 0)"); return a % b; }],
    DIV: [2, 2, S(isNum, "INT64"), function (a, b) { if (b === 0) fail("division by zero: DIV(" + a + ", 0)"); return Math.trunc(a / b); }],
    SAFE_DIVIDE: [2, 2, S(isNum, "FLOAT64"), function (a, b) { return b === 0 ? null : a / b; }],
    CONCAT: [1, 99, function (a) { return a.every(function (t) { return t === null || typeof t === "string"; }) ? "STRING" : undefined; }, function () { return Array.prototype.join.call(arguments, ""); }],
    LOWER: [1, 1, S(isStr, "STRING"), function (s) { return s.toLowerCase(); }], UPPER: [1, 1, S(isStr, "STRING"), function (s) { return s.toUpperCase(); }],
    LENGTH: [1, 1, S(isStr, "INT64"), function (s) { return Array.from(s).length; }], TRIM: [1, 1, S(isStr, "STRING"), function (s) { return s.trim(); }],
    SUBSTR: [2, 3, function (a) { return isStr(a[0]) && isNum(a[1]) && (a.length < 3 || isNum(a[2])) ? "STRING" : undefined; }, function (s, i, n) { var k = i > 0 ? i - 1 : i < 0 ? Math.max(0, s.length + i) : 0; return n === undefined ? s.slice(k) : s.slice(k, k + n); }],
    LEFT: [2, 2, function (a) { return isStr(a[0]) && isNum(a[1]) ? "STRING" : undefined; }, function (s, n) { return s.slice(0, n); }],
    RIGHT: [2, 2, function (a) { return isStr(a[0]) && isNum(a[1]) ? "STRING" : undefined; }, function (s, n) { return n ? s.slice(-n) : ""; }],
    REPLACE: [3, 3, S(isStr, "STRING"), function (s, a, b) { return a === "" ? s : s.split(a).join(b); }],
    STARTS_WITH: [2, 2, S(isStr, "BOOL"), function (s, a) { return s.indexOf(a) === 0; }], ENDS_WITH: [2, 2, S(isStr, "BOOL"), function (s, a) { return s.endsWith(a); }],
    CONTAINS_SUBSTR: [2, 2, S(isStr, "BOOL"), function (s, a) { return s.toLowerCase().indexOf(a.toLowerCase()) >= 0; }],
    REGEXP_CONTAINS: [2, 2, S(isStr, "BOOL"), function (s, r) { return regex(r).test(s); }],
    REGEXP_EXTRACT: [2, 2, S(isStr, "STRING"), function (s, r) { var m = regex(r).exec(s); return m ? (m.length > 1 ? (m[1] === undefined ? null : m[1]) : m[0]) : null; }],
    REGEXP_REPLACE: [3, 3, S(isStr, "STRING"), function (s, r, b) { return s.replace(regex(r, "g"), b.replace(/\$/g, "$$$$").replace(/\\(\d)/g, "$$$1")); }],
    ARRAY_LENGTH: [1, 1, function (a) { return a[0] === null || a[0].array ? "INT64" : undefined; }, function (a) { return a.length; }],
    TIMESTAMP_MICROS: [1, 1, S(isNum, "TIMESTAMP"), function (x) { return x; }], TIMESTAMP_SECONDS: [1, 1, S(isNum, "TIMESTAMP"), function (x) { return x * 1e6; }], TIMESTAMP_MILLIS: [1, 1, S(isNum, "TIMESTAMP"), function (x) { return x * 1e3; }],
    PARSE_DATE: [2, 2, S(isStr, "DATE"), function (f, s) {
      var names = [], src = "^" + f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%([YmdF])/g, function (a, c) { if (c === "F") { names.push("Y", "m", "d"); return "(\\d{4})-(\\d{1,2})-(\\d{1,2})"; } names.push(c); return c === "Y" ? "(\\d{4})" : "(\\d{1,2})"; }) + "$";
      var m = new RegExp(src).exec(s), o = { m: 1, d: 1 }, r; if (m) { names.forEach(function (n, i) { o[n] = m[i + 1]; }); r = validDate(o.Y + "-" + o.m + "-" + o.d); }
      return r || fail('Failed to parse input string "' + s + '"', undefined, "event_date looks like 20201208, so the format is '%Y%m%d'.");
    }],
    FORMAT_DATE: [2, 2, function (a) { return isStr(a[0]) && anyDate(a[1]) && a[1] !== "TIMESTAMP" ? "STRING" : undefined; }, strftime],
    FORMAT_TIMESTAMP: [2, 3, function (a) { return isStr(a[0]) && (a[1] === "TIMESTAMP" || a[1] === null) ? "STRING" : undefined; }, function (f, x, tz) { return strftime(f, local(x, tz)); }],
    DATE: [1, 2, function (a) { return anyDate(a[0]) && (a.length < 2 || isStr(a[1])) ? "DATE" : undefined; }, function (x, tz) { return typeof x === "number" ? local(x, tz).slice(0, 10) : x.slice(0, 10); }],
    DATETIME: [1, 2, function (a) { return anyDate(a[0]) && (a.length < 2 || isStr(a[1])) ? "DATETIME" : undefined; }, function (x, tz) { return typeof x === "number" ? local(x, tz) : x.length === 10 ? x + " 00:00:00" : x; }],
    DATE_DIFF: [3, 3, function (a) { return (a[0] === "DATE" || a[0] === null) && (a[1] === "DATE" || a[1] === null) ? "INT64" : undefined; }, function (a, b, part) {
      if (part === "DAY") return dayNo(a) - dayNo(b); if (part === "YEAR") return +a.slice(0, 4) - +b.slice(0, 4); if (part === "MONTH") return (+a.slice(0, 4) - +b.slice(0, 4)) * 12 + +a.slice(5, 7) - +b.slice(5, 7); fail("DATE_DIFF here supports DAY, MONTH and YEAR"); }],
    GREATEST: [1, 99, function (a) { var t = a.reduce(function (x, y) { return x === undefined ? x : common(x, y); }, null); return t; }, function () { return Array.prototype.reduce.call(arguments, function (a, b) { return b > a ? b : a; }); }],
    LEAST: [1, 99, function (a) { return a.reduce(function (x, y) { return x === undefined ? x : common(x, y); }, null); }, function () { return Array.prototype.reduce.call(arguments, function (a, b) { return b < a ? b : a; }); }]
  };
  // Aggregates: how a list of values becomes one value. NULLs are removed first.
  var AGGS = {
    COUNT: { ty: function () { return "INT64"; }, f: function (v) { return v.length; } },
    COUNTIF: { ty: function (t) { return t === "BOOL" || t === null ? "INT64" : undefined; }, f: function (v) { return v.filter(Boolean).length; } },
    SUM: { ty: function (t) { return isNum(t) ? t || "INT64" : undefined; }, f: function (v) { return v.length ? v.reduce(function (a, b) { return a + b; }, 0) : null; } },
    AVG: { ty: function (t) { return isNum(t) ? "FLOAT64" : undefined; }, f: function (v) { return v.length ? v.reduce(function (a, b) { return a + b; }, 0) / v.length : null; } },
    MIN: { ty: scalar, f: function (v) { return v.length ? v.reduce(function (a, b) { return b < a ? b : a; }) : null; } },
    MAX: { ty: scalar, f: function (v) { return v.length ? v.reduce(function (a, b) { return b > a ? b : a; }) : null; } },
    ANY_VALUE: { ty: function (t) { return t; }, f: function (v) { return v.length ? v[0] : null; } },
    STRING_AGG: { ty: function (t) { return isStr(t) ? "STRING" : undefined; }, f: function (v, sep) { return v.length ? v.join(sep) : null; } },
    APPROX_COUNT_DISTINCT: { ty: function () { return "INT64"; }, f: function (v) { return new Set(v).size; } }
  };
  function scalar(t) { return t === null || typeof t === "string" ? t : undefined; }

  /* ---------------- 5. compile: names + types are checked here ---------------- */
  var PARAMS = { page_location: "string_value", page_title: "string_value", page_referrer: "string_value", ga_session_id: "int_value", ga_session_number: "int_value", engagement_time_msec: "int_value" };
  var BUDGET = 3e6;   // rows a query may build before we stop it (keeps the page responsive)

  function closest(name, all) {
    var best = null, bd = 3;
    all.forEach(function (c) {
      var a = name.toLowerCase(), b = c.toLowerCase(), d = [], i, j;
      for (i = 0; i <= a.length; i++) { d[i] = [i]; for (j = 1; j <= b.length; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)) : j; }
      if (d[a.length][b.length] < bd && d[a.length][b.length] < a.length) { bd = d[a.length][b.length]; best = c; }
    });
    return best;
  }

  function Compiler(db) {
    var stats = { tables: {}, total: 0, columns: {}, built: 0 };
    this.stats = stats;

    /* ---- names ---- */
    function lookup(name, scope) {
      var n = name.toLowerCase();
      for (var d = 0, s = scope; s; s = s.parent, d++) {
        var i, hits = [];
        for (i = 0; i < s.srcs.length; i++) if (s.srcs[i].alias && s.srcs[i].alias.toLowerCase() === n) return { d: d, i: i, s: s, whole: true };
        for (i = 0; i < s.srcs.length; i++) if (s.srcs[i].cols[n]) hits.push(i);
        if (hits.length > 1 && !(s.merged && s.merged[n])) return { ambiguous: true };
        if (hits.length) return { d: d, i: hits[0], s: s, col: s.srcs[hits[0]].cols[n] };
      }
      return null;
    }
    function chain(n) { var path = []; while (n.t === "field") { path.unshift(n); n = n.e; } return n.t === "id" ? { id: n, path: path } : null; }
    /** canon(n): a text form of an expression, so GROUP BY expressions can be recognised in SELECT. */
    function canon(n, scope) {
      if (Array.isArray(n)) return "[" + n.map(function (x) { return canon(x, scope); }).join(",") + "]";
      if (n === null || typeof n !== "object") return JSON.stringify(n) + "";
      if (n.t === "id" || n.t === "field") {
        var c = chain(n);
        if (c) {
          var h = lookup(c.id.name, scope), rest = c.path.map(function (x) { return x.name.toLowerCase(); });
          if (!h || h.ambiguous) return "?" + c.id.name.toLowerCase() + rest.map(function (x) { return "." + x; }).join("");
          return "@" + h.d + "/" + h.i + ":" + (h.whole ? rest : [c.id.name.toLowerCase()].concat(rest)).join(".");
        }
      }
      return "{" + Object.keys(n).filter(function (k) { return k !== "pos" && k !== "jpos" && n[k] !== undefined; }).map(function (k) { return k + "=" + canon(n[k], scope); }).join(";") + "}";
    }

    function unknown(id, scope, where) {
      var all = [], n = id.name.toLowerCase(), tip = "";
      for (var s = scope; s; s = s.parent) s.srcs.forEach(function (x) { Object.keys(x.cols).forEach(function (k) { all.push(x.cols[k].name); }); if (x.alias) all.push(x.alias); });
      for (s = scope; s && !tip; s = s.parent) if (s.aliases && s.aliases[n]) tip = '"' + id.name + '" is a name you made in SELECT, and the ' + (where || "clause here") + " runs before SELECT (slide 39). Repeat the full expression, or build it in a WITH step first.";
      if (!tip && PARAMS[n] && scope.srcs.concat((scope.parent || { srcs: [] }).srcs).some(function (x) { return x.cols.event_params; })) tip = id.name + " is not a column. It is inside the event_params list, so open it with UNNEST: (SELECT value." + PARAMS[n] + " FROM UNNEST(event_params) WHERE key = '" + n + "') (slides 33–34).";
      if (!tip && /^(session_traffic_source_last_click|collected_traffic_source)$/.test(n)) tip = "This field does not exist in 2020–21 data (the session field starts in July 2024). Use traffic_source.source and traffic_source.medium (slide 36).";
      if (!tip && n === "_table_suffix") tip = "_TABLE_SUFFIX only works when the table address ends with a *, such as events_*.";
      var c = closest(id.name, all);
      fail("Unrecognized name: " + id.name + (c && !tip ? "; Did you mean " + c + "?" : ""), id, tip || (c ? "" : "Is it a text value? Then it needs quotes: '" + id.name + "'."));
    }

    function getField(type, name, node) {
      var n = name.toLowerCase();
      if (type && type.array) fail("Cannot access field " + name + " on a value with type " + short(type), node, "This column is a list (REPEATED). Open it with UNNEST first (slides 28 and 34).");
      if (!type || !type.struct) fail("Cannot access field " + name + " on a value with type " + tyName(type), node, "Only a RECORD such as device or geo has fields inside it.");
      if (type.struct[n] === undefined) { var c = closest(name, Object.keys(type.struct)); fail("Field name " + name + " does not exist in " + short(type) + (c ? "; Did you mean " + c + "?" : ""), node, "Fields inside it: " + Object.keys(type.struct).join(", ") + "."); }
      return type.struct[n];
    }

    /** compilePath: a column, or a column.field.field */
    function compilePath(n, scope, ctx) {
      var c = chain(n), h = lookup(c.id.name, scope);
      if (!h) unknown(c.id, scope, ctx.where);
      if (h.ambiguous) fail("Column name " + c.id.name + " is ambiguous", c.id, "Two tables have this column. Put the table's short name in front, for example a." + c.id.name + ".");
      var src = h.s.srcs[h.i], path = c.path.slice(), d = h.d, i = h.i, get, type, col = h.col;
      if (h.whole && path.length && src.cols[path[0].name.toLowerCase()]) { col = src.cols[path.shift().name.toLowerCase()]; }
      else if (h.whole) {
        if (src.value) { type = src.value; get = function (r) { return r === null ? null : r[""] !== undefined ? r[""] : r; }; }
        else if (path.length) { var cc = closest(path[0].name, Object.keys(src.cols)); fail("Name " + path[0].name + " not found inside " + c.id.name + (cc ? "; Did you mean " + cc + "?" : ""), path[0]); }
        else fail("Using the whole table " + c.id.name + " as a value is not available in the SQL Lab", c.id, "Name a column: " + c.id.name + "." + Object.keys(src.cols)[0] + ".");
      }
      if (col) { type = col.type; if (src.table) stats.columns[col.name] = 1; get = col.get || (function (k) { return function (r) { return r === null ? null : r[k]; }; })(col.key || col.name); }
      var names = path.map(function (x) { type = getField(type, x.name, x); return x.name.toLowerCase(); });

      if (h.s.agg) {   // this level is grouped: only grouped columns are still available
        var me = "@0/" + i + ":" + (h.whole && !col ? "" : col.name.toLowerCase()), full = me + names.map(function (x) { return "." + x; }).join("");
        for (var k = 0; k < h.s.agg.keys.length; k++) {
          var key = h.s.agg.keys[k].canon;
          if (full === key || full.indexOf(key + ".") === 0) {
            var rest = full === key ? [] : full.slice(key.length + 1).split(".");
            return { ty: type, f: walk(function (env) { return env.k[k]; }, rest, d) };
          }
        }
        var shown = [c.id.name].concat(c.path.map(function (x) { return x.name; })).join(".");
        fail((h.d ? "An expression references" : "SELECT list expression references") + " column " + shown + " which is neither grouped nor aggregated", c.id, "One result row now stands for many events. Either add " + shown + " to GROUP BY, or wrap it in COUNT, SUM, MAX…");
      }
      return { ty: type, f: walk(function (env) { return get(env.r[i]); }, names, d) };
    }
    function walk(get, names, d) {
      return function (env) {
        for (var j = 0; j < d; j++) env = env.p;
        var v = get(env);
        for (j = 0; j < names.length && v !== null && v !== undefined; j++) v = v[names[j]];
        return v === undefined ? null : v;
      };
    }

    /* ---- expressions ---- */
    function noSig(what, tys, node, tip) { fail("No matching signature for " + what + " for argument types: " + tys.map(short).join(", "), node, tip); }
    function bool(n, scope, ctx, where) { var c = comp(n, scope, ctx); if (c.ty !== "BOOL" && c.ty !== null) fail(where + " should return type BOOL, but returns type " + short(c.ty), n, "It needs a yes/no test, such as event_name = 'purchase'."); return c.f; }
    /** pair: makes two sides comparable (a text literal may become a date), or reports BigQuery's error. */
    function pair(op, a, b, an, bn, node) {
      if (common(a.ty, b.ty) !== undefined) { if (a.ty && typeof a.ty !== "string") noSig("operator " + op, [a.ty, b.ty], node, a.ty.array ? "This column is a list. Open it with UNNEST first." : "Pick one field inside the RECORD with a dot."); return [a, b]; }
      function lift(x, n, to) { if (n.t === "lit" && x.ty === "STRING" && anyDate(to)) { var v = convert(n.v, "STRING", to, n); return { ty: to, f: function () { return v; } }; } }
      var la = lift(a, an, b.ty), lb = lift(b, bn, a.ty);
      if (la) return [la, b]; if (lb) return [a, lb];
      var s = a.ty === "STRING" || b.ty === "STRING", tip = "";
      if (s && (isNum(a.ty) || isNum(b.ty))) tip = "Text and numbers cannot be compared. " + (an.name === "event_date" || /suffix/i.test(an.name || "") ? "This column is text, so put the date in quotes: '20201208'." : "Text needs quotes: '…'; a number has none.");
      else if ((a.ty && a.ty.array) || (b.ty && b.ty.array)) tip = "One side is a list (REPEATED). Open it with UNNEST first.";
      noSig("operator " + op, [a.ty, b.ty], node, tip);
    }

    function comp(n, scope, ctx) {
      // A grouped query: an expression that appears in GROUP BY is already computed.
      if (scope.agg) {
        var cn = canon(n, scope);
        for (var g = 0; g < scope.agg.keys.length; g++) if (scope.agg.keys[g].canon === cn) return (function (k) { return { ty: scope.agg.keys[k].ty, f: function (env) { return env.k[k]; } }; })(g);
      }
      var a, b, c, x, f, list, ty;
      function sub(e) { return comp(e, scope, ctx); }
      switch (n.t) {
        case "lit": return { ty: n.ty, f: function () { return n.v; } };
        case "id": return compilePath(n, scope, ctx);
        case "field": if (chain(n)) return compilePath(n, scope, ctx); a = sub(n.e); ty = getField(a.ty, n.name, n); x = n.name.toLowerCase(); return { ty: ty, f: function (env) { var v = a.f(env); return v === null || v[x] === undefined ? null : v[x]; } };
        case "star": fail("Syntax error: Unexpected *", n);
        case "bin": return binary(n, sub, scope);
        case "not": a = bool(n.e, scope, ctx, "NOT"); return { ty: "BOOL", f: function (env) { var v = a(env); return v === null ? null : !v; } };
        case "neg": a = sub(n.e); if (!isNum(a.ty)) noSig("operator -", [a.ty], n); return { ty: a.ty, f: function (env) { var v = a.f(env); return v === null ? null : -v; } };
        case "isnull": a = sub(n.e); return { ty: "BOOL", f: function (env) { return (a.f(env) === null) !== n.neg; } };
        case "istrue": a = bool(n.e, scope, ctx, "IS TRUE"); return { ty: "BOOL", f: function (env) { return (a(env) === n.v) !== n.neg; } };
        case "between":
          a = sub(n.e); b = pair("BETWEEN", a, sub(n.lo), n.e, n.lo, n); c = pair("BETWEEN", a, sub(n.hi), n.e, n.hi, n);
          return { ty: "BOOL", f: function (env) { var v = b[0].f(env), lo = b[1].f(env), hi = c[1].f(env); if (v === null || lo === null || hi === null) return null; return (v >= lo && v <= hi) !== n.neg; } };
        case "like": a = sub(n.e); b = sub(n.pat); if (!isStr(a.ty) || !isStr(b.ty)) noSig("operator LIKE", [a.ty, b.ty], n);
          x = {}; return { ty: "BOOL", f: function (env) { var v = a.f(env), p = b.f(env); if (v === null || p === null) return null; x[p] = x[p] || new RegExp("^" + p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, "[\\s\\S]*").replace(/_/g, "[\\s\\S]") + "$"); return x[p].test(v) !== n.neg; } };
        case "in":
          a = sub(n.e);
          if (n.list) { list = n.list.map(function (e) { return pair("IN", a, sub(e), n.e, e, n)[1]; }); f = function (env) { return list.map(function (i) { return i.f(env); }); }; }
          else if (n.arr) { b = sub(n.arr); if (!b.ty || !b.ty.array) fail("Values referenced in UNNEST must be arrays", n); pair("IN", a, { ty: b.ty.array }, n.e, n.arr, n); f = function (env) { return b.f(env) || []; }; }
          else { b = compileQuery(n.q, scope, ctx.ctes); if (b.cols.length !== 1) fail("Subquery of type IN must have only one output column", n); pair("IN", a, { ty: b.cols[0].type }, n.e, n.q, n); f = function (env) { return b.run(env).map(function (r) { return r[0]; }); }; if (!b.outer) f = once(f); }
          return { ty: "BOOL", f: function (env) { var v = a.f(env), l = f(env); if (v === null) return l.length ? null : n.neg; if (l.indexOf(v) >= 0) return !n.neg; return l.indexOf(null) >= 0 ? null : n.neg; } };
        case "case":
          a = n.base && sub(n.base); ty = null;
          list = n.whens.map(function (w) { var t = a ? pair("=", a, sub(w[0]), n.base, w[0], w[0]) : null, cnd = t ? function (env) { var v = t[0].f(env); return v !== null && v === t[1].f(env); } : bool(w[0], scope, ctx, "WHEN"), r = sub(w[1]); merge(r.ty); return [cnd, r.f]; });
          b = n.els ? sub(n.els) : { ty: null, f: function () { return null; } }; merge(b.ty);
          return { ty: ty, f: function (env) { for (var i = 0; i < list.length; i++) if (list[i][0](env)) return list[i][1](env); return b.f(env); } };
        case "cast": a = sub(n.e); if (a.ty && typeof a.ty !== "string") fail("Invalid cast from " + short(a.ty) + " to " + n.ty, n, "A list or RECORD cannot be cast. Pick one value inside it first.");
          return { ty: n.ty, f: function (env) { var v = a.f(env); if (v === null) return null; if (!n.safe) return convert(v, a.ty, n.ty, n); try { return convert(v, a.ty, n.ty, n); } catch (e) { return null; } } };
        case "extract": a = sub(n.e); b = n.tz && sub(n.tz); if (!anyDate(a.ty)) fail("EXTRACT does not support arguments of type " + short(a.ty), n, "Turn it into a date first: PARSE_DATE('%Y%m%d', event_date) or TIMESTAMP_MICROS(event_timestamp).");
          x = { YEAR: [0, 4], MONTH: [5, 7], DAY: [8, 10], HOUR: [11, 13], MINUTE: [14, 16], SECOND: [17, 19] };
          if (n.part !== "DAYOFWEEK" && n.part !== "DATE" && !x[n.part]) fail("EXTRACT here supports YEAR, MONTH, DAY, DAYOFWEEK, HOUR, MINUTE, SECOND and DATE", n);
          return { ty: n.part === "DATE" ? "DATE" : "INT64", f: function (env) { var v = a.f(env); if (v === null) return null; if (a.ty === "TIMESTAMP") v = local(v, b && b.f(env)); if (n.part === "DATE") return v.slice(0, 10); if (n.part === "DAYOFWEEK") return new Date(v.slice(0, 10) + "T00:00:00Z").getUTCDay() + 1; return +(v.slice(x[n.part][0], x[n.part][1]) || 0); } };
        case "index": a = sub(n.e); b = sub(n.i); if (!a.ty || !a.ty.array) fail("Element access using [OFFSET()] is not supported on values of type " + short(a.ty), n);
          return { ty: a.ty.array, f: function (env) { var l = a.f(env), i = b.f(env); if (l === null || i === null) return null; if (/ORDINAL/.test(n.kind)) i--; if (i < 0 || i >= l.length) { if (/SAFE/.test(n.kind)) return null; fail("Array index " + b.f(env) + " is out of bounds", n, "Some events have an empty list. Use SAFE_OFFSET to get NULL instead of an error."); } return l[i]; } };
        case "exists": a = compileQuery(n.q, scope, ctx.ctes); return { ty: "BOOL", f: function (env) { return a.run(env).length > 0; } };
        case "sub":
          a = compileQuery(n.q, scope, ctx.ctes);
          if (a.cols.length !== 1) fail("Scalar subquery cannot have more than one column", n, "A mini-query inside SELECT must give one value. Pick one column.");
          f = function (env) { var r = a.run(env); if (r.length > 1) fail("Scalar subquery produced more than one element", n, "The mini-query found several lines. Add WHERE key = '…' so only one is left."); return r.length ? r[0][0] : null; };
          return { ty: a.cols[0].type, f: a.outer ? f : once(f) };
        case "call": return call(n, scope, ctx, sub);
      }
      fail("Not supported in the SQL Lab", n);
      function merge(t) { var m = common(ty, t); if (m === undefined) fail("No matching signature for operator CASE; all THEN/ELSE arguments must be coercible to a common type but found: " + tyName(ty) + ", " + tyName(t), n); ty = m; }
    }
    function once(f) { var done = false, v; return function (env) { if (!done) { v = f(env); done = true; } return v; }; }

    function binary(n, sub) {
      var a = sub(n.a), b = sub(n.b), o = n.op;
      if (o === "AND" || o === "OR") {
        if ((a.ty !== "BOOL" && a.ty !== null) || (b.ty !== "BOOL" && b.ty !== null)) noSig("operator " + o, [a.ty, b.ty], n, n.a.t === "bin" || n.b.t === "lit" ? "Write a full test on both sides: event_name = 'scroll' OR event_name = 'purchase' (or use IN)." : "");
        var stop = o === "OR";
        return { ty: "BOOL", f: function (env) { var x = a.f(env); if (x === stop) return stop; var y = b.f(env); if (y === stop) return stop; return x === null || y === null ? null : !stop; } };
      }
      if (/[=<>]/.test(o)) {
        if ((n.a.t === "lit" && n.a.v === null) || (n.b.t === "lit" && n.b.v === null)) fail("Comparing with NULL using " + o + " never matches any row", n, "Use IS NULL or IS NOT NULL. (BigQuery would run this and return no rows; the SQL Lab stops so you notice.)");
        var q = pair(o, a, b, n.a, n.b, n), l = q[0].f, r = q[1].f;
        var t = { "=": function (x, y) { return x === y; }, "!=": function (x, y) { return x !== y; }, "<": function (x, y) { return x < y; }, ">": function (x, y) { return x > y; }, "<=": function (x, y) { return x <= y; }, ">=": function (x, y) { return x >= y; } }[o];
        return { ty: "BOOL", f: function (env) { var x = l(env), y = r(env); return x === null || y === null ? null : t(x, y); } };
      }
      if (o === "||") { if (!isStr(a.ty) || !isStr(b.ty)) noSig("operator ||", [a.ty, b.ty], n, "|| joins text. Turn the number into text first: CAST(x AS STRING)."); return { ty: "STRING", f: function (env) { var x = a.f(env), y = b.f(env); return x === null || y === null ? null : x + y; } }; }
      if (!isNum(a.ty) || !isNum(b.ty)) noSig("operator " + o, [a.ty, b.ty], n, o === "+" ? "+ only adds numbers. To join text use CONCAT(a, b)." : "");
      var ty = o === "/" ? "FLOAT64" : common(a.ty, b.ty) || "INT64";
      return { ty: ty, f: function (env) { var x = a.f(env), y = b.f(env); if (x === null || y === null) return null; if (o === "/") { if (y === 0) fail("division by zero: " + x + " / 0", n, "SAFE_DIVIDE(a, b) returns NULL instead of stopping the query (slide 50)."); return x / y; } return o === "+" ? x + y : o === "-" ? x - y : x * y; } };
    }

    function call(n, scope, ctx, sub) {
      var name = n.name, agg = AGGS[name];
      if (agg) {
        if (!scope.agg) fail("Aggregate function " + name + " not allowed in " + (ctx.where || "this clause"), n, ctx.where === "WHERE clause" ? "WHERE checks single events, before any counting. To filter groups use HAVING " + name + "(…) after GROUP BY (slide 39)." : ctx.inAgg ? "One aggregate cannot sit inside another. Compute the inner one in a WITH step first." : "");
        if (n.star && name !== "COUNT") fail("Argument * can only be used in COUNT(*)", n, name === "COUNTIF" ? "COUNTIF needs a test: COUNTIF(event_name = 'page_view')." : "");
        if (n.star && n.distinct) fail("COUNT(DISTINCT *) is not supported", n, "Say what must be different: COUNT(DISTINCT user_pseudo_id).");
        if (!n.star && n.args.length !== 1 && !(name === "STRING_AGG" && n.args.length === 2)) fail("No matching signature for aggregate function " + name + ": it takes 1 argument, got " + n.args.length, n, name === "COUNT" && !n.args.length ? "Write COUNT(*) to count rows." : "");
        var inner = scope.agg.rowScope, ictx = { where: "an aggregate function", inAgg: true, ctes: ctx.ctes };
        var arg = n.star ? null : comp(n.args[0], inner, ictx), ty = agg.ty(arg && arg.ty);
        if (ty === undefined) noSig("aggregate function " + name, [arg.ty], n, name === "COUNTIF" ? "COUNTIF needs a yes/no test: COUNTIF(event_name = 'page_view')." : name === "SUM" || name === "AVG" ? "It only works on numbers." : "");
        if (n.distinct && arg.ty && typeof arg.ty !== "string") fail("Aggregate functions with DISTINCT cannot be used with arguments of type " + (arg.ty.array ? "ARRAY" : "STRUCT"), n, "Pick one value inside it first.");
        var sep = n.args[1] ? n.args[1].v : ",", ord = n.order && comp(n.order.e, inner, ictx), slot = scope.agg.list.length;
        scope.agg.list.push(function (envs) {
          if (n.star) return envs.length;
          if (ord) envs = envs.slice().sort(function (x, y) { return cmpVals(ord.f(x), ord.f(y)) * (n.order.desc ? -1 : 1); });
          var v = []; for (var i = 0; i < envs.length; i++) { var x = arg.f(envs[i]); if (x !== null) v.push(x); }
          return agg.f(n.distinct ? Array.from(new Set(v)) : v, sep);
        });
        return { ty: ty, f: function (env) { return env.a[slot]; } };
      }
      if (n.distinct) fail("DISTINCT is only allowed inside COUNT, SUM, AVG…", n, name === "IF" ? "Write it like this: COUNT(DISTINCT IF(…))." : "");
      var a = n.args.map(sub), k = a.length, t = a.map(function (x) { return x.ty; }), r;
      function arity(lo, hi) { if (k < lo || k > hi || n.star) fail("No matching signature for function " + name + ": wrong number of arguments (" + k + ")", n, name === "IF" ? "IF needs three parts: IF(test, value if yes, value if no)." : ""); }
      if (name === "IF") {
        arity(3, 3); if (t[0] !== "BOOL" && t[0] !== null) noSig("function IF", t, n, "The first part must be a yes/no test.");
        r = common(t[1], t[2]); if (r === undefined) noSig("function IF", t, n, "Both results must have the same type.");
        return { ty: r, f: function (env) { return a[0].f(env) === true ? a[1].f(env) : a[2].f(env); } };
      }
      if (name === "IFNULL" || name === "COALESCE") {
        if (name === "IFNULL") arity(2, 2); r = t.reduce(function (x, y) { return x === undefined ? x : common(x, y); }, null); if (r === undefined) noSig("function " + name, t, n, "All values must have the same type.");
        return { ty: r, f: function (env) { for (var i = 0; i < k; i++) { var v = a[i].f(env); if (v !== null) return v; } return null; } };
      }
      if (name === "NULLIF") { arity(2, 2); if (common(t[0], t[1]) === undefined) noSig("function NULLIF", t, n); return { ty: t[0], f: function (env) { var v = a[0].f(env); return v === a[1].f(env) ? null : v; } }; }
      var fn = FUNCS[name];
      if (!fn) { var c = closest(name, Object.keys(AGGS).concat(Object.keys(FUNCS), ["IF", "IFNULL", "COALESCE", "NULLIF"])); fail("Function not found: " + name + (c ? "; Did you mean " + c + "?" : ""), n, c ? "" : "It may exist in BigQuery, but the SQL Lab only has the functions Chapter 5 needs and a few common ones."); }
      arity(fn[0], fn[1]); r = fn[2](t); if (r === undefined) noSig("function " + name, t, n, name === "FORMAT_DATE" || name === "DATE" ? "event_date is text. Turn it into a date first: PARSE_DATE('%Y%m%d', event_date)." : "");
      return { ty: r, f: function (env) {
        var v = []; for (var i = 0; i < k; i++) { v[i] = a[i].f(env); if (v[i] === null) return null; }
        try { return fn[3].apply(null, v); } catch (e) { if (e instanceof SqlError && e.pos === undefined) e.pos = n.pos; throw e; }
      } };
    }

    /* ---- queries ---- */
    function hasAgg(n) { if (!n || typeof n !== "object") return false; if (Array.isArray(n)) return n.some(hasAgg); if (n.t === "call" && AGGS[n.name]) return true; if (n.t === "sub" || n.t === "exists") return false; return Object.keys(n).some(function (k) { return k !== "q" && hasAgg(n[k]); }); }
    /** swap: names from SELECT may be used in GROUP BY / HAVING / ORDER BY, so replace them by their expression. */
    function swap(n, map) {
      if (!n || typeof n !== "object") return n;
      if (Array.isArray(n)) return n.map(function (x) { return swap(x, map); });
      if (n.t === "id") return map[n.name.toLowerCase()] || n;
      if (n.t === "field" || n.t === "sub" || n.t === "exists" || (n.t === "call" && AGGS[n.name])) return n;
      var o = {}; Object.keys(n).forEach(function (k) { o[k] = k === "q" ? n[k] : swap(n[k], map); }); return o;
    }

    function compileQuery(q, parent, ctes) {
      var own = Object.create(ctes || null);
      q.ctes.forEach(function (c) { own[c.name.toLowerCase()] = memo(compileQuery(c.q, null, own)); });
      var body = q.body, r;
      if (body.items) r = compileSelect(body, parent, own, q.order);
      else {
        r = setOp(body, parent, own);
        if (q.order) {
          var cols = {}; r.cols.forEach(function (c, i) { cols[c.name.toLowerCase()] = { name: c.name, type: c.type, get: function (row) { return row[i]; } }; });
          var keys = q.order.map(function (o) { if (o.e.t === "lit" && o.e.ty === "INT64") return ordinal(o, r.cols.length, function (i) { return function (env) { return env.r[0][i]; }; }); return { f: comp(o.e, { srcs: [{ cols: cols }], parent: null }, { where: "ORDER BY clause", ctes: own }).f, desc: o.desc }; });
          var base = r.run; r = { cols: r.cols, outer: r.outer, run: function (env) { return sortBy(base(env).map(function (row) { return { row: row, env: { r: [row] } }; }), keys).map(function (x) { return x.row; }); } };
        }
      }
      if (q.limit === undefined) return r;
      return { cols: r.cols, outer: r.outer, run: function (env) { return r.run(env).slice(q.offset || 0, (q.offset || 0) + q.limit); } };
    }
    function memo(c) { var rows = null; return { cols: c.cols, run: function (env) { return rows || (rows = c.run(env)); } }; }
    function setOp(b, parent, ctes) {
      if (b.items) return compileSelect(b, parent, ctes);
      if (b.nested) return compileQuery(b.nested, parent, ctes);
      var l = setOp(b.a, parent, ctes), r = setOp(b.b, parent, ctes);
      if (l.cols.length !== r.cols.length) fail("Queries in UNION ALL have mismatched column count; query 1 has " + l.cols.length + " columns, query 2 has " + r.cols.length + " columns", b);
      var cols = l.cols.map(function (c, i) { var t = common(c.type, r.cols[i].type); if (t === undefined) fail("Column " + (i + 1) + " in UNION ALL has incompatible types: " + short(c.type) + ", " + short(r.cols[i].type), b); return { name: c.name, type: t }; });
      return { cols: cols, outer: l.outer || r.outer, run: function (env) { var x = l.run(env).concat(r.run(env)); return b.all ? x : distinct(x); } };
    }
    function distinct(rows) { var seen = {}; return rows.filter(function (r) { var k = JSON.stringify(r); return seen[k] ? false : (seen[k] = true); }); }
    function ordinal(o, n, f) { if (o.e.v < 1 || o.e.v > n) fail("ORDER BY column number item is out of range. It is " + o.e.v + " but should be between 1 and " + n, o.e); return { f: f(o.e.v - 1), desc: o.desc }; }
    function sortBy(list, keys) {
      list.forEach(function (x) { x.key = keys.map(function (k) { return k.f(x.env); }); });
      return list.map(function (x, i) { x.i = i; return x; }).sort(function (a, b) { for (var i = 0; i < keys.length; i++) { var c = cmpVals(a.key[i], b.key[i]); if (c) return keys[i].desc ? -c : c; } return a.i - b.i; });
    }

    /** compileFrom: turns FROM into scope (names) + run(env) → list of row combinations. */
    function compileFrom(srcs, scope, ctes, whereNode) {
      var steps = [];
      srcs.forEach(function (s, i) {
        var src = { alias: s.alias, cols: {} }, get, corr = false;
        if (s.kind === "table" && ctes && ctes[s.name.toLowerCase()]) s = Object.assign({}, s, { kind: "cte", c: ctes[s.name.toLowerCase()] });
        if (s.kind === "table") {
          var tb = db.open(s.name);
          if (!tb && i && lookup(s.name.split(".")[0], scope)) fail("Not found: Table " + s.name, s, "To open a list, write UNNEST(" + s.name + ").");
          if (!tb) fail("Not found: Table " + s.name + (s.name.indexOf(".") < 0 ? ' must be qualified with a dataset (e.g. dataset.table)' : " was not found"), s, "This practice page has one dataset: `" + db.address + "`.");
          src.table = true; src.alias = s.alias || s.name.split(".").pop();
          Object.keys(db.schema).forEach(function (k) { src.cols[k] = { name: k, type: db.schema[k] }; });
          if (tb.wildcard) src.cols._table_suffix = { name: "_TABLE_SUFFIX", type: "STRING", hidden: true, get: function (r) { return r === null ? null : r.event_date.slice(tb.cut); } };
          tb.tables.forEach(function (x) { stats.total++; });
          src.tb = tb;
        } else if (s.kind === "query" || s.kind === "cte") {
          var c = s.c || compileQuery(s.q, null, ctes);
          if (s.kind === "cte") src.alias = s.alias || s.name;
          c.cols.forEach(function (x, j) { src.cols[x.name.toLowerCase()] = { name: x.name, type: x.type, get: function (r) { return r === null ? null : r[j]; } }; });
          get = once(function () { return c.run(null); });
        } else {
          var u = comp(s.e, scope, { where: "FROM clause", ctes: ctes }), el = u.ty && u.ty.array;
          if (!el) fail("Values referenced in UNNEST must be arrays. UNNEST contains expression of type " + short(u.ty), s, "UNNEST only opens lists: event_params or items.");
          if (el.struct) Object.keys(el.struct).forEach(function (k) { src.cols[k] = { name: k, type: el.struct[k] }; });
          src.value = el;
          if (s.offset) src.cols[s.offset.toLowerCase()] = { name: s.offset, type: "INT64", key: " o" };
          corr = true;
          get = function (env) { var l = u.f(env) || []; return !el.struct ? l.map(function (v, k) { return { "": v, " o": k }; }) : s.offset ? l.map(function (v, k) { return Object.assign({ " o": k }, v); }) : l; };
        }
        scope.srcs.push(src);
        var step = { join: s.join || "", get: get, src: src, corr: corr, i: i };
        if (s.using) {
          scope.merged = scope.merged || {};
          step.hash = s.using.map(function (n) {
            var l = n.toLowerCase(), j; for (j = 0; j < i && !scope.srcs[j].cols[l]; j++);
            if (j === i || !src.cols[l]) fail("Column " + n + " in USING clause not found on " + (j === i ? "left" : "right") + " side of join", s);
            scope.merged[l] = 1; mark(scope.srcs[j], l); mark(src, l);
            return [reader(scope.srcs[j].cols[l], j), reader(src.cols[l], i)];
          });
        }
        if (s.on) {
          step.on = bool(s.on, scope, { where: "JOIN ON clause", ctes: ctes }, "JOIN ON clause");
          step.hash = conj(s.on).map(function (e) {   // a.x = b.y can use a quick index instead of comparing every pair
            if (e.t !== "bin" || e.op !== "=") return null;
            var A = refs(e.a, scope), B = refs(e.b, scope), cx = { where: "JOIN ON clause", ctes: ctes };
            if (!A || !B) return null;
            var only = function (r) { return r.length && r.every(function (x) { return x === i; }); }, none = function (r) { return r.length && r.indexOf(i) < 0; };
            if (only(B) && none(A)) return [comp(e.a, scope, cx).f, comp(e.b, scope, cx).f];
            if (only(A) && none(B)) return [comp(e.b, scope, cx).f, comp(e.a, scope, cx).f];
            return null;
          }).filter(Boolean);
        }
        steps.push(step);
      });
      // Daily tables that the _TABLE_SUFFIX filter rules out are never opened (that is why the filter saves money).
      steps.forEach(function (st) {
        if (!st.src.tb) return;
        var tests = conj(whereNode).filter(function (e) { var c = canon(e, scope); return !/\{t="(sub|exists)"/.test(c) && /_table_suffix/.test(c) && (c.match(/[@?][^;\]}]*/g) || []).every(function (x) { return x === "@0/" + st.i + ":_table_suffix"; }); })
          .map(function (e) { return comp(e, scope, { where: "WHERE clause", ctes: ctes }).f; });
        st.get = once(function () {
          var rows = [];
          st.src.tb.tables.forEach(function (tb) {
            var r = []; r[st.i] = { event_date: tb.day };
            if (tests.every(function (f) { return f({ r: r }) === true; })) { stats.tables[tb.day] = 1; Array.prototype.push.apply(rows, tb.rows); }
          });
          return rows;
        });
      });
      return function (outer) {
        var cur = [{ r: [], p: outer }];
        steps.forEach(function (st) {
          var next = [], idx = null, rows = st.corr ? null : st.get();
          if (st.hash && st.hash.length && !st.corr) { idx = new Map(); rows.forEach(function (row) { var r = []; r[st.i] = row; var k = keyOf(st.hash, 1, { r: r, p: outer }); if (k !== null) { if (!idx.has(k)) idx.set(k, []); idx.get(k).push(row); } }); }
          cur.forEach(function (env) {
            var list = st.corr ? st.get(env) : rows, hit = false;
            if (idx) { var k = keyOf(st.hash, 0, env); list = k === null ? [] : idx.get(k) || []; }
            for (var j = 0; j < list.length; j++) {
              if (++stats.built > BUDGET) fail("Query exceeded resource limits", undefined, "The join makes too many row combinations. Join on a column that matches few rows, or filter the dates first.");
              var e = { r: env.r.concat([list[j]]), p: outer };
              if (!st.on || st.on(e) === true) { next.push(e); hit = true; }
            }
            if (!hit && st.join === "LEFT") next.push({ r: env.r.concat([null]), p: outer });
          });
          cur = next;
        });
        return cur;
      };
    }
    function mark(src, l) { if (src.table) stats.columns[src.cols[l].name] = 1; }
    function reader(col, i) { var g = col.get || function (r) { return r === null ? null : r[col.key || col.name]; }; return function (env) { return g(env.r[i]); }; }
    function keyOf(h, side, env) { var k = []; for (var i = 0; i < h.length; i++) { var v = h[i][side](env); if (v === null) return null; k.push(v); } return JSON.stringify(k); }
    function conj(n) { return !n ? [] : n.t === "bin" && n.op === "AND" ? conj(n.a).concat(conj(n.b)) : [n]; }
    function refs(n, scope) { var c = canon(n, scope); if (/\{t="(sub|exists)"/.test(c)) return null; return (c.match(/@\d+\/\d+:/g) || []).map(function (x) { var m = /@(\d+)\/(\d+)/.exec(x); return +m[1] ? -1 : +m[2]; }); }

    function compileSelect(s, parent, ctes, order) {
      var scope = { srcs: [], parent: parent, aliases: {} };
      s.items.forEach(function (it) { if (it.alias) scope.aliases[it.alias.toLowerCase()] = 1; });
      var from = s.from ? compileFrom(s.from, scope, ctes, s.where) : function (outer) { return [{ r: [], p: outer }]; };
      var where = s.where && bool(s.where, scope, { where: "WHERE clause", ctes: ctes }, "WHERE clause");
      scope.aliases = null;

      // SELECT * → one item per visible column
      var items = [];
      s.items.forEach(function (it) {
        if (!it.star) return items.push(it);
        if (!s.from) fail("SELECT * must have a FROM clause", it);
        var of = it.of && chain(it.of), found = false;
        scope.srcs.forEach(function (src) {
          if (of && !(of.path.length === 0 && (src.alias || "").toLowerCase() === of.id.name.toLowerCase())) return;
          found = true;
          Object.keys(src.cols).forEach(function (k) { var c = src.cols[k]; if (!c.hidden && it.except.indexOf(k) < 0) items.push({ e: src.alias && !/[^a-z0-9_]/i.test(src.alias) ? { t: "field", e: { t: "id", name: src.alias, pos: it.pos }, name: c.name, pos: it.pos } : { t: "id", name: c.name, pos: it.pos }, alias: c.name, pos: it.pos, auto: true }); });
        });
        if (!found) {
          var ty = comp(it.of, scope, { ctes: ctes }).ty; if (!ty || !ty.struct) fail("Dot-star is not supported for type " + short(ty), it);
          Object.keys(ty.struct).forEach(function (k) { items.push({ e: { t: "field", e: it.of, name: k, pos: it.pos }, alias: k, pos: it.pos }); });
        }
      });

      var map = {}; items.forEach(function (it) { if (it.alias && !it.auto) map[it.alias.toLowerCase()] = it.e; });
      var having = s.having && swap(s.having, map);
      var orderE = (order || []).map(function (o) { return { e: o.e.t === "lit" ? o.e : swap(o.e, map), desc: o.desc }; });
      var grouped = !!s.group || hasAgg(items.map(function (i) { return i.e; })) || hasAgg(having) || hasAgg(orderE.map(function (o) { return o.e; }));
      if (having && !grouped) fail("The HAVING clause requires GROUP BY or aggregation to be present", s.having, "To filter single events use WHERE.");

      var out = scope, keyF = [];
      if (grouped) {
        out = { srcs: scope.srcs, merged: scope.merged, parent: parent, agg: { keys: [], list: [], rowScope: scope } };
        (s.group || []).forEach(function (g) {
          var e = g;
          if (g.t === "lit" && g.ty === "INT64") { if (!items[g.v - 1]) fail("GROUP BY column number item is out of range. It is " + g.v + " but should be between 1 and " + items.length, g); e = items[g.v - 1].e; }
          else if (g.t === "id" && map[g.name.toLowerCase()]) e = map[g.name.toLowerCase()];
          if (hasAgg(e)) fail("Aggregate functions are not allowed in GROUP BY", g, "Group by the plain column (such as event_name), not by the count.");
          var c = comp(e, scope, { where: "GROUP BY clause", ctes: ctes });
          if (c.ty && typeof c.ty !== "string") fail("Grouping by expressions of type " + (c.ty.array ? "ARRAY" : "STRUCT") + " is not allowed", g, c.ty.array ? "This is a list. Open it with UNNEST first." : "Pick one field inside it with a dot, such as geo.country.");
          out.agg.keys.push({ canon: canon(e, scope), ty: c.ty }); keyF.push(c.f);
        });
      }
      var ctx = { where: "SELECT list", ctes: ctes };
      var auto = 0, cols = [], fs = items.map(function (it) {
        var c = comp(it.e, out, ctx), nm = it.alias || (it.e.t === "id" || it.e.t === "field" ? it.e.name : "f" + auto++ + "_");
        cols.push({ name: nm, type: c.ty === null ? "INT64" : c.ty }); return c.f;
      });
      var hav = having && bool(having, out, { where: "HAVING clause", ctes: ctes }, "HAVING clause");
      var keys = orderE.map(function (o) {
        if (o.e.t === "lit" && o.e.ty === "INT64") return ordinal(o, fs.length, function (i) { return fs[i]; });
        var c = comp(o.e, out, { where: "ORDER BY clause", ctes: ctes });
        if (c.ty && typeof c.ty !== "string") fail("ORDER BY does not support expressions of type " + (c.ty.array ? "ARRAY" : "STRUCT"), o.e, "Sort by one simple value.");
        return { f: c.f, desc: o.desc };
      });
      if (s.distinct) cols.forEach(function (c) { if (typeof c.type !== "string") fail("Column " + c.name + " of type " + (c.type.array ? "ARRAY" : "STRUCT") + " cannot be used in SELECT DISTINCT", s); });

      return { cols: cols, outer: parent !== null, run: function (outer) {
        var envs = from(outer);
        if (where) envs = envs.filter(function (e) { return where(e) === true; });
        if (grouped) {
          var groups = new Map();
          if (!keyF.length) groups.set("", { k: [], rows: envs });
          else envs.forEach(function (e) { var k = keyF.map(function (f) { return f(e); }), id = JSON.stringify(k), g = groups.get(id); if (!g) groups.set(id, (g = { k: k, rows: [] })); g.rows.push(e); });
          envs = Array.from(groups.values()).map(function (g) { return { k: g.k, a: out.agg.list.map(function (f) { return f(g.rows); }), p: outer }; });
          if (hav) envs = envs.filter(function (e) { return hav(e) === true; });
        }
        var list = envs.map(function (e) { return { env: e }; });
        if (keys.length) list = sortBy(list, keys);
        var rows = list.map(function (x) { return fs.map(function (f) { return f(x.env); }); });
        return s.distinct ? distinct(rows) : rows;
      } };
    }
    this.query = function (q) { return compileQuery(q, null, null); };
  }
  // NULL is the smallest value: first when ascending, last when descending (as in BigQuery).
  function cmpVals(a, b) { if (a === b) return 0; if (a === null) return -1; if (b === null) return 1; return a < b ? -1 : a > b ? 1 : 0; }

  /** run(text, db): the one function the SQL Lab calls. */
  function run(text, db) {
    try {
      var c = new Compiler(db), q = c.query(parse(text)), rows = q.run(null);
      return { cols: q.cols, rows: rows, stats: { tables: Object.keys(c.stats.tables).length, total: c.stats.total, columns: Object.keys(c.stats.columns).filter(function (x) { return x !== "_TABLE_SUFFIX"; }) } };
    } catch (e) {
      if (!(e instanceof SqlError)) throw e;
      if (e.pos !== undefined) { var before = text.slice(0, e.pos).split("\n"); e.line = before.length; e.col = before[before.length - 1].length + 1; }
      throw e;
    }
  }

  FN.sql = { run: run, parse: parse, SqlError: SqlError, FUNCTIONS: Object.keys(FUNCS).concat(["IF", "IFNULL", "COALESCE", "NULLIF", "CAST", "SAFE_CAST", "EXTRACT"]), AGGREGATES: Object.keys(AGGS) };
})(typeof window !== "undefined" ? window : globalThis);
