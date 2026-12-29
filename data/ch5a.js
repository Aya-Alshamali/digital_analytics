/* FILE: data/ch5a.js — FocusNest lesson content for Chapter 5 (part A, slides 1–23), written from data/slides-ch5.js (deck ch5).
   Slide-verbatim text lives in `fromSlides`; all other prose is FocusNest's added explanation.
   `code` in a note = names of ready-made queries in js/sql-lab.js (shown with an "Open in SQL Lab" button). */
(window.FN_SEED = window.FN_SEED || []).push({ chapter: "ch5", order: 1, title: "Using BigQuery with GA4", topics: [

/* ===================================================================== */
{
  id: "c5t1", title: "Why BigQuery? From Reports to Raw Data", slides: [1, 2, 3, 4, 5, 6, 7, 8, 9], minutes: 15,
  overview: {
    about: "What BigQuery is, how GA4 events travel into it, and which limits of the GA4 reports it removes.",
    why: "GA4 reports only answer the questions Google built into them. With the raw events you can ask your own questions, and SQL is one of the skills employers ask for most in analytics roles.",
    objectives: ["Explain the difference between GA4 reports and BigQuery.", "Describe BigQuery with three words: data warehouse, serverless, column storage.", "List the five steps from a visitor's action to your query.", "Name four limits of GA4 and how BigQuery solves each."],
    vocabulary: [
      { term: "Data warehouse", def: "A database built for analysis, not for running a website.", slide: 7 },
      { term: "Serverless", def: "You never install, size or maintain a server.", slide: 7 },
      { term: "Column storage", def: "Data is stored by column, so a query reads only the columns it uses.", slide: 7 },
      { term: "Sampling", def: "Calculating a report from part of the data, so the numbers are estimates.", slide: 9 },
      { term: "Data thresholds", def: "GA4 may hide rows when user counts are small, to protect privacy.", slide: 9 },
      { term: "Back-fill", def: "Exporting older history. GA4 does not do this: the export starts on the day you create the link.", slide: 9 }
    ],
    hook: "GA4 reports are the restaurant menu. BigQuery is the kitchen, and SQL is the recipe."
  },
  notes: [
    { id: "c5t1-n1", heading: "Reports are the summary, BigQuery is the evidence", slides: [2, 3, 4],
      fromSlides: [{ text: "In short: reports show the summary; BigQuery holds the evidence.", slide: 2 }, { text: "“Which products are viewed most but almost never added to the cart?”", slide: 3 }],
      simple: "GA4 gives ready-made answers. BigQuery keeps every single event, so you can ask any question about them. You ask in a language called SQL and get exact answers in seconds.",
      deep: "GA4 reports only answer the questions Google built into them. Large reports may be sampled, small numbers may be hidden, and detailed data is kept for 2 or 14 months. In BigQuery you have every collected event, no sampling, your own questions, and history for as long as you keep it. Questions such as \"how many people who added to cart last month came back a week later and bought?\" are answered only partly by GA4, or not at all. With raw data each one becomes a query you can write, run and repeat. Marketers use it to follow customers to the purchase, analysts use it to join website data with sales, CRM and ad costs.",
      exam: ["GA4 reports = summary; BigQuery = evidence (raw events).", "GA4: ready-made answers, possible sampling, hidden small numbers, 2 or 14 months of detail.", "BigQuery: every event, exact, no sampling, your own questions, history you keep."],
      keyFacts: ["You need only a Google account: no credit card, no website and no previous SQL (slide 5)."],
      examples: ["\"Do customers who first arrive from Instagram spend more over the year than those from Google search?\" needs raw data, because it joins a first source with a year of purchases."],
      misconceptions: ["BigQuery does not replace GA4. GA4 still collects the events; BigQuery is where you analyse them in detail."] },
    { id: "c5t1-n2", heading: "What BigQuery is", slides: [7],
      fromSlides: [{ text: "A data warehouse is a database built for analysis, not for running a website.", slide: 7 }, { text: "BigQuery stores data by column, not by row.", slide: 7 }],
      simple: "BigQuery is Google Cloud's data warehouse. Google runs all the machines, so you only open a browser and write SQL. It stores data by column, so using fewer columns makes a query faster and cheaper.",
      deep: "An online shop's own database records one order at a time. A warehouse collects millions of records from many sources, so analysts can ask questions across all of them, such as which campaign brought the most revenue last quarter. BigQuery is serverless: you never install, size or maintain a server. Google splits the work across many machines and returns results in seconds, even on billions of rows. Because data is stored by column, a query that uses 3 of a table's 60 columns reads only those 3. That is why SELECT * is a costly habit and naming your columns is a good one.",
      exam: ["Data warehouse = database for analysis.", "Serverless = no server to install, size or maintain.", "Column storage: 60 columns in the table, 3 used, only 3 read, so it is faster and cheaper.", "Analogy: GA4 reports = menu, BigQuery = kitchen, SQL = recipe."],
      keyFacts: ["Fewer columns in SELECT means fewer bytes read."], examples: [],
      misconceptions: ["A warehouse is not the shop's live database. It does not take orders; it answers questions about them."] },
    { id: "c5t1-n3", heading: "How an event reaches BigQuery", slides: [8],
      fromSlides: [{ text: "BigQuery can only contain what GA4 collected. If an event or parameter was never tracked, no SQL can recover it.", slide: 8 }],
      simple: "A visitor does something, the tag sends an event, GA4 collects it, the export job copies it into a table, and you query the table. If the event was never tracked, it is not in BigQuery either.",
      deep: "Every page load, scroll or purchase makes the GA4 tag (gtag.js or through GTM) send a small message called an event. Each event carries a name (page_view), parameters (page_location, page_title) and context about the device, location and traffic source. GA4 uses it twice. First it adds events up into the reports you see. Second, if the BigQuery link exists, it writes a copy of every raw event into a table in your Cloud project. So good tracking design, the subject of the GA4 and GTM chapters, comes before good analysis.",
      exam: ["Order: visitor acts → tag sends event → GA4 collects → export job writes raw events → you query with SQL.", "An event carries a name, parameters and context.", "Never tracked = never in BigQuery. No SQL can recover it."],
      keyFacts: ["GA4 uses each event twice: for the reports, and as a raw copy if the link exists."], examples: [],
      misconceptions: ["BigQuery does not collect anything by itself. It only stores what GA4 sends."] },
    { id: "c5t1-n4", heading: "Four limits of GA4 and their solutions", slides: [9],
      fromSlides: [{ text: "GA4 does not back-fill earlier history, so link a property as early as possible, even before you need it.", slide: 9 }],
      simple: "GA4 has four limits: sampling and hidden rows, limited history, fixed definitions and isolated data. BigQuery solves all four. The export starts only on the day you link it, so link early.",
      deep: "1) Sampling and thresholds: large explorations can be estimated from a sample and small rows hidden; the export holds every collected event. 2) Limited history: standard GA4 keeps event-level data for explorations for 2 or 14 months; BigQuery tables stay as long as you keep them. 3) Fixed definitions: GA4 decides what a session is, how channels are grouped and how conversions are attributed; with raw events you set your own rules. 4) Isolated data: GA4 does not know your CRM, ad costs or offline sales; in BigQuery you can join these by date, campaign or customer ID and train machine-learning models.",
      exam: ["Four limits: sampling + thresholds, limited history, fixed definitions, isolated data.", "Four solutions: every event, tables you keep, your own rules, joins with other data.", "The export starts on the link day. There is no back-fill."],
      keyFacts: ["Standard GA4 keeps event-level data for 2 or 14 months."], examples: ["Linking in March means you can never get January's raw events, even though GA4 reports still show January."],
      misconceptions: ["Creating the link does not bring old data with it."] }
  ],
  steps: [
    { title: "Visitor acts", what: "Someone opens a page, scrolls or buys.", why: "Every action you want to analyse starts here.", check: { q: "What starts the journey?", options: ["A visitor's action", "An SQL query", "The export job"], answer: 0, explain: "Slide 8: the visitor acts first." } },
    { title: "Tag sends an event", what: "gtag.js or GTM sends a small message to Google with a name, parameters and context.", why: "Without a tag there is no event.", visual: "event: page_view\n  page_location = https://…/bags\n  page_title    = Bags\n  + device, location, traffic source" },
    { title: "GA4 collects", what: "GA4 receives the event and adds it to its reports.", why: "This is the summary you see in the interface." },
    { title: "Export job", what: "If the BigQuery link exists, GA4 writes a copy of every raw event to a table.", why: "This is the evidence behind the summary.", practical: "Create the link early: earlier days are never exported.", check: { q: "You link GA4 to BigQuery today. Which data arrives?", options: ["All history", "The last 14 months", "Data from today on"], answer: 2, explain: "Slide 9: the export starts on the day you create the link." } },
    { title: "You query", what: "You read the table with SQL.", why: "Now you can answer your own questions.", practical: "Try it in the SQL Lab in the left menu." }
  ],
  visual: { type: "compare", title: "GA4's limits and BigQuery's answers", caption: "The four limits from slide 9. Tap a row for the detail.", slides: [9], data: { columns: ["GA4 interface", "BigQuery"], rows: [
    { label: "Sampling and thresholds", values: ["Estimates; small rows may be hidden", "Every collected event"], detail: "No sampling and no hidden rows in the export." },
    { label: "History", values: ["2 or 14 months of event detail", "As long as you keep the tables"], detail: "You can compare this year with three years ago." },
    { label: "Definitions", values: ["Google decides", "You decide"], detail: "Your own funnel, session rule or attribution model." },
    { label: "Other data", values: ["Website only", "Join CRM, ad costs, offline sales"], detail: "Join by date, campaign or customer ID." } ] } },
  examples: [
    { concept: "Choosing between a GA4 report and BigQuery", example: "Your manager asks two things: \"How many users did we have yesterday?\" and \"Which products are viewed most but almost never added to the cart?\"", walkthrough: ["The first question is a standard number, so a GA4 report answers it at once.", "The second compares two events product by product, a question GA4 answers only partly.", "In BigQuery you open the items list and count view_item and add_to_cart for each product."], application: "Use GA4 for quick standard numbers and BigQuery for your own questions.",
      check: { q: "Which question needs BigQuery most?", options: ["Users yesterday", "Buyers who came back exactly a week after adding to cart", "Top country this month"], answer: 1, explain: "It follows single people over time, which needs raw events." } }
  ],
  flashcards: [
    { id: "c5t1-f1", front: "GA4 reports vs BigQuery in one sentence", back: "Reports show the summary; BigQuery holds the evidence.", slide: 2 },
    { id: "c5t1-f2", front: "Data warehouse", back: "A database built for analysis, not for running a website.", slide: 7 },
    { id: "c5t1-f3", front: "What does serverless mean?", back: "You never install, size or maintain a server.", slide: 7 },
    { id: "c5t1-f4", front: "Why does column storage make queries cheaper?", back: "Only the columns your query uses are read.", slide: 7 },
    { id: "c5t1-f5", front: "The five steps of GA4 data", back: "Visitor acts → tag sends event → GA4 collects → export job → you query.", slide: 8 },
    { id: "c5t1-f6", front: "Four limits of the GA4 interface", back: "Sampling and thresholds, limited history, fixed definitions, isolated data.", slide: 9 },
    { id: "c5t1-f7", front: "Does GA4 back-fill old data into BigQuery?", back: "No. The export starts on the day you create the link.", slide: 9 }
  ],
  quiz: [
    { id: "c5t1-q1", type: "mcq", difficulty: "easy", prompt: "What is BigQuery?", options: ["A tag manager", "Google Cloud's data warehouse", "A GA4 report", "A website builder"], answer: 1, explain: "It is a cloud data warehouse that you query with SQL.", wrongWhy: { 0: "That is GTM.", 2: "Reports live in GA4." }, slide: 7, section: "c5t1-n2" },
    { id: "c5t1-q2", type: "tf", difficulty: "easy", prompt: "After you create the link, GA4 also exports last year's events.", answer: false, explain: "GA4 does not back-fill earlier history.", slide: 9, section: "c5t1-n4" },
    { id: "c5t1-q3", type: "fill", difficulty: "easy", prompt: "Reports show the summary; BigQuery holds the ___.", answer: ["evidence"], explain: "The closing line of slide 2.", slide: 2, section: "c5t1-n1" },
    { id: "c5t1-q4", type: "match", difficulty: "medium", prompt: "Match each GA4 limit to its solution in BigQuery.", options: [["Sampling and thresholds", "Every collected event"], ["Limited history", "Tables stay as long as you keep them"], ["Fixed definitions", "Your own rules"], ["Isolated data", "Join CRM and ad costs"]], explain: "The four pairs of slide 9.", slide: 9, section: "c5t1-n4" },
    { id: "c5t1-q5", type: "mcq", difficulty: "medium", prompt: "A table has 60 columns and your query uses 3. What does BigQuery read?", options: ["All 60 columns", "Only the 3 columns", "Only the first row", "Half of the table"], answer: 1, explain: "Data is stored by column, so only the columns you use are read.", slide: 7, section: "c5t1-n2" },
    { id: "c5t1-q6", type: "multi", difficulty: "medium", prompt: "Which are true of the BigQuery export? Select all.", options: ["No sampling", "Small rows are hidden for privacy", "You can define your own sessions", "It includes events you never tracked"], answer: [0, 2], explain: "No sampling, no hidden rows, your own rules. It holds only what GA4 collected.", slide: 9, section: "c5t1-n4" },
    { id: "c5t1-q7", type: "mcq", difficulty: "hard", scenario: "A shop never tracked add_to_cart. In June the analyst wants last month's cart abandonment from BigQuery.", prompt: "What is the honest answer?", options: ["Write a longer SQL query", "Upgrade to GA4 360", "It cannot be recovered: start tracking add_to_cart now", "Remove the date filter"], answer: 2, explain: "If an event was never tracked, no SQL can recover it (slide 8).", slide: 8, section: "c5t1-n3" },
    { id: "c5t1-q8", type: "mcq", difficulty: "hard", scenario: "A company does not need BigQuery this year but may compare holiday campaigns in three years.", prompt: "What should it do?", options: ["Wait until it is needed", "Create the link now", "Take screenshots of reports", "Increase sampling"], answer: 1, explain: "There is no back-fill, so link as early as possible, even before you need it.", slide: 9, section: "c5t1-n4" }
  ]
},

/* ===================================================================== */
{
  id: "c5t2", title: "Projects, Costs & Export Types", slides: [10, 11, 12], minutes: 15,
  overview: {
    about: "The five words of the BigQuery hierarchy, how to read a full table address, what storage and queries cost, and the four export types.",
    why: "Every query starts with a table address, and knowing what is charged keeps your cost close to zero.",
    objectives: ["Read a full table address: project, dataset, table.", "Name the two things BigQuery charges for and the free amounts.", "Estimate the monthly size and query cost of a small site.", "Compare daily and streaming export."],
    vocabulary: [
      { term: "Project", def: "Top container in Google Cloud. Holds billing, permissions and enabled services.", slide: 10 },
      { term: "Dataset", def: "A folder of related tables. Lives in one location (e.g. US or EU).", slide: 10 },
      { term: "Table", def: "Rows and columns with a fixed schema.", slide: 10 },
      { term: "Bytes processed", def: "How much data a query reads. On-demand pricing is based on it.", slide: 10 },
      { term: "Sandbox", def: "The free mode without a credit card. Tables expire after 60 days and streaming is unavailable.", slide: 11 },
      { term: "Intraday table", def: "The table that streaming fills within minutes; the final daily table replaces it when the day closes.", slide: 12 }
    ],
    hook: "Reading a whole month of a small site's data costs about 2 cents. The free tier covers it more than 300 times."
  },
  notes: [
    { id: "c5t2-n1", heading: "The hierarchy and the table address", slides: [10],
      fromSlides: [{ text: "Writing events_* reads all daily tables at once.", slide: 10 }],
      simple: "A project contains datasets, and a dataset contains tables. The address is project.dataset.table inside backticks. GA4 makes one table per day, and events_* means all days.",
      deep: "In the GA4 export the project is one you create, for example psut-ga4-export. The dataset is analytics_ plus your GA4 property ID, such as analytics_123456789. The table is events_ plus the date as YYYYMMDD, such as events_20261104. Joined with dots and put inside backticks you get `psut-ga4-export.analytics_123456789.events_20261104`. A query is an SQL statement that reads tables and returns a result; it never changes the source data. Bytes processed is how much data the query reads, and it decides the price.",
      exam: ["Address = `project.dataset.table`, inside backticks.", "Dataset = analytics_ + property ID. Table = events_ + YYYYMMDD.", "events_* reads all daily tables at once.", "A query never changes the source data."],
      keyFacts: ["Backticks ` ` are not the same as single quotes ' '. Tables use backticks; text values use quotes."], examples: ["`bigquery-public-data.ga4_obfuscated_sample_ecommerce.events_20201208` is one day of Google's public sample."],
      misconceptions: ["The project name is not always the Project ID. Queries need the Project ID (slide 15)."] },
    { id: "c5t2-n2", heading: "What it costs", slides: [11],
      fromSlides: [{ text: "Every project gets 10 GB of storage and 1 TB of queries free each month.", slide: 11 }, { text: "The GA4 daily export itself is free for standard properties.", slide: 11 }],
      simple: "You pay for two things: the data you keep and the data your queries read. The first 10 GB of storage and 1 TB of queries each month are free, which is plenty for learning.",
      deep: "Approximate US list prices for 2026: storage is about $0.02 per GB per month (about half for tables unchanged for 90 days) and queries are about $6.25 per TB. Worked example: 100,000 events a day at about 1 KB each is about 100 MB a day, or about 3 GB a month. Reading a full month costs about 0.003 TB × $6.25, which is about $0.02, and the free 1 TB covers over 300 such queries. The sandbox gives the free limits with no credit card, but tables expire after 60 days and streaming and scheduled queries are unavailable. A billing account keeps the free tier, makes tables permanent and unlocks streaming export at about $0.05 per GB.",
      exam: ["Two charges: storage (GB kept) and queries (bytes read).", "Free each month: 10 GB storage + 1 TB queries.", "About $0.02 per GB per month; about $6.25 per TB read.", "Sandbox: no card, tables expire after 60 days, no streaming.", "Always set a budget alert."],
      keyFacts: ["100,000 events/day ≈ 100 MB/day ≈ 3 GB/month.", "Prices are approximate US list prices; check the pricing page."], examples: [],
      misconceptions: ["LIMIT does not make a query cheaper. Fewer columns and fewer daily tables do (slides 39 and 41)."] },
    { id: "c5t2-n3", heading: "The export types", slides: [12],
      fromSlides: [{ text: "Standard properties can export up to 1 million events a day in the daily export.", slide: 12 }, { text: "Daily tables may still receive late events for up to 72 hours.", slide: 12 }],
      simple: "Daily export is free and writes yesterday's full table once a day, with a limit of 1 million events. Streaming is paid and arrives within minutes. Fresh daily is only for GA4 360. User data gives one row per user.",
      deep: "Daily writes events_YYYYMMDD once a day, usually by early afternoon in the property's time zone, and late events can still arrive for up to 72 hours. Streaming writes events_intraday_YYYYMMDD within minutes, and the final daily table replaces it when the day closes. Fresh daily writes events_fresh_YYYYMMDD through the day for GA4 360 properties. User data writes pseudonymous_users_ and users_ tables once a day. If a standard property keeps going over 1 million events a day, Google emails the editors and may pause the export; missed days are not re-exported. Fixes: exclude chatty events or streams, use streaming, or upgrade to 360.",
      exam: ["Daily: events_YYYYMMDD, once a day, free, 1M events/day.", "Streaming: events_intraday_YYYYMMDD, within minutes, paid, no event limit.", "Fresh daily: GA4 360 only. User data: one row per user.", "Over 1M again and again: export may be paused and missed days are lost."],
      keyFacts: ["Late events can change a daily table for up to 72 hours."], examples: [],
      misconceptions: ["Yesterday's table is not final the next morning. It can still change for about three days."] }
  ],
  steps: [],
  visual: { type: "tree", title: "The BigQuery hierarchy of a GA4 export", caption: "Project → dataset → tables. Tap each box.", slides: [10, 12], data: { root: { label: "Project: psut-ga4-export", detail: "Top container: billing, permissions and enabled services.", children: [{ label: "Dataset: analytics_123456789", detail: "analytics_ + GA4 property ID. A folder of tables in ONE location, such as US or EU.", children: [
    { label: "events_20261104", detail: "Daily export: one full table per day. events_* reads them all.", children: [] },
    { label: "events_intraday_20261105", detail: "Streaming export: today's events within minutes, replaced by the daily table later.", children: [] },
    { label: "users_…", detail: "User data export: one row per user.", children: [] }] }] } } },
  examples: [
    { concept: "Estimating the cost of a small site", example: "A site sends 200,000 events a day. How big is a month, and what does it cost to read it once?", walkthrough: ["One event is roughly 1 KB, so 200,000 events ≈ 200 MB a day.", "200 MB × 30 days ≈ 6 GB a month.", "6 GB = 0.006 TB, and 0.006 × $6.25 ≈ $0.04 per full read.", "The free 1 TB covers about 166 such reads a month."], application: "Do this estimate before you turn on the export, then set a budget alert. (The numbers extend the slide 11 example.)",
      check: { q: "Which change lowers the query cost?", options: ["Adding LIMIT 10", "Reading 7 daily tables instead of 30", "Sorting the result"], answer: 1, explain: "You pay for bytes read. A date filter reads fewer tables; LIMIT runs after everything was read." } }
  ],
  flashcards: [
    { id: "c5t2-f1", front: "Parts of a full table address", back: "`project.dataset.table`, inside backticks.", slide: 10 },
    { id: "c5t2-f2", front: "What does events_* mean?", back: "All daily tables at once.", slide: 10 },
    { id: "c5t2-f3", front: "The two things BigQuery charges for", back: "Storage (tables you keep) and queries (bytes read).", slide: 11 },
    { id: "c5t2-f4", front: "Free amounts each month", back: "10 GB of storage and 1 TB of queries.", slide: 11 },
    { id: "c5t2-f5", front: "Limits of the sandbox", back: "Tables expire after 60 days; no streaming; no scheduled queries.", slide: 16 },
    { id: "c5t2-f6", front: "Daily vs streaming export", back: "Daily: once a day, free, 1M events/day. Streaming: within minutes, paid, no event limit.", slide: 12 },
    { id: "c5t2-f7", front: "How long can a daily table still change?", back: "Up to 72 hours, because of late events.", slide: 12 }
  ],
  quiz: [
    { id: "c5t2-q1", type: "match", difficulty: "easy", prompt: "Match each part of `psut-ga4-export.analytics_123456789.events_20261104`.", options: [["psut-ga4-export", "Project"], ["analytics_123456789", "Dataset"], ["events_20261104", "Table"]], explain: "Project, dataset, table, joined by dots.", slide: 10, section: "c5t2-n1" },
    { id: "c5t2-q2", type: "mcq", difficulty: "easy", prompt: "How much query data is free each month?", options: ["1 GB", "10 GB", "100 GB", "1 TB"], answer: 3, explain: "10 GB is the free storage; 1 TB is the free query amount.", slide: 11, section: "c5t2-n2" },
    { id: "c5t2-q3", type: "tf", difficulty: "easy", prompt: "The daily GA4 export is free for standard properties.", answer: true, explain: "Costs appear only when data or queries grow beyond the free tier.", slide: 11, section: "c5t2-n2" },
    { id: "c5t2-q4", type: "fill", difficulty: "medium", prompt: "The streaming export writes a table called events_[?]_YYYYMMDD. Which word is missing?", answer: ["intraday", "_intraday_"], explain: "Streaming writes events_intraday_YYYYMMDD.", slide: 12, section: "c5t2-n3" },
    { id: "c5t2-q5", type: "multi", difficulty: "medium", prompt: "Which are limits of the sandbox? Select all.", options: ["Tables expire after 60 days", "A credit card is required", "No streaming", "No free tier"], answer: [0, 2], explain: "The sandbox needs no card and includes the free tier.", slide: 11, section: "c5t2-n2" },
    { id: "c5t2-q6", type: "mcq", difficulty: "hard", scenario: "A site sends 100,000 events a day, about 1 KB each.", prompt: "About how much does it cost to read one full month?", options: ["$0.02", "$0.60", "$6.25", "$18.75"], answer: 0, explain: "3 GB = 0.003 TB, and 0.003 × $6.25 ≈ $0.02.", slide: 11, section: "c5t2-n2" },
    { id: "c5t2-q7", type: "mcq", difficulty: "hard", scenario: "A standard property sends 1.4 million events a day, half of them very frequent scroll events.", prompt: "What is the cheapest sensible fix?", options: ["Ignore Google's emails", "Exclude the chatty scroll events from the export", "Delete old tables", "Change the data location"], answer: 1, explain: "Excluding chatty events brings the volume under 1 million. Streaming or 360 also work but cost money.", slide: 12, section: "c5t2-n3" }
  ]
},

/* ===================================================================== */
{
  id: "c5t3", title: "Setting Up the GA4 Export", slides: [13, 14, 15, 16, 17, 18], minutes: 20,
  overview: {
    about: "The four setup steps, from an empty Google Cloud account to the first events table: create a project, choose sandbox or billing, link GA4, verify the data.",
    why: "Most failed links come from permissions or from two different Google accounts. Knowing the order saves days of waiting for data that never arrives.",
    objectives: ["Put the four setup steps in order and say where each happens.", "State the permissions needed on both sides.", "Choose between sandbox and billing.", "Check that data arrives and explain an empty dataset."],
    vocabulary: [
      { term: "Editor (GA4)", def: "The GA4 property role needed to create the link (or Administrator).", slide: 14 },
      { term: "Owner (Cloud)", def: "The Cloud project role needed to create the link.", slide: 14 },
      { term: "Project ID", def: "Proposed below the project name. You can edit it when creating the project, but never later.", slide: 15 },
      { term: "Data location", def: "The region of the dataset, such as US or EU. A query can only join tables in the same location.", slide: 16 },
      { term: "Preview", def: "A tab that shows sample rows of a table for free.", slide: 18 }
    ],
    hook: "One Google account, two permissions, four steps. If the link fails, it is almost always the permissions."
  },
  notes: [
    { id: "c5t3-n1", heading: "Four steps and two permissions", slides: [14],
      fromSlides: [{ text: "Most failed links are a permission problem.", slide: 14 }],
      simple: "Create a Cloud project, prepare it, link it from GA4 Admin, then check that data arrives. The same Google account must be Editor in GA4 and Owner of the Cloud project.",
      deep: "Step 1 (Google Cloud): create a project and enable the BigQuery API. Step 2 (Google Cloud): choose the free sandbox or attach billing, and decide the data location. Step 3 (GA4 Admin): Product links → BigQuery links, then configure the export. Step 4 (BigQuery): within 24 hours a dataset appears; run a test query. The account needs Editor or Administrator on the GA4 property (Admin → Property access management) and Owner on the Cloud project (IAM & Admin). A marketer without Cloud ownership should ask IT to grant it or to create the link together.",
      exam: ["Order: create project → prepare → link from GA4 → verify.", "One account: Editor (or Administrator) in GA4 + Owner in Cloud.", "Steps 1–2 in Google Cloud, step 3 in GA4 Admin, step 4 in BigQuery."],
      keyFacts: ["The first table normally appears within 24 hours."], examples: [], misconceptions: ["The link is created in GA4 Admin, not in BigQuery."] },
    { id: "c5t3-n2", heading: "Project, sandbox or billing, and location", slides: [15, 16],
      fromSlides: [{ text: "A query can only join tables stored in the same location.", slide: 16 }, { text: "Changing location later means deleting and recreating the link, leaving a gap in your data.", slide: 16 }],
      simple: "Pick a good Project ID, because it can never change. For this course the sandbox is enough. Choose the location where your other data lives, because changing it later leaves a gap.",
      deep: "Go to console.cloud.google.com with the same account you use for GA4, open the project selector, choose New project and name it. Google proposes a Project ID you can edit now but never later. With no billing account BigQuery runs in sandbox mode automatically: free, no card, but tables expire after 60 days, with no streaming and no scheduled queries. A business links a billing account, then creates a budget (for example $10 a month) with alerts at 50%, 90% and 100%, and removes the 60-day default expiration. With billing, a failed payment can interrupt the export, and missed days cannot be re-exported.",
      exam: ["Project ID: editable at creation, never later. Queries use the ID, not the name.", "Sandbox: automatic, free, 60-day expiry, no streaming, no scheduled queries.", "Billing: set a budget with alerts and remove the 60-day expiration.", "Tables can only be joined in the same location."],
      keyFacts: ["Common mistake: personal account in Cloud, work account in GA4."], examples: ["CRM data stored in the EU? Choose the EU for the GA4 dataset too, or you cannot join them."], misconceptions: ["Adding billing does not remove the free tier. You keep it."] },
    { id: "c5t3-n3", heading: "Linking from GA4", slides: [17],
      fromSlides: [{ text: "Under Product links, click BigQuery links, then Link.", slide: 17 }],
      simple: "In GA4 Admin open BigQuery links, choose your project and location, then pick which streams, events and export types to send. Success looks like \"Link created\".",
      deep: "Check that the right property is selected. Admin → Product links → BigQuery links → Link → choose the project (only projects you own are listed) → Confirm → data location → Next. Then configure: remove test streams and exclude events you don't need, such as very frequent scrolls. For app streams only, tick advertising identifiers if your policy allows. Tick Daily (free) and/or Streaming (paid), and look at the estimated daily volume: near 1 million, add exclusions. Tick Daily for user data, then Next, review and Submit.",
      exam: ["Path: Admin → Product links → BigQuery links → Link.", "Only projects you own are listed.", "Exclude chatty events when the estimate is near 1 million a day.", "Success = the link shows \"Link created\"."],
      keyFacts: [], examples: [], misconceptions: ["Project missing from the list? You are probably not its Owner, or you are signed in with another account."] },
    { id: "c5t3-n4", heading: "Checking that data arrives", slides: [18],
      fromSlides: [{ text: "Preview shows sample rows for free", slide: 18 }],
      simple: "Wait up to 24 hours, open the dataset in BigQuery Studio and run a count. Above zero means the export works. If no table appears, check permissions, the 10 GB limit, billing and the 1 million limit.",
      deep: "In BigQuery Studio expand your project in the Explorer panel and find analytics_ plus your property ID. Click a table: Details shows size and rows, Preview shows sample rows for free, Schema lists the columns. Then count the rows of yesterday's table. No tables yet? The usual causes are: you are not Owner of the project, the sandbox is full (over 10 GB) or billing has a problem, the property is above the daily limit of 1 million events, or it is simply too early.",
      exam: ["First table within 24 hours, then one new table a day for the previous day.", "Details = size and rows; Preview = free sample rows; Schema = columns.", "Four causes of no data: permissions, sandbox full or billing, over 1M events, too early."],
      keyFacts: ["Use Preview, not SELECT *, to look at a table. Preview is free."], examples: [], misconceptions: ["An empty dataset after one hour is not an error yet."] }
  ],
  steps: [
    { title: "Create a Cloud project", what: "In console.cloud.google.com open the project selector → New project, name it and check the Project ID.", why: "Every dataset, table and query belongs to exactly one project.", practical: "Use the same Google account as GA4.", check: { q: "Which can never be changed later?", options: ["The budget", "The Project ID", "The export type"], answer: 1, explain: "Slide 15: you can edit it now, but never later." } },
    { title: "Prepare the project", what: "Stay in the free sandbox, or attach billing with a budget alert. Decide the data location.", why: "Tables can only be joined in the same location.", check: { q: "Your CRM tables are in the EU. Which location do you pick?", options: ["US", "EU", "It does not matter"], answer: 1, explain: "Pick the region where your other data lives." } },
    { title: "Link from GA4", what: "Admin → Product links → BigQuery links → Link → choose project → location → Next.", why: "The link tells GA4 where to copy its events.", practical: "Remove test streams and exclude very frequent events." },
    { title: "Choose the export", what: "Tick Daily and/or Streaming, tick Daily for user data, then review and Submit.", why: "Daily is free; streaming is paid.", check: { q: "The estimate shows 950,000 events a day. What do you do?", options: ["Add exclusions", "Nothing, 950,000 is far from the limit", "Choose another property"], answer: 0, explain: "Slide 17: near 1 million? Add exclusions." } },
    { title: "Verify the data", what: "Within 24 hours open the dataset and count the rows of yesterday's table.", why: "A number above zero means the export works.", visual: "SELECT COUNT(*) AS events\nFROM `my-project.analytics_123456789.events_20261104`;" }
  ],
  visual: { type: "flow", title: "The setup journey", caption: "Four steps, three places.", slides: [14], data: { nodes: [{ label: "Create a Cloud project", detail: "Google Cloud: new project + enable the BigQuery API." }, { label: "Prepare the project", detail: "Google Cloud: sandbox or billing; decide the data location." }, { label: "Link from GA4", detail: "GA4 Admin → Product links → BigQuery links, then configure the export." }, { label: "Verify the data", detail: "BigQuery: within 24 hours a dataset appears. Run a test query." }] } },
  examples: [
    { concept: "Finding out why no table appeared", example: "Two days after linking, a student sees no analytics_ dataset. The Cloud project was made with a personal Gmail, GA4 with the university account.", walkthrough: ["Two days is more than 24 hours, so it is not too early.", "Two different accounts is the most common cause of permission errors (slide 15).", "Give the GA4 account the Owner role on the Cloud project, or create the project again with that account.", "Link again. The missed days are lost, because there is no back-fill."], application: "Check in this order: time, permissions, storage or billing, event volume.",
      check: { q: "Which role is needed on the Cloud project?", options: ["Viewer", "Editor", "Owner"], answer: 2, explain: "Editor is for the GA4 property; the Cloud project needs Owner." } }
  ],
  flashcards: [
    { id: "c5t3-f1", front: "The four setup steps", back: "Create a project → prepare it → link from GA4 → verify the data.", slide: 14 },
    { id: "c5t3-f2", front: "Permissions needed for the link", back: "One account: Editor (or Administrator) in GA4 + Owner of the Cloud project.", slide: 14 },
    { id: "c5t3-f3", front: "Where do you create the link?", back: "GA4 Admin → Product links → BigQuery links → Link.", slide: 17 },
    { id: "c5t3-f4", front: "Why does the data location matter?", back: "Only tables in the same location can be joined, and changing it later leaves a gap.", slide: 16 },
    { id: "c5t3-f5", front: "How can you look at sample rows for free?", back: "Open the table and use the Preview tab.", slide: 18 },
    { id: "c5t3-f6", front: "Four reasons for no tables", back: "Missing permissions; sandbox full or billing problem; over 1M events a day; too early.", slide: 18 }
  ],
  quiz: [
    { id: "c5t3-q1", type: "mcq", difficulty: "easy", prompt: "Where do you create the link between GA4 and BigQuery?", options: ["BigQuery Studio", "GA4 Admin → Product links", "Google Tag Manager", "Google Ads"], answer: 1, explain: "Admin → Product links → BigQuery links.", slide: 17, section: "c5t3-n3" },
    { id: "c5t3-q2", type: "match", difficulty: "easy", prompt: "Match each role to its place.", options: [["GA4 property", "Editor or Administrator"], ["Cloud project", "Owner"]], explain: "The same Google account needs both.", slide: 14, section: "c5t3-n1" },
    { id: "c5t3-q3", type: "tf", difficulty: "easy", prompt: "You can change the Project ID at any time.", answer: false, explain: "It can be edited only while creating the project.", slide: 15, section: "c5t3-n2" },
    { id: "c5t3-q4", type: "mcq", difficulty: "medium", prompt: "What do you need to do to use the sandbox?", options: ["Add a credit card", "Nothing: it is automatic without a billing account", "Upgrade to 360", "Ask Google for access"], answer: 1, explain: "With no billing account BigQuery runs in sandbox mode automatically.", slide: 16, section: "c5t3-n2" },
    { id: "c5t3-q5", type: "multi", difficulty: "medium", prompt: "No tables after three days. Which are possible causes? Select all.", options: ["Not Owner of the project", "Sandbox over 10 GB", "Too few columns", "Above 1 million events a day"], answer: [0, 1, 3], explain: "Slide 18 lists these, plus billing problems and being too early.", slide: 18, section: "c5t3-n4" },
    { id: "c5t3-q6", type: "mcq", difficulty: "hard", scenario: "A company linked GA4 to a US dataset. Its sales tables are in the EU.", prompt: "What happens when it tries to join them?", options: ["It works but costs more", "It fails: tables must be in the same location", "BigQuery moves the data by itself", "Only streaming tables can be joined"], answer: 1, explain: "It must delete and recreate the link in the EU, which leaves a gap in the data.", slide: 16, section: "c5t3-n2" }
  ]
},

/* ===================================================================== */
{
  id: "c5t4", title: "First Test Queries: Sessions & a Funnel", slides: [19, 20, 21, 22, 23], minutes: 15,
  overview: {
    about: "Two complete queries on Google's public sample shop: counting sessions with WHERE, and counting four funnel steps at once with IF inside COUNT(DISTINCT …).",
    why: "These two patterns come back in almost every marketing query of the chapter.",
    objectives: ["Explain each line of a SELECT … FROM … WHERE query.", "Say why counting session_start rows gives sessions.", "Read COUNT(DISTINCT IF(…)) from the inside out.", "Explain why one WHERE cannot count four steps."],
    vocabulary: [
      { term: "COUNT(*)", def: "Counts every row that passes the filter.", slide: 19 },
      { term: "AS", def: "Names the result column. Without it you get a default name like f0_.", slide: 19 },
      { term: "Wildcard *", def: "In events_* it stands for every daily table.", slide: 19 },
      { term: "IF(condition, a, b)", def: "Gives a when the condition is true, otherwise b.", slide: 22 },
      { term: "Conditional aggregation", def: "Putting IF inside COUNT, so one pass over the data counts several things side by side.", slide: 23 }
    ],
    hook: "One line changes \"how many events?\" into \"how many visits?\". It starts with WHERE."
  },
  notes: [
    { id: "c5t4-n1", heading: "Counting sessions", slides: [19, 20], code: ["sessions"],
      fromSlides: [{ text: "COUNT(*) counts every row that passes the filter.", slide: 19 }, { text: "This filter keeps only those rows, so counting rows becomes counting sessions.", slide: 20 }],
      simple: "Every row is an event, and every visit has exactly one session_start event. Keep only those rows and count them, and you have the number of sessions.",
      deep: "SELECT COUNT(*) AS total_sessions counts the rows and names the result. FROM gives the table: bigquery-public-data is the project (Google hosts it, anyone can query it), ga4_obfuscated_sample_ecommerce is the dataset (the Google Merchandise Store with identifying details hidden), and events_* is every daily table, about three months. WHERE event_name = 'session_start' keeps one row per visit. Without WHERE, COUNT(*) would count all events: page views, scrolls, purchases and everything else.",
      exam: ["COUNT(*) counts rows. Rows are events.", "One visit = many rows, but only one session_start.", "No WHERE = you count events, not sessions.", "No AS = the column is called f0_."],
      keyFacts: ["Text values go in single quotes: 'session_start'."], examples: [], misconceptions: ["COUNT(*) without a filter does not give visits or users."] },
    { id: "c5t4-n2", heading: "Four steps in one query", slides: [21, 22], code: ["funnel4"],
      fromSlides: [{ text: "Read it from the inside out:", slide: 22 }, { text: "A user who viewed 20 products is still counted as one.", slide: 22 }],
      simple: "For each row, IF asks: is this the event I want? If yes it keeps the user's ID, if no it gives NULL. COUNT(DISTINCT …) then counts each ID once and ignores the NULLs.",
      deep: "Read COUNT(DISTINCT IF(event_name = 'view_item', user_pseudo_id, NULL)) AS viewed_item from the inside out. 1) event_name = 'view_item' checks the row. 2) IF returns the user's ID when true and NULL when not. 3) COUNT(DISTINCT …) counts each ID once and ignores NULLs, so 20 product views by one person still count as 1. 4) AS names the column. Repeat the line for add_to_cart, begin_checkout and purchase and you have a funnel of people in a single row. On the real sample the result on slide 23 is 61,252 → 12,545 → 9,715 → 4,419.",
      exam: ["Inside out: test → IF gives ID or NULL → COUNT DISTINCT → AS.", "COUNT ignores NULLs.", "The result counts people, not actions."],
      keyFacts: ["Real sample result: 61,252 viewed, 12,545 added to cart, 9,715 began checkout, 4,419 purchased."], examples: [], misconceptions: ["COUNTIF(event_name = 'view_item') counts product views, not people."] },
    { id: "c5t4-n3", heading: "Why IF inside COUNT, not WHERE", slides: [23],
      fromSlides: [{ text: "This technique is called conditional aggregation.", slide: 23 }],
      simple: "WHERE throws away the other rows before counting, so you could count only one step per query. With IF inside each COUNT, all rows stay and every column picks its own.",
      deep: "A filter such as WHERE event_name = 'purchase' removes every other row first. Nothing is left for the other three steps, so you would need four queries. Putting the condition inside each COUNT lets one pass over the data fill four columns side by side. The same idea works for dates, devices or countries.",
      exam: ["WHERE removes rows before counting: one step per query.", "IF inside COUNT: all steps in one pass.", "Name: conditional aggregation."],
      keyFacts: [], examples: [], misconceptions: ["Adding four conditions joined with AND to WHERE does not work: one row has only one event_name."] }
  ],
  steps: [
    { title: "Check the row", what: "event_name = 'view_item' is true or false for each row.", why: "Every row is one event.", visual: "event_name    = 'view_item' ?\nview_item     yes\nscroll        no\nview_item     yes" },
    { title: "Keep the ID or NULL", what: "IF(…, user_pseudo_id, NULL) returns the user's ID for yes and NULL for no.", why: "NULL means empty, and COUNT ignores it.", check: { q: "What does IF return for a scroll row?", options: ["The user's ID", "NULL", "0"], answer: 1, explain: "The test is false, so the third part, NULL, is returned." } },
    { title: "Count each ID once", what: "COUNT(DISTINCT …) counts different IDs.", why: "The same person can view many products.", check: { q: "Sara views 10 products, Ali views 1. What is viewed_item?", options: ["11", "2", "10"], answer: 1, explain: "Two different people." } },
    { title: "Name it and repeat", what: "AS viewed_item names the column. Copy the line for the other events.", why: "One query, four columns, one funnel.", practical: "Try exercise 5 in the SQL Lab." }
  ],
  visual: { type: "bars", title: "The four-step funnel of the real sample", caption: "Users per step from slide 23.", slides: [21, 23], data: { groups: ["Users"], series: [{ label: "Viewed item", values: [61252], detail: "61,252 users viewed at least one product." }, { label: "Added to cart", values: [12545], detail: "12,545 users: about 20% of the viewers." }, { label: "Began checkout", values: [9715], detail: "9,715 users: about 77% of those who added to cart." }, { label: "Purchased", values: [4419], detail: "4,419 users: about 45% of those who began checkout." }], unit: "" } },
  examples: [
    { concept: "The same data, three different counts", example: "Sara opens the shop once, views 10 products and buys one.", walkthrough: ["COUNT(*) counts all her events: every page view, scroll and click.", "COUNTIF(event_name = 'view_item') gives 10: product views.", "COUNT(DISTINCT IF(event_name = 'view_item', user_pseudo_id, NULL)) gives 1: a person."], application: "Before you write a query, decide what you count: events, visits or people.",
      check: { q: "Your funnel should show people. Which do you use?", options: ["COUNT(*)", "COUNTIF(…)", "COUNT(DISTINCT IF(…))"], answer: 2, explain: "Only DISTINCT user IDs give people." } }
  ],
  flashcards: [
    { id: "c5t4-f1", front: "How do you count sessions in this chapter's test query?", back: "COUNT(*) with WHERE event_name = 'session_start'.", slide: 19 },
    { id: "c5t4-f2", front: "What does AS do?", back: "It names the result column (otherwise f0_).", slide: 19 },
    { id: "c5t4-f3", front: "IF(condition, user_pseudo_id, NULL)", back: "The user's ID when the condition is true, NULL when it is not.", slide: 22 },
    { id: "c5t4-f4", front: "What does COUNT(DISTINCT x) do with NULL?", back: "It ignores it.", slide: 22 },
    { id: "c5t4-f5", front: "Conditional aggregation", back: "IF inside COUNT: several conditions counted side by side in one pass.", slide: 23 },
    { id: "c5t4-f6", front: "Why not WHERE event_name = 'purchase' for a funnel?", back: "It removes all other rows before counting, so only one step can be counted.", slide: 23 }
  ],
  quiz: [
    { id: "c5t4-q1", type: "mcq", difficulty: "easy", prompt: "SELECT COUNT(*) FROM `…events_*` with no WHERE counts…", options: ["Users", "Sessions", "All events", "Purchases"], answer: 2, explain: "Each row is an event.", slide: 20, section: "c5t4-n1" },
    { id: "c5t4-q2", type: "fill", difficulty: "easy", prompt: "Complete the filter that counts sessions: WHERE event_name = '___'", answer: ["session_start"], explain: "Each visit has one session_start event.", slide: 20, section: "c5t4-n1" },
    { id: "c5t4-q3", type: "tf", difficulty: "easy", prompt: "COUNT(DISTINCT …) counts NULL as one value.", answer: false, explain: "NULLs are ignored.", slide: 22, section: "c5t4-n2" },
    { id: "c5t4-q4", type: "mcq", difficulty: "medium", prompt: "Why put IF inside COUNT instead of using WHERE for a funnel?", options: ["It is shorter", "One pass can count all the steps side by side", "WHERE does not work with text", "It costs nothing"], answer: 1, explain: "WHERE would remove the rows of the other steps.", slide: 23, section: "c5t4-n3" },
    { id: "c5t4-q5", type: "match", difficulty: "medium", prompt: "Match the expression to what it counts.", options: [["COUNT(*)", "Events"], ["COUNT(DISTINCT user_pseudo_id)", "Users"], ["COUNTIF(event_name = 'page_view')", "Page views"]], explain: "Rows, different IDs, and rows that pass a test.", slide: 22, section: "c5t4-n2" },
    { id: "c5t4-q6", type: "mcq", difficulty: "hard", scenario: "Rows: Sara view_item, Sara view_item, Ali view_item, Ali purchase, Lina scroll.", prompt: "What is COUNT(DISTINCT IF(event_name = 'view_item', user_pseudo_id, NULL))?", options: ["2", "3", "4", "5"], answer: 0, explain: "Sara and Ali viewed items. Lina's row and the purchase become NULL.", slide: 22, section: "c5t4-n2" }
  ]
}
] });
