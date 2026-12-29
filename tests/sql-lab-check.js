/* =====================================================================
   FILE: tests/sql-lab-check.js
   PURPOSE: checks the SQL Lab: the engine against hand-counted numbers,
     BigQuery's rules (clause order, NULL, UNNEST, types), every exercise's
     model answer, and typical wrong answers, which must fail.
   RUN:  node tests/sql-lab-check.js
   ===================================================================== */
const path = require("path"), assert = require("assert");
globalThis.window = globalThis;
["sql-engine", "sql-data", "sql-lab"].forEach(f => require(path.join(__dirname, "..", "js", f + ".js")));
const { sql, sqlData, sqlLab: L } = globalThis.FN, db = sqlData.db();
const T = "`" + db.address + "`", run = s => sql.run(s.replace(/\bT\b/g, T), db), val = s => run(s).rows[0][0];
const err = (s, re) => { try { run(s); } catch (e) { assert.ok(e instanceof sql.SqlError, e.stack); assert.match(e.message + " | " + e.tip, re, s); return; } assert.fail("should fail: " + s); };

// 1. The engine agrees with counting the same rows in plain JavaScript
const all = db.tables.flatMap(t => t.rows), dec = all.filter(r => r.event_date.startsWith("202012"));
const par = (r, k) => (r.event_params.find(p => p.key === k) || { value: {} }).value;
const people = (rows, ev) => new Set(rows.filter(r => r.event_name === ev).map(r => r.user_pseudo_id)).size;
assert.strictEqual(db.tables.length, 92);
assert.strictEqual(val("SELECT COUNT(*) FROM T"), all.length);
assert.deepStrictEqual(run(L.QUERIES.funnel4.sql).rows[0], ["view_item", "add_to_cart", "begin_checkout", "purchase"].map(e => people(all, e)));
assert.deepStrictEqual(run(L.QUERIES.funnel3.sql).rows[0], ["view_item", "add_to_cart", "purchase"].map(e => people(dec, e)));
const byPage = {}; all.filter(r => r.event_date >= "20210101" && r.event_date <= "20210107" && r.event_name === "page_view").forEach(r => { const p = par(r, "page_location").string_value; byPage[p] = (byPage[p] || 0) + 1; });
assert.deepStrictEqual(Object.fromEntries(run(L.QUERIES.q2.sql).rows), byPage);
const sold = {}; all.filter(r => r.event_name === "purchase").forEach(r => r.items.forEach(i => { sold[i.item_name] = (sold[i.item_name] || 0) + i.item_revenue; }));
assert.deepStrictEqual(run(L.QUERIES.products.sql).rows.map(r => [r[0], r[2]]), Object.entries(sold).sort((a, b) => b[1] - a[1]).slice(0, 5));
const pairs = new Set(all.map(r => r.user_pseudo_id + "-" + par(r, "ga_session_id").int_value)).size;
assert.strictEqual(val("SELECT COUNT(DISTINCT CONCAT(user_pseudo_id,'-',CAST((SELECT value.int_value FROM UNNEST(event_params) WHERE key='ga_session_id') AS STRING))) FROM T"), pairs);
assert.strictEqual(pairs, val("SELECT COUNT(*) FROM T WHERE event_name='session_start'"), "one session_start per session");
assert.ok(new Set(all.map(r => par(r, "ga_session_id").int_value)).size < pairs, "ga_session_id alone must give too few sessions");
assert.strictEqual(run(L.QUERIES.daily.sql).rows.slice().sort((a, b) => b[1] - a[1])[0][0], "20201208", "spike on 8 December");
all.forEach(r => assert.strictEqual(new Date(r.event_timestamp / 1000 - 8 * 36e5).toISOString().slice(0, 10).replace(/-/g, ""), r.event_date));

