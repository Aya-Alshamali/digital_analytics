/* =====================================================================
   FILE: js/sql-data.js
   PURPOSE (beginner summary):
     Makes the practice data for the SQL Lab: a small, INVENTED online shop
     with the same table names, columns and nesting as Google's public GA4
     sample (1 November 2020 – 31 January 2021, one table per day).
     The numbers are not Google's: this shop is about 200 times smaller, so
     results differ from the slides. The patterns are the same (weekday
     traffic, a spike on 8 December, a funnel that loses people).
     The data is built from a fixed seed, so everyone always gets the same rows.
   USE: FN.sqlData.db() → { address, schema, open(tableName) } for js/sql-engine.js.
   DEPENDENCIES: none.
   ===================================================================== */
(function (root) {
  "use strict";
  var FN = (root.FN = root.FN || {});
  var DATASET = "bigquery-public-data.ga4_obfuscated_sample_ecommerce.", SHOP = "https://shop.example.com";

  var S = "STRING", I = "INT64", F = "FLOAT64";
  var SCHEMA = {
    event_date: S, event_timestamp: I, event_name: S,
    event_params: { array: { struct: { key: S, value: { struct: { string_value: S, int_value: I, float_value: F, double_value: F } } } } },
    user_pseudo_id: S, user_id: S, user_first_touch_timestamp: I,
    device: { struct: { category: S, operating_system: S, language: S } },
    geo: { struct: { country: S, city: S } },
    traffic_source: { struct: { name: S, medium: S, source: S } },
    ecommerce: { struct: { total_item_quantity: I, purchase_revenue: F, transaction_id: S } },
    items: { array: { struct: { item_id: S, item_name: S, item_category: S, price: F, quantity: I, item_revenue: F } } },
    platform: S
  };

  // name, category, price, how often people look at it, how easily they buy it
  var PRODUCTS = [
    ["Campus Hoodie", "Apparel", 48, 10, 1], ["Logo T-Shirt", "Apparel", 22, 9, 1.5], ["Canvas Tote Bag", "Bags", 18, 8, 0.25], ["Travel Backpack", "Bags", 75, 7, 0.2],
    ["Steel Water Bottle", "Drinkware", 25, 5, 1.8], ["Coffee Mug", "Drinkware", 12, 4, 2.2], ["Sticker Pack", "Accessories", 5, 3, 3], ["Notebook", "Office", 9, 3, 2.4], ["Winter Beanie", "Apparel", 16, 3, 1.4], ["Desk Lamp", "Office", 39, 2, 0.6]
  ];
  var COUNTRIES = [["United States", 44, ["New York", "San Francisco", "Chicago"]], ["India", 10, ["Bengaluru", "Mumbai"]], ["Canada", 8, ["Toronto", "Montreal"]], ["Jordan", 7, ["Amman", "Irbid"]], ["United Kingdom", 6, ["London"]], ["Germany", 4, ["Berlin"]], ["Japan", 3, ["Tokyo"]]];
  var SOURCES = [["google", "organic", "(organic)", 36], ["(direct)", "(none)", "(direct)", 25], ["google", "cpc", "winter_sale", 9], ["instagram", "paid_social", "gift_guide", 8], ["newsletter", "email", "december_news", 6], ["partner-blog.example", "referral", "(referral)", 5]];
  var DEVICES = [["desktop", 57, ["Windows", "Macintosh"]], ["mobile", 40, ["Android", "iOS"]], ["tablet", 3, ["iOS"]]];

  function build() {
    var seed = 76;   // chosen so the small shop shows the same patterns as slides 46–52
    function rnd() { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    function int(a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
    function weighted(list, k) { var sum = list.reduce(function (s, x) { return s + x[k]; }, 0), r = rnd() * sum; for (var i = 0; i < list.length; i++) if ((r -= list[i][k]) < 0) return list[i]; return list[0]; }
    function one(a) { return a[int(0, a.length - 1)]; }

    var users = [], buyers = [], tables = [], order = 1000, lastStart = 0;
    for (var d = Date.UTC(2020, 10, 1); d <= Date.UTC(2021, 0, 31); d += 864e5) {
      var date = new Date(d), day = date.toISOString().slice(0, 10).replace(/-/g, ""), rows = [], md = day.slice(4), wd = date.getUTCDay();
      var f = wd === 0 || wd === 6 ? 0.69 : 1;
      if (day === "20201208") f = 1.5;                       // the spike of slide 46
      if (day === "20201127") f = 1.35;                      // Black Friday
      if (md >= "1216" && md <= "1223") f *= 0.75;
      if (md >= "1224" && md <= "1227") f = 0.38;            // Christmas
      if (md >= "1228" && md <= "1231") f *= 0.62;
      if (md < "1111" && md >= "1101") f *= 0.8;
      if (md >= "0101" && md <= "0131") f *= 0.72;
      var n = Math.round(22 * f), today = {};
      for (var k = 0; k < n; k++) {
        var u = null;
        if (users.length > 40 && rnd() < 0.24) { u = buyers.length > 5 && rnd() < 0.15 ? one(buyers) : users[int(Math.max(0, users.length - 260), users.length - 1)]; if (today[u.id]) u = null; }
        // About one visit in nine starts in the same second as the visit before it,
        // so ga_session_id alone is NOT unique (slide 31).
        var start = k && rnd() < 0.11 ? lastStart : d / 1000 + 8 * 3600 + int(7 * 3600, 23 * 3600);
        lastStart = start;
        var isNew = !u;
        if (isNew) {
          var c = weighted(COUNTRIES, 1), s = weighted(SOURCES, 3), dv = weighted(DEVICES, 1);
          u = { id: int(1000000, 99999999) + "." + int(1000000000, 9999999999), n: 0, first: start * 1e6,
            device: { category: dv[0], operating_system: one(dv[2]), language: "en-us" }, geo: { country: c[0], city: one(c[2]) }, src: { name: s[2], medium: s[1], source: s[0] } };
          users.push(u);
        }
        today[u.id] = 1; u.n++;
        visit(rows, day, u, start, isNew);
      }
      rows.sort(function (a, b) { return a.event_timestamp - b.event_timestamp; });
      tables.push({ day: day, rows: rows });
    }
    return tables;

    /** visit: one session = several rows, because every action is its own event (slide 26). */
    function visit(rows, day, u, start, isNew) {
      var ts = start * 1e6 + int(0, 999999), page = null, spike = day === "20201208";
      function go(path, title) { page = [SHOP + path, title]; }
      function ev(name, items, extra) {
        var P = [], eng = name === "session_start" || name === "first_visit" ? null : int(400, 42000), rev = name === "purchase" ? items.reduce(function (s, x) { return s + x.item_revenue; }, 0) : null;
        function add(key, str, num) { P.push({ key: key, value: { string_value: str, int_value: num, float_value: null, double_value: null } }); }
        add("page_location", page[0], null); add("page_title", page[1], null); add("ga_session_id", null, start); add("ga_session_number", null, u.n);
        if (eng !== null) add("engagement_time_msec", null, eng);
        rows.push({
          event_date: day, event_timestamp: ts, event_name: name, event_params: P, user_pseudo_id: u.id, user_id: null, user_first_touch_timestamp: u.first,
          device: u.device, geo: u.geo, traffic_source: u.src,
          ecommerce: { total_item_quantity: rev === null ? null : items.reduce(function (s, x) { return s + x.quantity; }, 0), purchase_revenue: rev, transaction_id: extra || null },
          items: items || [], platform: "WEB"
        });
        ts += int(2, 70) * 1e6;
      }
      function item(p, q, sold) { return { item_id: "SKU" + (100 + PRODUCTS.indexOf(p)), item_name: p[0], item_category: p[1], price: p[2], quantity: q, item_revenue: sold ? p[2] * q : null }; }
      function view() { ev("page_view"); if (rnd() < 0.5) ev("user_engagement"); if (rnd() < 0.33) ev("scroll"); }

      if (rnd() < 0.62) go("/", "Home"); else if (rnd() < 0.6) go("/sale", "Winter Sale"); else go("/apparel", "Apparel");
      if (isNew) ev("first_visit");
      ev("session_start"); view();
      var more = spike ? int(0, 1) : int(0, 3);
      for (var i = 0; i < more; i++) { var o = one([["/", "Home"], ["/apparel", "Apparel"], ["/bags", "Bags"], ["/drinkware", "Drinkware"], ["/sale", "Winter Sale"], ["/apparel", "Apparel"]]); go(o[0], o[1]); view(); }
      if (rnd() > (u.bought ? 0.8 : 0.46)) return;   // people who bought before come back to buy again
      var cart = [], views = int(1, 3), eager = rnd() < (u.bought ? 0.8 : 0.42);
      for (i = 0; i < views; i++) {
        var p = weighted(PRODUCTS, 3); go("/product/" + p[0].toLowerCase().replace(/ /g, "-"), p[0]); ev("page_view"); ev("view_item", [item(p, 1)]);
        if (eager && rnd() < 0.62 * Math.min(1.3, p[4])) { var it = item(p, rnd() < 0.2 ? 2 : 1); ev("add_to_cart", [it]); cart.push([p, it.quantity]); }
      }
      if (!cart.length || rnd() > 0.66) return;
      go("/checkout", "Checkout"); ev("page_view"); ev("begin_checkout", cart.map(function (x) { return item(x[0], x[1]); }));
      if (rnd() > 0.42) return;
      go("/thank-you", "Thank You"); ev("page_view"); ev("purchase", cart.map(function (x) { return item(x[0], x[1], true); }), "T" + ++order);
      if (!u.bought) { u.bought = true; buyers.push(u); }
    }
  }

  var tables = null;
  /** db(): the practice dataset. It is built the first time it is needed (a few milliseconds). */
  function db() {
    tables = tables || build();
    return {
      address: DATASET + "events_*", schema: SCHEMA, tables: tables,
      /** open(name): the daily tables behind an address such as …events_* or …events_20201208. */
      open: function (name) {
        if (name.indexOf(DATASET + "events_") !== 0) return null;
        var rest = name.slice((DATASET + "events_").length), star = rest.indexOf("*");
        if (star >= 0 && star !== rest.length - 1) return null;
        var pre = star >= 0 ? rest.slice(0, -1) : rest;
        var list = tables.filter(function (t) { return star >= 0 ? t.day.indexOf(pre) === 0 : t.day === pre; });
        return list.length ? { tables: list, wildcard: star >= 0, cut: pre.length } : null;
      }
    };
  }
  FN.sqlData = { db: db, SCHEMA: SCHEMA };
})(typeof window !== "undefined" ? window : globalThis);
