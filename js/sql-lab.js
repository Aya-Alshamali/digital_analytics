/* =====================================================================
   FILE: js/sql-lab.js
   PURPOSE (beginner summary):
     The "SQL Lab" page (#/sql). Two parts:
       1. Playground – write BigQuery SQL, press Run, see the result table,
          how many daily tables were read, and a plain-English tip when the
          query has a mistake.
       2. Exercises – 12 tasks from Chapter 5. Your query is run and its
          RESULT is compared with the result of the model answer, so any
          correct way of writing it passes.
     Everything runs in the browser on invented practice data.
   DEPENDENCIES: sql-engine.js (runs the SQL), sql-data.js (the data),
     ui.js, store.js, pages.js (must load before this file).
   ===================================================================== */
(function (root) {
  "use strict";
  var FN = (root.FN = root.FN || {});
  var T = "`bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_*`";
  function step(ev, as) { return "  COUNT(DISTINCT IF(event_name = '" + ev + "', user_pseudo_id, NULL)) AS " + as; }
  var DEC = "WHERE _TABLE_SUFFIX BETWEEN '20201201' AND '20201231'", JAN = "WHERE _TABLE_SUFFIX BETWEEN '20210101' AND '20210131'";
  var PAGE = "  (SELECT value.string_value FROM UNNEST(event_params)\n   WHERE key = 'page_location') AS page";

  /* ---------------- 1. ready-made queries (the lessons use them too) ---------------- */
  var QUERIES = {
    sessions: { name: "Count all sessions (s.19)", sql: "SELECT COUNT(*) AS total_sessions\nFROM " + T + "\nWHERE event_name = 'session_start';" },
    funnel4: { name: "Four-step funnel in one query (s.21)", sql: "SELECT\n" + [step("view_item", "viewed_item"), step("add_to_cart", "added_to_cart"), step("begin_checkout", "began_checkout"), step("purchase", "purchased")].join(",\n") + "\nFROM " + T + ";" },
    params: { name: "Look inside one event's list (s.32)", sql: "-- One event opened into rows: one line per detail\nSELECT event_name, p.key, p.value.string_value, p.value.int_value\nFROM " + T + ",\n  UNNEST(event_params) AS p\nLIMIT 5;" },
    q1: { name: "Query 1: event counts, January 2021 (s.40)", sql: "SELECT\n  event_name,\n  COUNT(*) AS event_count,\n  COUNT(DISTINCT user_pseudo_id) AS users\nFROM " + T + "\n" + JAN + "\nGROUP BY event_name\nORDER BY event_count DESC;" },
    q2: { name: "Query 2: top pages, first week of 2021 (s.42)", sql: "SELECT\n" + PAGE + ",\n  COUNT(*) AS page_views\nFROM " + T + "\nWHERE _TABLE_SUFFIX BETWEEN '20210101' AND '20210107'\n  AND event_name = 'page_view'\nGROUP BY page\nORDER BY page_views DESC\nLIMIT 20;" },
    daily: { name: "Example 1: visitors per day, December 2020 (s.44)", sql: "SELECT\n  event_date,  -- the day\n  COUNT(DISTINCT user_pseudo_id) AS users,  -- each visitor once\n  COUNTIF(event_name = 'page_view') AS page_views  -- all pages seen\nFROM " + T + "\n" + DEC + "\nGROUP BY event_date\nORDER BY event_date;" },
    funnel3: { name: "Example 2: three-step funnel, December 2020 (s.47)", sql: "SELECT\n" + [step("view_item", "viewed_product"), step("add_to_cart", "added_to_cart"), step("purchase", "purchased")].join(",\n") + "\nFROM " + T + "\n" + DEC + ";" },
    device: { name: "Example 2 extended: funnel per device (s.50)", sql: "SELECT\n  device.category AS device,\n" + [step("view_item", "viewed_product"), step("add_to_cart", "added_to_cart"), step("purchase", "purchased")].join(",\n") + ",\n  ROUND(100 * SAFE_DIVIDE(\n    COUNT(DISTINCT IF(event_name = 'purchase', user_pseudo_id, NULL)),\n    COUNT(DISTINCT IF(event_name = 'view_item', user_pseudo_id, NULL))), 1) AS pct_viewers_who_bought\nFROM " + T + "\n" + DEC + "\nGROUP BY device\nORDER BY viewed_product DESC;" },
    source: { name: "Sessions by source / medium (my version, not in the slides)", sql: "SELECT\n  traffic_source.source,\n  traffic_source.medium,\n  COUNT(DISTINCT CONCAT(user_pseudo_id, '-', CAST(\n    (SELECT value.int_value FROM UNNEST(event_params)\n     WHERE key = 'ga_session_id') AS STRING))) AS sessions\nFROM " + T + "\n" + JAN + "\nGROUP BY traffic_source.source, traffic_source.medium\nORDER BY sessions DESC;" },
    products: { name: "Best-selling products (my version, not in the slides)", sql: "SELECT\n  item.item_name,\n  SUM(item.quantity) AS units_sold,\n  ROUND(SUM(item.item_revenue), 2) AS revenue\nFROM " + T + ",\n  UNNEST(items) AS item  -- one row per product\nWHERE event_name = 'purchase'\nGROUP BY item.item_name\nORDER BY revenue DESC\nLIMIT 5;" }
  };

  /* ---------------- 2. exercises ---------------- */
  // sort = the column (0 = first) that the task asks to sort by. "own" = task written for FocusNest, not taken from a slide.
  var EXERCISES = [
    { id: "s1", title: "Count the sessions", ref: "s.19", task: "How many sessions are in the whole dataset? Return one number.",
      start: "SELECT \nFROM " + T + "\nWHERE ", hint: "Every visit creates exactly one session_start event, so count the rows where event_name = 'session_start'.",
      answer: QUERIES.sessions.sql, why: "Without WHERE you would count every event. The filter leaves one row per visit." },
    { id: "s2", title: "People, not purchases", ref: "s.47", own: true, task: "How many different people bought something (event purchase) in the whole dataset? Return one number.",
      start: "SELECT \nFROM " + T + "\nWHERE ", hint: "COUNT(*) counts purchases. One person can buy twice, so count each user_pseudo_id once with COUNT(DISTINCT …).",
      answer: "SELECT COUNT(DISTINCT user_pseudo_id) AS buyers\nFROM " + T + "\nWHERE event_name = 'purchase';", why: "Rows are events. COUNT(DISTINCT user_pseudo_id) turns them into people." },
    { id: "s3", title: "Users per country", ref: "s.30", own: true, sort: 1, task: "Show each country and its number of users, largest first. Columns: country, users.",
      start: "SELECT\n  \nFROM " + T + "\nGROUP BY \nORDER BY ", hint: "country sits inside the geo record, so read it with a dot: geo.country. Sort with DESC.",
      answer: "SELECT\n  geo.country,\n  COUNT(DISTINCT user_pseudo_id) AS users\nFROM " + T + "\nGROUP BY geo.country\nORDER BY users DESC;", why: "geo is a RECORD, so a dot is enough. No UNNEST is needed." },
    { id: "s4", title: "Query 1: event health check", ref: "s.40", sort: 1, task: "For January 2021 show each event, how often it happened and how many users triggered it, most frequent first. Columns: event_name, event_count, users.",
      start: "SELECT\n  event_name,\n  \nFROM " + T + "\nWHERE _TABLE_SUFFIX BETWEEN '' AND ''\nGROUP BY \nORDER BY ", hint: "January is '20210101' to '20210131'. COUNT(*) gives how often, COUNT(DISTINCT user_pseudo_id) gives how many users.",
      answer: QUERIES.q1.sql, why: "The date filter means only 31 daily tables are read. Look at the line under your result." },
    { id: "s5", title: "Four counts in one query", ref: "s.21", task: "For the whole dataset, count the users who did each step: view_item, add_to_cart, begin_checkout, purchase. One row, four columns in that order.",
      start: "SELECT\n  COUNT(DISTINCT IF(event_name = 'view_item', user_pseudo_id, NULL)) AS viewed_item,\n  \nFROM " + T + ";", hint: "Repeat the first line three more times. Change only the event name and the column name.",
      answer: QUERIES.funnel4.sql, why: "This is conditional aggregation. WHERE would leave one step only; IF inside COUNT lets one query count all four (slide 23)." },
    { id: "s6", title: "Visitors per day", ref: "s.44", sort: 0, task: "For December 2020 show each day with its users and its page views, from the 1st to the 31st. Columns: event_date, users, page_views. Which day is the spike?",
      start: "SELECT\n  event_date,\n  \nFROM " + T + "\nWHERE \nGROUP BY \nORDER BY ", hint: "COUNTIF(event_name = 'page_view') counts only page views, while COUNT(DISTINCT user_pseudo_id) counts visitors.",
      answer: QUERIES.daily.sql, why: "The spike is 8 December, as on slide 46. Weekends are lower than weekdays." },
    { id: "s7", title: "Filter the groups", ref: "s.39", own: true, sort: 1, task: "Show only the events that happened more than 1,000 times in the whole dataset, largest first. Columns: event_name, events.",
      start: "SELECT event_name, COUNT(*) AS events\nFROM " + T + "\nGROUP BY event_name\n", hint: "WHERE cannot use COUNT, because it runs before the grouping. HAVING filters the groups after it.",
      answer: "SELECT event_name, COUNT(*) AS events\nFROM " + T + "\nGROUP BY event_name\nHAVING COUNT(*) > 1000\nORDER BY events DESC;", why: "WHERE filters single events; HAVING filters groups." },
    { id: "s8", title: "Repair the broken query", ref: "s.39", own: true, task: "This query should count the page views of the page titled Winter Sale, but it fails. Press Check to read the error, then fix it. Return one number.",
      start: "SELECT\n  (SELECT value.string_value FROM UNNEST(event_params)\n   WHERE key = 'page_title') AS page,\n  COUNT(*) AS page_views\nFROM " + T + "\nWHERE event_name = 'page_view'\n  AND page = 'Winter Sale';", hint: "WHERE runs before SELECT, so it does not know the name page. Put the whole (SELECT … UNNEST …) expression in WHERE and keep only COUNT(*) in SELECT.",
      answer: "SELECT COUNT(*) AS page_views\nFROM " + T + "\nWHERE event_name = 'page_view'\n  AND (SELECT value.string_value FROM UNNEST(event_params)\n       WHERE key = 'page_title') = 'Winter Sale';", why: "An alias from SELECT does not exist yet when WHERE runs. Building page in a WITH step first works too." },
    { id: "s9", title: "Query 2: top pages", ref: "s.42", sort: 1, task: "Show the 5 most viewed pages (page_location) in the first week of 2021, 1 to 7 January. Columns: page, page_views.",
      start: "SELECT\n  (SELECT value.   FROM UNNEST(event_params)\n   WHERE key = '') AS page,\n  COUNT(*) AS page_views\nFROM " + T + "\nWHERE \nGROUP BY page\nORDER BY page_views DESC\nLIMIT 5;", hint: "page_location is text, so use string_value. Also keep only event_name = 'page_view', or scrolls are counted as well.",
      answer: QUERIES.q2.sql.replace("LIMIT 20", "LIMIT 5"), why: "UNNEST opens the list, WHERE key picks one line, and value.string_value takes its text." },
    { id: "s10", title: "Is the funnel worse on mobile?", ref: "s.50", sort: 1, task: "For December 2020 show, per device category: viewers (view_item), buyers (purchase), and the % of viewers who bought, with one decimal. Most viewers first. Columns: device, viewed_product, purchased, pct.",
      start: "SELECT\n  device.category AS device,\n" + step("view_item", "viewed_product") + ",\n  \nFROM " + T + "\n" + DEC + "\nGROUP BY device\nORDER BY viewed_product DESC;", hint: "The percentage is ROUND(100 * SAFE_DIVIDE(buyers, viewers), 1). Write the two COUNT(DISTINCT IF(…)) expressions again inside it.",
      answer: "SELECT\n  device.category AS device,\n" + step("view_item", "viewed_product") + ",\n" + step("purchase", "purchased") + ",\n  ROUND(100 * SAFE_DIVIDE(\n    COUNT(DISTINCT IF(event_name = 'purchase', user_pseudo_id, NULL)),\n    COUNT(DISTINCT IF(event_name = 'view_item', user_pseudo_id, NULL))), 1) AS pct\nFROM " + T + "\n" + DEC + "\nGROUP BY device\nORDER BY viewed_product DESC;", why: "SAFE_DIVIDE gives NULL instead of an error when a device has no viewers. Desktop and mobile are almost equal, so mobile is not worse, as on slide 52. Tablet has too few people to judge." },
    { id: "s11", title: "Sessions by source and medium", ref: "s.31", own: true, sort: 2, task: "For January 2021 show the sessions per first traffic source and medium, largest first. Count each user + ga_session_id pair once. Columns: source, medium, sessions.",
      start: "SELECT\n  traffic_source.source,\n  traffic_source.medium,\n  \nFROM " + T + "\n" + JAN + "\nGROUP BY \nORDER BY ", hint: "ga_session_id is only unique per user, so join the two: CONCAT(user_pseudo_id, '-', CAST((SELECT value.int_value … ) AS STRING)), then COUNT(DISTINCT …).",
      answer: QUERIES.source.sql, why: "Two users can share a ga_session_id, so counting it alone gives too few sessions. Slide 37 lists this query, but the slides do not show it, so the answer is FocusNest's." },
    { id: "s12", title: "Best-selling products", ref: "s.30", own: true, sort: 2, task: "From purchase events in the whole dataset, show the 5 products with the most revenue. Columns: item_name, units_sold (sum of quantity), revenue (sum of item_revenue).",
      start: "SELECT\n  item.item_name,\n  \nFROM " + T + ",\n  UNNEST(items) AS item\nWHERE \nGROUP BY item.item_name\nORDER BY \nLIMIT 5;", hint: "UNNEST(items) after FROM gives one row per product. Then SUM(item.quantity) and SUM(item.item_revenue).",
      answer: QUERIES.products.sql, why: "One purchase can hold several products, so items must be opened in FROM. Slide 37 lists this query, but the slides do not show it, so the answer is FocusNest's." }
  ];

  /* ---------------- 3. running and checking (also used by tests/sql-lab-check.js) ---------------- */
  function run(sql) { return FN.sql.run(sql, FN.sqlData.db()); }
  function same(a, b) { return typeof a === "number" && typeof b === "number" ? Math.abs(a - b) < 1e-6 : JSON.stringify(a) === JSON.stringify(b); }
  function sameRow(a, b) { return a.every(function (v, i) { return same(v, b[i]); }); }

  /**
   * FUNCTION: grade(exercise, sql)
   * PURPOSE: compares the RESULT of the student's query with the model answer's result.
   *   Column names do not matter; the number of columns and their order do.
   * RETURNS: { pass, result, message } or { pass:false, error } when the query has a mistake.
   */
  function grade(ex, sql) {
    var r, want = run(ex.answer);
    try { r = run(sql); } catch (e) { if (!(e instanceof FN.sql.SqlError)) throw e; return { pass: false, error: e }; }
    function no(m) { return { pass: false, result: r, message: m }; }
    if (!r.stats.tables) return no("The query runs, but it does not read any event. Use the table in FROM and check the dates.");
    if (r.cols.length !== want.cols.length) return no("The query runs, but it returns " + plural(r.cols.length, "column") + ". The task needs " + want.cols.length + ".");
    if (r.rows.length !== want.rows.length) return no("The query runs, but it returns " + plural(r.rows.length, "row") + " instead of " + want.rows.length + ". Check the filters (dates, event name), GROUP BY and LIMIT.");
    var left = want.rows.slice(), all = r.rows.every(function (row) { for (var i = 0; i < left.length; i++) if (sameRow(row, left[i])) { left.splice(i, 1); return true; } return false; });
    if (!all) {
      var bad = want.cols.map(function (c, i) { return i; }).filter(function (i) { var a = r.rows.map(function (x) { return JSON.stringify(x[i]); }).sort().join(), b = want.rows.map(function (x) { return JSON.stringify(x[i]); }).sort().join(); return a !== b; });
      return no("The shape is right, but the values are different" + (bad.length ? " in column " + bad.map(function (i) { return i + 1 + " (" + r.cols[i].name + ")"; }).join(", ") : "") + ". Check what you count, the filters and the column order.");
    }
    if (ex.sort !== undefined && !r.rows.every(function (row, i) { return same(row[ex.sort], want.rows[i][ex.sort]); })) return no("The values are right, but the order is not. Look at ORDER BY (DESC = largest first).");
    return { pass: true, result: r, message: "Correct! Your result matches." };
  }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

  var pending = null;   // a query sent from a lesson ("Open in SQL Lab")
  FN.sqlLab = {
    QUERIES: QUERIES, EXERCISES: EXERCISES, grade: grade, run: run,
    /** open(sql): goes to the SQL Lab with this query in the playground. */
    open: function (sql) { pending = sql; location.hash = "#/sql"; }
  };

  /* ---------------- 4. the page ---------------- */
  if (!FN.pages) return;   // tests load this file without the UI
  var esc = FN.esc, cur = 0, MAXROWS = 100;
  var INSERT = [["table address", T], ["COUNT(*)", "COUNT(*)"], ["COUNT(DISTINCT …)", "COUNT(DISTINCT user_pseudo_id)"], ["dates", "_TABLE_SUFFIX BETWEEN '20201201' AND '20201231'"], ["UNNEST text", "(SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'page_location')"], ["UNNEST number", "(SELECT value.int_value FROM UNNEST(event_params) WHERE key = 'ga_session_id')"], ["GROUP BY", "GROUP BY "], ["ORDER BY", "ORDER BY "]];

  function cell(v, type) {
    if (v === null || v === undefined) return '<td class="nul">null</td>';
    if (typeof v === "object") return '<td><code class="nest">' + esc(JSON.stringify(v)) + "</code></td>";
    if (typeof v === "number") return '<td class="n">' + (type === "TIMESTAMP" ? esc(new Date(v / 1000).toISOString().replace("T", " ").replace("Z", " UTC")) : type === "FLOAT64" ? esc(String(Number.isInteger(v) ? v + ".0" : +v.toFixed(6))) : v) + "</td>";
    return "<td>" + esc(String(v)) + "</td>";
  }
  function table(r) {
    if (!r.rows.length) return '<p class="rx-msg hint">' + FN.icon("info") + " The query works, but no row matches. Check the spelling inside the quotes and the dates (1 Nov 2020 – 31 Jan 2021).</p>";
    return '<div class="sq-scroll" tabindex="0" role="region" aria-label="Query result"><table class="sq-table"><thead><tr><th scope="col" class="rn">Row</th>' + r.cols.map(function (c) { return '<th scope="col">' + esc(c.name) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      r.rows.slice(0, MAXROWS).map(function (row, i) { return '<tr><td class="rn">' + (i + 1) + "</td>" + row.map(function (v, j) { return cell(v, r.cols[j].type); }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function facts(r) {
    var s = r.stats;
    return '<p class="muted small">' + plural(r.rows.length, "row") + (r.rows.length > MAXROWS ? " (first " + MAXROWS + " shown)" : "") + (s.total ? " · read " + s.tables + " of " + plural(s.total, "daily table") + " · " + plural(s.columns.length, "column") + " read" + (s.columns.length ? ": " + esc(s.columns.join(", ")) : "") : "") + "</p>" +
      (s.total > 1 && s.tables === s.total ? '<p class="muted small">' + FN.icon("info") + " No date filter, so every daily table was read. In real BigQuery a _TABLE_SUFFIX filter makes this cheaper; LIMIT does not.</p>" : "");
  }
  function errorBox(e) {
    return '<div class="sq-err" role="alert"><p class="rx-msg bad">' + FN.icon("circle-x") + "<span>" + esc(e.message) + (e.line ? " <strong>(line " + e.line + ", position " + e.col + ")</strong>" : "") + "</span></p>" + (e.tip ? '<p class="rx-msg hint">' + FN.icon("lightbulb") + "<span>" + esc(e.tip) + "</span></p>" : "") + "</div>";
  }
  function show(out, sql) {
    try { var r = run(sql); out.innerHTML = table(r) + facts(r); }
    catch (e) { if (!(e instanceof FN.sql.SqlError)) throw e; out.innerHTML = errorBox(e); }
    FN.icons();
  }
  function grow(el) { el.style.height = "auto"; el.style.height = Math.min(520, el.scrollHeight + 20) + "px"; }
  function runKey(el, f) { el.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); f(); } }); }

  function drawExercise() {
    var ex = EXERCISES[cur], solved = FN.store.get().sqlSolved || {}, box = document.getElementById("sqEx"), draft = (FN.store.get().sqlDrafts || {})[ex.id];
    box.innerHTML =
      '<div class="rx-dots" role="group" aria-label="Exercises">' + EXERCISES.map(function (e, i) {
        return '<button class="rx-dot' + (i === cur ? " on" : "") + (solved[e.id] ? " done" : "") + '" data-ex="' + i + '"' + (i === cur ? ' aria-current="true"' : "") + ' aria-label="Exercise ' + (i + 1) + ": " + esc(e.title) + (solved[e.id] ? ", solved" : "") + '">' + (solved[e.id] ? FN.icon("check") : i + 1) + "</button>";
      }).join("") + '<span class="muted small">' + Object.keys(solved).length + " of " + EXERCISES.length + " solved</span></div>" +
      "<h3>" + (cur + 1) + ". " + esc(ex.title) + ' <span class="chip-slide inline">' + ex.ref + "</span></h3><p>" + esc(ex.task) + "</p>" +
      (ex.own ? '<p class="muted small">Practice task written for FocusNest from the ideas on this slide. It is not one of the lecture\'s own queries.</p>' : "") +
      '<label class="rx-field"><span class="sr-only">Your query</span><textarea id="sqAns" class="rx-input sq-code" rows="6" spellcheck="false" autocomplete="off" autocapitalize="off">' + esc(draft === undefined ? ex.start : draft) + "</textarea></label>" +
      '<div class="row"><button class="btn btn-primary" id="sqCheck">' + FN.icon("check-check") + " Check</button>" +
      '<button class="btn btn-soft" id="sqHint">' + FN.icon("lightbulb") + " Hint</button>" +
      '<button class="btn btn-ghost" id="sqShow">' + FN.icon("eye") + " Show answer</button>" +
      '<button class="btn btn-ghost" id="sqReset">' + FN.icon("rotate-ccw") + " Start again</button></div>" +
      '<div id="sqFeedback" aria-live="polite"></div>' +
      '<div class="row rx-nav"><button class="btn btn-ghost" id="sqPrev"' + (cur ? "" : " disabled") + ">" + FN.icon("arrow-left") + " Previous</button>" +
      '<button class="btn btn-ghost" id="sqNext"' + (cur < EXERCISES.length - 1 ? "" : " disabled") + ">Next " + FN.icon("arrow-right") + "</button></div>";
    FN.icons();
    var inp = document.getElementById("sqAns"), fb = document.getElementById("sqFeedback");
    grow(inp); runKey(inp, check);
    function save(v) { FN.store.update(function (s) { s.sqlDrafts = s.sqlDrafts || {}; if (v === undefined) delete s.sqlDrafts[ex.id]; else s.sqlDrafts[ex.id] = v; }); }
    inp.oninput = function () { grow(inp); save(inp.value); };
    document.getElementById("sqCheck").onclick = check;
    document.getElementById("sqHint").onclick = function () { fb.innerHTML = '<p class="rx-msg hint">' + FN.icon("lightbulb") + "<span>" + esc(ex.hint) + "</span></p>"; FN.icons(); };
    document.getElementById("sqShow").onclick = function () { fb.innerHTML = '<div class="rx-answer"><span class="eyebrow">' + (ex.own ? "Model answer (FocusNest)" : "Based on the slides (" + ex.ref + ")") + '</span><pre class="code">' + esc(ex.answer) + "</pre><p>" + esc(ex.why) + "</p></div>"; };
    document.getElementById("sqReset").onclick = function () { save(); drawExercise(); };
    document.getElementById("sqPrev").onclick = function () { cur--; drawExercise(); };
    document.getElementById("sqNext").onclick = function () { cur++; drawExercise(); };
    FN.$$("#sqEx [data-ex]").forEach(function (b) { b.onclick = function () { cur = +b.dataset.ex; drawExercise(); }; });

    function check() {
      var g = grade(ex, inp.value), html = g.error ? errorBox(g.error) :
        '<p class="rx-msg ' + (g.pass ? "good" : "bad") + '">' + FN.icon(g.pass ? "party-popper" : "circle-alert") + "<span>" + esc(g.message) + "</span></p>" + (g.pass ? "<p>" + esc(ex.why) + "</p>" : "") + table(g.result) + facts(g.result);
      if (g.pass && !(FN.store.get().sqlSolved || {})[ex.id]) {
        FN.store.update(function (s) { s.sqlSolved = s.sqlSolved || {}; s.sqlSolved[ex.id] = Date.now(); s.xp += 10; });
        FN.celebrate("Exercise " + (cur + 1) + " solved! +10 XP"); FN.refreshXP && FN.refreshXP();
        drawExercise();   // the dot turns green
      }
      document.getElementById("sqFeedback").innerHTML = html; FN.icons();
    }
  }

  /** schemaHtml: the list of columns, with how to read each kind (slide 28). */
  function schemaHtml() {
    var S = FN.sqlData.SCHEMA;
    function rows(o, depth) {
      return Object.keys(o).map(function (k) {
        var t = o[k], rep = t.array, rec = (rep || t).struct;
        return '<li style="--d:' + depth + '"><code>' + esc(k) + '</code> <span class="pill">' + (rep ? "RECORD, REPEATED" : rec ? "RECORD" : ({ INT64: "INTEGER", FLOAT64: "FLOAT" })[t] || t) + "</span>" + (depth ? "" : rep ? ' <small class="muted">a list: open it with UNNEST</small>' : rec ? ' <small class="muted">read with a dot</small>' : "") + "</li>" + (rec ? rows(rec, depth + 1) : "");
      }).join("");
    }
    return '<ul class="sq-schema">' + rows(S, 0) + "</ul>";
  }

  /** page(): draws the SQL Lab (route #/sql). */
  function page() {
    var V = document.getElementById("view"), keys = Object.keys(QUERIES), first = pending || FN.store.get().sqlPlay || QUERIES.q1.sql, auto = !!pending;
    pending = null;
    V.innerHTML =
      '<header class="page-head"><h1>' + FN.icon("database") + ' SQL Lab</h1><p class="muted">Write the BigQuery queries from Chapter 5 and run them here. No Google account is needed, and everything runs on this device.</p></header>' +
      '<p class="sq-note">' + FN.icon("info") + "<span>The data is a small <strong>invented</strong> shop with the same table address and the main columns of Google's GA4 sample (1 Nov 2020 – 31 Jan 2021). Your numbers will be <strong>smaller than on the slides</strong>. To get the slide numbers, run the slides' queries in real BigQuery.</span></p>" +
      '<section class="card" id="sqPlayCard"><h3>' + FN.icon("flask-conical") + " Playground</h3>" +
      '<div class="rx-top"><label>Load a query<select id="sqPreset"><option value="">Choose…</option>' + keys.map(function (k) { return '<option value="' + k + '">' + esc(QUERIES[k].name) + "</option>"; }).join("") + "</select></label></div>" +
      '<label class="rx-field"><span>Your query <small class="muted">(Ctrl or ⌘ + Enter runs it)</small></span><textarea id="sqSql" class="rx-input sq-code" rows="8" spellcheck="false" autocomplete="off" autocapitalize="off">' + esc(first) + "</textarea></label>" +
      '<div class="chips rx-symbols" role="group" aria-label="Insert a piece of SQL">' + INSERT.map(function (x, i) { return '<button class="chip" data-ins="' + i + '" title="Insert ' + esc(x[1]) + '"><code>' + esc(x[0]) + "</code></button>"; }).join("") + "</div>" +
      '<div class="row"><button class="btn btn-primary" id="sqRun">' + FN.icon("play") + " Run</button></div>" +
      '<div id="sqOut" aria-live="polite"></div>' +
      '<details class="sq-details"><summary>Which columns does the table have?</summary>' + schemaHtml() + "</details></section>" +
      '<section class="card"><h3>' + FN.icon("target") + ' Chapter 5 exercises</h3><div id="sqEx"></div></section>';
    FN.icons();
    var sql = document.getElementById("sqSql"), out = document.getElementById("sqOut");
    function go() { show(out, sql.value); }
    function keep() { grow(sql); FN.store.update(function (s) { s.sqlPlay = sql.value; }); }
    sql.oninput = keep; runKey(sql, go);
    document.getElementById("sqRun").onclick = go;
    document.getElementById("sqPreset").onchange = function () { var q = QUERIES[this.value]; if (!q) return; sql.value = q.sql; keep(); go(); };
    FN.$$("[data-ins]").forEach(function (b) { b.onclick = function () {
      var t = INSERT[+b.dataset.ins][1], a = sql.selectionStart; sql.value = sql.value.slice(0, a) + t + sql.value.slice(sql.selectionEnd);
      sql.focus(); sql.setSelectionRange(a + t.length, a + t.length); keep();
    }; });
    grow(sql); if (auto) { keep(); go(); }
    drawExercise();
  }

  FN.pages.sql = page;
})(typeof window !== "undefined" ? window : globalThis);