// 2. BigQuery's rules
assert.deepStrictEqual(run("SELECT 7/2, 1+2*3, 'a'||'b', ROUND(2.345,2), ROUND(-2.5), SAFE_DIVIDE(1,0), IF(NULL,1,2), NULL IS NULL, CAST('5' AS INT64)+1, 3 NOT IN (1,2), 'page_view' LIKE 'page%', COALESCE(NULL,'x'), CASE WHEN FALSE THEN 1 END").rows[0], [3.5, 7, "ab", 2.35, -3, null, 2, true, 6, true, true, "x", null]);
assert.strictEqual(run("SELECT event_name FROM T WHERE user_id != 'x'").rows.length, 0, "NULL != 'x' is NULL, so no row passes");
assert.strictEqual(val("SELECT COUNT(user_id) FROM T"), 0);
assert.deepStrictEqual(run("SELECT x FROM (SELECT 2 AS x UNION ALL SELECT NULL UNION ALL SELECT 1) ORDER BY x DESC").rows, [[2], [1], [null]]);
assert.deepStrictEqual(run("SELECT COUNT(*), SUM(1) FROM T WHERE event_name = 'none'").rows, [[0, null]]);
assert.strictEqual(run("SELECT event_name, COUNT(*) FROM T WHERE event_name='none' GROUP BY 1").rows.length, 0);
assert.strictEqual(run("SELECT event_name FROM T WHERE _TABLE_SUFFIX = '20201208'").stats.tables, 1);
assert.strictEqual(run("SELECT event_name FROM T LIMIT 5").stats.tables, 92, "LIMIT does not reduce what is read");
assert.strictEqual(run("SELECT event_name FROM T WHERE event_date = '20201208'").stats.tables, 92, "only _TABLE_SUFFIX skips tables");
assert.strictEqual(val("SELECT COUNT(*) FROM T a LEFT JOIN (SELECT DISTINCT user_pseudo_id FROM T WHERE event_name='purchase') b USING (user_pseudo_id) WHERE b.user_pseudo_id IS NULL"), all.filter(r => !new Set(all.filter(x => x.event_name === "purchase").map(x => x.user_pseudo_id)).has(r.user_pseudo_id)).length);
assert.strictEqual(val("SELECT FORMAT_DATE('%A', PARSE_DATE('%Y%m%d','20201208'))"), "Tuesday");
assert.strictEqual(val("SELECT DATETIME(TIMESTAMP_SECONDS(1607374800), 'Asia/Amman')"), "2020-12-07 23:00:00");
assert.deepStrictEqual(run("WITH a AS (SELECT event_name e, COUNT(*) n FROM T GROUP BY e) SELECT e FROM a WHERE n = (SELECT MAX(n) FROM a)").rows, [["page_view"]]);
err("SELECT page_location FROM T", /Unrecognized name.*UNNEST/s);
err("SELECT event_name AS e FROM T WHERE e = 'x'", /Unrecognized name: e.*before SELECT/s);
err("SELECT event_name FROM T WHERE COUNT(*) > 1", /not allowed in WHERE.*HAVING/s);
err("SELECT event_name, COUNT(*) FROM T", /neither grouped nor aggregated/);
err("SELECT event_date FROM T WHERE event_date = 20201208", /STRING, INT64/);
err("SELECT event_params.key FROM T", /Cannot access field key/);
err("SELECT 1/0", /division by zero.*SAFE_DIVIDE/s);
err("SELECT (SELECT value.string_value FROM UNNEST(event_params)) FROM T", /more than one element/);
err("SELECT event_name FROM T WHERE event_name = ‘x’", /curly quote/);
err("SELECT CONUT(*) FROM T", /mean COUNT/);
err("SELECT a.event_name FROM T a, T b", /resource limits/);

// 3. Exercises: model answers pass, unfinished starters and typical mistakes fail
Object.values(L.QUERIES).forEach(q => assert.ok(run(q.sql).rows.length, q.name));
const ex = Object.fromEntries(L.EXERCISES.map(e => [e.id, e]));
L.EXERCISES.forEach(e => {
  const g = L.grade(e, e.answer); assert.ok(g.pass, e.id + ": " + (g.message || g.error.message));
  assert.ok(!L.grade(e, e.start).pass, e.id + ": the starter must not pass");
  if (e.sort !== undefined) {   // the task must not depend on a tie
    const v = run(e.answer.replace(/LIMIT \d+/, "")).rows.map(r => r[e.sort]), n = +(/LIMIT (\d+)/.exec(e.answer) || [])[1];
    if (n) assert.notStrictEqual(v[n - 1], v[n], e.id + ": tie at the LIMIT");
  }
});
const bad = (id, s, re) => { const g = L.grade(ex[id], s.replace(/\bT\b/g, T)); assert.ok(!g.pass, id + " must fail: " + s); if (re) assert.match(g.message || g.error.message, re); };
bad("s1", "SELECT COUNT(*) FROM T");
bad("s1", "SELECT 1539", /does not read any event/);
bad("s2", "SELECT COUNT(*) FROM T WHERE event_name = 'purchase'", /values are different/);
bad("s3", ex.s3.answer.replace(" DESC", ""), /order/);
bad("s4", ex.s4.answer.replace("20210131", "20210130"));
bad("s6", ex.s6.answer.replace("COUNTIF(event_name = 'page_view')", "COUNT(*)"), /column 3/);
bad("s9", ex.s9.answer.replace("\n  AND event_name = 'page_view'", ""));
bad("s11", "SELECT traffic_source.source, traffic_source.medium, COUNT(DISTINCT (SELECT value.int_value FROM UNNEST(event_params) WHERE key='ga_session_id')) n FROM T WHERE _TABLE_SUFFIX BETWEEN '20210101' AND '20210131' GROUP BY 1,2 ORDER BY 3 DESC", /values are different/);
// another correct way of writing it must pass
assert.ok(L.grade(ex.s8, ("WITH p AS (SELECT (SELECT value.string_value FROM UNNEST(event_params) WHERE key='page_title') AS page FROM T WHERE event_name='page_view') SELECT COUNT(*) FROM p WHERE page='Winter Sale'").replace(/\bT\b/g, T)).pass);
console.log("sql-lab-check.js: engine matches hand counts, all " + L.EXERCISES.length + " model answers pass, wrong answers fail (" + all.length + " practice events)");
