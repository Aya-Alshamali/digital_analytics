/* FILE: data/ch5b.js — FocusNest lesson content for Chapter 5 (part B, slides 24–54), written from data/slides-ch5.js (deck ch5).
   Slide-verbatim text lives in `fromSlides`; all other prose is FocusNest's added explanation.
   `code` in a note = names of ready-made queries in js/sql-lab.js (shown with an "Open in SQL Lab" button). */
(window.FN_SEED = window.FN_SEED || []).push({ chapter: "ch5", order: 2, title: "Using BigQuery with GA4", topics: [

/* ===================================================================== */
{
  id: "c5t5", title: "The Export Schema: One Row = One Event", slides: [24, 25, 26, 27, 28, 29, 30, 31], minutes: 20,
  overview: {
    about: "How the GA4 export table is built: one row per event, three ways of storing data inside a row, the fields you use most, and how to identify users, sessions and time.",
    why: "The schema is the same for every GA4 property. Learn it once and you can query any GA4 export.",
    objectives: ["Say what a schema is.", "Count users, sessions and events in a small table.", "Tell simple, RECORD and REPEATED fields apart and read each one.", "Explain why a session needs two IDs."],
    vocabulary: [
      { term: "Schema", def: "The blueprint of a table: which columns exist, their names, their types and how they are organised.", slide: 25 },
      { term: "RECORD", def: "A folder of related fields, such as device or geo. Read it with a dot.", slide: 28 },
      { term: "REPEATED", def: "A list inside one row, such as event_params or items. Open it with UNNEST.", slide: 28 },
      { term: "user_pseudo_id", def: "GA4's anonymous ID for a browser or app installation, from the _ga cookie.", slide: 26 },
      { term: "ga_session_id", def: "The time the session started, in seconds. Unique only per user.", slide: 31 },
      { term: "user_id", def: "Your own login or customer ID, present only if your site sends it.", slide: 31 }
    ],
    hook: "Five rows. How many users? One. How many sessions? One. That is the whole idea of this table."
  },
  notes: [
    { id: "c5t5-n1", heading: "One row is one event", slides: [25, 26, 27],
      fromSlides: [{ text: "There is no sessions table and no users table with metrics: sessions, users and conversions are things you calculate by grouping and counting rows.", slide: 26 }],
      simple: "Each row is one thing a visitor did. A visit with five actions makes five rows. Users and sessions are not stored as numbers; you calculate them.",
      deep: "A schema is the blueprint of a table: column names, data types and organisation, like spreadsheet headers before any row is filled in. Google defines the GA4 export schema and it is the same for every property in the world. In it, a visitor who opens a page, scrolls, adds to cart and buys creates at least five rows. If those rows share the same user_pseudo_id and session ID, they are 5 events, 1 user, 1 session and 1 conversion. The types you meet are STRING (text), INTEGER (whole numbers), FLOAT (decimals), BOOLEAN (true or false) and RECORD (a group of sub-fields).",
      exam: ["Schema = structure, not data. The same for every GA4 property.", "One row = one event.", "Users, sessions and conversions are calculated by grouping and counting.", "Five rows, same user + session = 5 events, 1 user, 1 session."],
      keyFacts: ["Types: STRING, INTEGER, FLOAT, BOOLEAN, RECORD."], examples: ["session_start, page_view, add_to_cart, purchase with the same user_pseudo_id 123.456 is one visit with four events."],
      misconceptions: ["Slide 26 draws ga_session_id as a normal column to keep it simple. In the real table it is inside event_params (slide 31), so you need UNNEST."] },
    { id: "c5t5-n2", heading: "Three ways to store data in a row", slides: [28, 29],
      fromSlides: [{ text: "Lists cannot be filtered or grouped directly; you first open them with UNNEST.", slide: 28 }, { text: "A row is an envelope.", slide: 29 }],
      simple: "Think of an envelope. Simple fields are labels on the outside: read them directly. A RECORD is one form inside: read it with a dot. A REPEATED field is a stack of forms: open it with UNNEST.",
      deep: "Simple fields hold one value each, such as event_name, event_date and user_pseudo_id. A RECORD groups related fields: device holds the category, and geo holds the country and city, so you write geo.country. A REPEATED field holds a list inside one row: event_params can have 5, 10 or 30 parameters, and items can hold several products of one purchase. You cannot filter or group a list directly. UNNEST takes the forms out of the envelope and lays them on the table one by one, so each one becomes a row you can read.",
      exam: ["Simple → SELECT event_name.", "RECORD → a dot: SELECT geo.country.", "REPEATED → UNNEST(event_params) or UNNEST(items).", "Envelope: label, form, stack of forms."],
      keyFacts: ["The two lists to remember: event_params and items."], examples: ["One purchase of a hoodie and two mugs is one row with two entries in items."],
      misconceptions: ["event_params.key gives an error. A dot works on a RECORD, not on a list."] },
    { id: "c5t5-n3", heading: "The fields you will use most", slides: [30],
      fromSlides: [{ text: "device.category means “the category field inside the device record”.", slide: 30 }],
      simple: "Learn about ten fields: event_date, event_timestamp, event_name, user_pseudo_id, device.category, geo.country, event_params, ecommerce.purchase_revenue, items, and user_id.",
      deep: "event_date is text (STRING) like 20261104 in the property's time zone. event_timestamp is a whole number: microseconds in UTC. event_name holds page_view, scroll, purchase or your custom events. user_pseudo_id is the anonymous browser ID; user_id is your own login ID, only if you send it. device.category is desktop, mobile or tablet. geo.country and geo.city are estimated from the IP address. event_params is the list of key/value details, and items is the list of products with item_name, quantity and item_revenue. ecommerce.purchase_revenue is the revenue of a purchase event.",
      exam: ["event_date = STRING, property time zone, so it needs quotes: '20201208'.", "event_timestamp = INTEGER, microseconds, UTC.", "event_params and items are RECORD (repeated).", "geo comes from the IP address, so it is an estimate."],
      keyFacts: ["event_date looks like a number but it is text."], examples: [], misconceptions: ["event_date and event_timestamp can show different days for the same event, because their time zones differ."] },
    { id: "c5t5-n4", heading: "Users, sessions and time", slides: [31],
      fromSlides: [{ text: "It is unique only per user; two users can share the same number.", slide: 31 }],
      simple: "Users = count different user_pseudo_id values. A session = user_pseudo_id together with ga_session_id. The ID is a browser, not a person: a phone and a laptop make two IDs.",
      deep: "user_pseudo_id comes from the visitor's _ga cookie or the app installation. It identifies a browser or device: one person on phone and laptop has two, and clearing cookies creates a new one. ga_session_id is stored inside event_params as an integer, the start time of the session in seconds. Two people who start in the same second share the number, so count sessions with both IDs together. event_timestamp is in microseconds, UTC; convert TIMESTAMP_MICROS(event_timestamp) to your own time zone, for example Asia/Amman. user_id recognises the same person across devices, but it must respect consent and your privacy policy.",
      exam: ["Users = COUNT(DISTINCT user_pseudo_id).", "Session = user_pseudo_id + ga_session_id.", "Phone + laptop = two IDs. Cleared cookies = a new ID.", "Local time: convert TIMESTAMP_MICROS(event_timestamp)."],
      keyFacts: ["ga_session_id is the session's start time in seconds."], examples: [], misconceptions: ["COUNT(DISTINCT ga_session_id) gives too few sessions. Test it in the SQL Lab, exercise 11."] }
  ],
  steps: [],
  visual: { type: "dragsort", title: "How do you read this field?", caption: "Drop each field into the right box (slides 28 and 30).", slides: [28, 30], data: { buckets: [{ id: "simple", label: "Simple: read directly" }, { id: "record", label: "RECORD: use a dot" }, { id: "rep", label: "REPEATED: use UNNEST" }], items: [
    { text: "event_name", bucket: "simple", why: "One value per row." }, { text: "country in geo", bucket: "record", why: "geo.country" }, { text: "page_location", bucket: "rep", why: "It is a line inside the event_params list." }, { text: "user_pseudo_id", bucket: "simple", why: "One value per row." }, { text: "category in device", bucket: "record", why: "device.category" }, { text: "products in items", bucket: "rep", why: "One purchase can hold several products." }, { text: "event_date", bucket: "simple", why: "One text value per row." }, { text: "ga_session_id", bucket: "rep", why: "It is a line inside event_params (int_value)." }] } },
  examples: [
    { concept: "Counting users, sessions and events by hand", example: "Rows (user, session): A 100, A 100, A 200, B 100, B 100.", walkthrough: ["Events: 5 rows = 5 events.", "Users: A and B = 2.", "Sessions: the pairs A-100, A-200, B-100 = 3.", "Counting session numbers alone gives only 100 and 200 = 2, which is wrong."], application: "Always join both IDs when you count sessions.",
      check: { q: "What does COUNT(DISTINCT user_pseudo_id) return here?", options: ["2", "3", "5"], answer: 0, explain: "There are two different users, A and B." } }
  ],
  flashcards: [
    { id: "c5t5-f1", front: "What is a schema?", back: "The blueprint of a table: column names, types and organisation. Not the data.", slide: 25 },
    { id: "c5t5-f2", front: "One row in the GA4 export = ?", back: "One event.", slide: 26 },
    { id: "c5t5-f3", front: "How do you read a RECORD?", back: "With a dot: geo.country, device.category.", slide: 28 },
    { id: "c5t5-f4", front: "How do you read a REPEATED field?", back: "Open it with UNNEST.", slide: 28 },
    { id: "c5t5-f5", front: "How do you identify a session?", back: "user_pseudo_id + ga_session_id together.", slide: 31 },
    { id: "c5t5-f6", front: "event_date vs event_timestamp", back: "Text in the property's time zone vs a number in microseconds, UTC.", slide: 30 },
    { id: "c5t5-f7", front: "user_pseudo_id vs user_id", back: "Anonymous browser or device ID vs your own login ID (only if you send it).", slide: 31 }
  ],
  quiz: [
    { id: "c5t5-q1", type: "mcq", difficulty: "easy", prompt: "What is one row in the GA4 export?", options: ["One user", "One session", "One event", "One day"], answer: 2, explain: "Users and sessions are calculated from the rows.", slide: 26, section: "c5t5-n1" },
    { id: "c5t5-q2", type: "match", difficulty: "easy", prompt: "Match each kind of field to the way you read it.", options: [["Simple field", "Directly"], ["RECORD", "With a dot"], ["REPEATED", "With UNNEST"]], explain: "The three ways of slide 28.", slide: 28, section: "c5t5-n2" },
    { id: "c5t5-q3", type: "fill", difficulty: "easy", prompt: "Write the field for the visitor's country.", answer: ["geo.country"], explain: "country is inside the geo record.", slide: 30, section: "c5t5-n3" },
    { id: "c5t5-q4", type: "mcq", difficulty: "medium", prompt: "Which condition works for one day?", options: ["event_date = 20201208", "event_date = '20201208'", "event_date = `20201208`", "event_date = 8 December"], answer: 1, explain: "event_date is a STRING, so the value needs quotes. Backticks are for table names.", slide: 30, section: "c5t5-n3" },
    { id: "c5t5-q5", type: "tf", difficulty: "medium", prompt: "One person using a phone and a laptop normally has two user_pseudo_id values.", answer: true, explain: "The ID belongs to a browser or device, not a person.", slide: 31, section: "c5t5-n4" },
    { id: "c5t5-q6", type: "mcq", difficulty: "hard", scenario: "Two users start a visit in the same second, so both have ga_session_id 1730700000.", prompt: "How do you still count 2 sessions?", options: ["COUNT(DISTINCT ga_session_id)", "Count each user_pseudo_id + ga_session_id pair once", "COUNT(*)", "COUNT(DISTINCT event_date)"], answer: 1, explain: "The session number is unique only per user.", slide: 31, section: "c5t5-n4" },
    { id: "c5t5-q7", type: "mcq", difficulty: "hard", scenario: "Rows: A-100, A-100, A-200, B-100 (user-session).", prompt: "How many users and sessions?", options: ["2 users, 3 sessions", "2 users, 2 sessions", "4 users, 4 sessions", "3 users, 2 sessions"], answer: 0, explain: "Users A and B; pairs A-100, A-200 and B-100.", slide: 26, section: "c5t5-n1" }
  ]
},

/* ===================================================================== */
{
  id: "c5t6", title: "UNNEST & Traffic Sources", slides: [32, 33, 34, 35, 36], minutes: 25,
  overview: {
    about: "How to pull one detail, such as page_location, out of the event_params list with UNNEST, and which of the three traffic-source fields answers which question.",
    why: "UNNEST is the one trick that makes GA4 data different from ordinary tables. The wrong value column is the most common beginner error.",
    objectives: ["Explain why SELECT page_location fails.", "Write the UNNEST pattern from memory.", "Choose between string_value and int_value.", "Pick the right traffic-source field for a question."],
    vocabulary: [
      { term: "event_params", def: "A list of details inside every event; each has a key (name) and a value.", slide: 32 },
      { term: "UNNEST", def: "Opens a list so each entry becomes its own small row.", slide: 34 },
      { term: "string_value / int_value", def: "Two of the four value columns: text and whole numbers. Only one is filled per line.", slide: 32 },
      { term: "Scope", def: "The level a value belongs to: the user, the session or the event.", slide: 36 },
      { term: "UTM tags", def: "Labels added to the end of a link that tell GA4 where a click came from.", slide: 36 },
      { term: "Last non-direct click", def: "A visitor who types your address is credited to their last real campaign, not to direct.", slide: 36 }
    ],
    hook: "Want the price of the bread? Open the receipt, find the bread line, read the price. That is UNNEST."
  },
  notes: [
    { id: "c5t6-n1", heading: "The list inside every event", slides: [32, 33], code: ["params"],
      fromSlides: [{ text: "Only one value column is filled; the others are null.", slide: 32 }, { text: "Picking the wrong one returns NULL, the most common beginner error.", slide: 32 }],
      simple: "Each event carries a small list of details, like the lines on a shop receipt. Every line has a key (the name) and a value. Text is in string_value and whole numbers are in int_value.",
      deep: "Every site sends different and custom parameters, so instead of one column per detail GA4 stores a list that can hold any key without changing the table. The value has four columns: string_value, int_value, float_value and double_value. Only one is filled. page_location and page_title are text; ga_session_id, ga_session_number and engagement_time_msec are whole numbers. SELECT page_location gives an error because page_location is not a column. It is hidden inside the list. The query below opens the list, so you can see the lines of one event.",
      exam: ["event_params = list of key + value.", "Four value columns, one filled.", "Wrong value column → NULL, not an error.", "SELECT page_location → error, because it is not a column."],
      keyFacts: ["Text: page_location, page_title. Whole number: ga_session_id, ga_session_number, engagement_time_msec."], examples: [],
      misconceptions: ["NULL does not mean the detail is missing. First check that you used the right value column."] },
    { id: "c5t6-n2", heading: "The pattern to learn by heart", slides: [34], code: ["q2"],
      fromSlides: [{ text: "“Open this event’s list of details, find the line called page_location, take its text, and call it page.”", slide: 34 }],
      simple: "(SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'page_location') AS page. To read another detail, change only the key and the value column.",
      deep: "BigQuery does it in this order: 1) FROM UNNEST(event_params) opens the list and makes each detail a small row. 2) WHERE key = 'page_location' keeps one line. 3) SELECT value.string_value takes the text of that line. 4) AS page names the answer. The brackets make it a mini-query that gives one answer per event, which is why it can stand in the SELECT list like a column. For page_title keep string_value; for ga_session_id and engagement_time_msec use int_value.",
      exam: ["Order: UNNEST → WHERE key → value column → AS.", "The brackets make a mini-query: one answer per event.", "Change only two things: the key and the value column."],
      keyFacts: ["ga_session_id → int_value. page_title → string_value."], examples: ["(SELECT value.int_value FROM UNNEST(event_params) WHERE key = 'ga_session_id') AS session_id"],
      misconceptions: ["The key needs quotes: key = 'page_location'. Without quotes BigQuery looks for a column with that name."] },
    { id: "c5t6-n3", heading: "Three traffic-source fields: Sara's story", slides: [35],
      fromSlides: [{ text: "Remembers how the person arrived the very first time. It never changes.", slide: 35 }],
      simple: "In March Sara found the shop on Google. Today she clicks an Instagram ad and buys. traffic_source says Google (first ever). The session field says Instagram (this visit). collected_traffic_source has the tags on one event only.",
      deep: "traffic_source has user scope: it remembers the very first source and never changes, so for Sara it stays google / organic. session_traffic_source_last_click has session scope: it remembers what brought this visit and matches GA4's Traffic acquisition report, so today it is instagram / paid_social. collected_traffic_source has event scope: the raw campaign tags that came with one event, so it shows instagram / paid_social on the landing page only and is usually empty on the other events of the visit.",
      exam: ["traffic_source = user scope = first source ever.", "session_traffic_source_last_click = session scope = this visit.", "collected_traffic_source = event scope = raw tags on one event."],
      keyFacts: ["Sara is a fictional example."], examples: [], misconceptions: ["traffic_source does not tell you what brought today's sale. It tells you how the person first found you."] },
    { id: "c5t6-n4", heading: "Which field do I use?", slides: [36], code: ["source"],
      fromSlides: [{ text: "From July 2024. For older data (e.g. the 2020–21 sample) use traffic_source.source.", slide: 36 }],
      simple: "New users: traffic_source. Visits and sales: session_traffic_source_last_click. Raw UTM tags: collected_traffic_source. Not sure: the session field. The practice data is from 2020–21, so there you can use only traffic_source.",
      deep: "Start from your question. Which channels bring NEW users? traffic_source, because it keeps the first source ever. Which channels bring visits and sales? session_traffic_source_last_click, because it gives the source of each visit. Do you want raw UTM tags for your own model? collected_traffic_source. In SQL read the dots like a folder path: session_traffic_source_last_click.manual_campaign.source. That field exists only from July 2024. The query below counts sessions by first source and medium. Slide 37 lists such a query but the slides do not show it, so this version is FocusNest's.",
      exam: ["New users → traffic_source.", "Visits and sales, or not sure → session_traffic_source_last_click.", "Raw UTM tags → collected_traffic_source.", "The session field starts in July 2024."],
      keyFacts: ["Last non-direct click: someone who types your address is credited to their last real campaign."], examples: [], misconceptions: ["The three fields are not duplicates. They answer three different questions."] }
  ],
  steps: [
    { title: "Open the list", what: "FROM UNNEST(event_params) turns each detail of this event into a small row.", why: "You cannot pick from a list that is closed.", visual: "key             string_value            int_value\npage_location   https://shop.com/bags   null\npage_title      Bags                    null\nga_session_id   null                    1730700000" },
    { title: "Keep one line", what: "WHERE key = 'page_location' keeps the line with that name.", why: "Without it the mini-query returns several lines and fails.", check: { q: "What happens without WHERE key = …?", options: ["BigQuery takes the first line", "An error: more than one element", "NULL"], answer: 1, explain: "A mini-query in SELECT must give one value per event." } },
    { title: "Take the value", what: "SELECT value.string_value takes the text of that line.", why: "Only one value column is filled.", check: { q: "Which column holds ga_session_id?", options: ["string_value", "int_value", "float_value"], answer: 1, explain: "It is a whole number." } },
    { title: "Name it", what: "AS page gives the answer a name.", why: "Now GROUP BY page and ORDER BY can use it.", practical: "Say it as one sentence, then write it without looking.", visual: "(SELECT value.string_value\n FROM UNNEST(event_params)\n WHERE key = 'page_location') AS page" }
  ],
  visual: { type: "compare", title: "Three fields, one visitor", caption: "What each field shows for Sara today (slide 35).", slides: [35, 36], data: { columns: ["traffic_source", "session_traffic_source_last_click", "collected_traffic_source"], rows: [
    { label: "Scope", values: ["User", "Session", "Event"], detail: "Whole history, one visit, or one action." },
    { label: "For Sara today", values: ["google / organic", "instagram / paid_social", "instagram / paid_social, landing page only"], detail: "She first came from Google in March. Today she clicked an Instagram ad." },
    { label: "Use it for", values: ["Channels that bring new users", "Channels that bring visits and sales", "Raw UTM tags for your own model"], detail: "Not sure? Use the session field: it matches GA4's Traffic acquisition report." },
    { label: "In the 2020–21 sample?", values: ["Yes", "No, from July 2024", "No"], detail: "For older data slide 36 says to use traffic_source.source." }] } },
  examples: [
    { concept: "A column full of NULLs", example: "A student writes (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'ga_session_id') and every row shows null.", walkthrough: ["There is no error, so the pattern itself is right.", "ga_session_id is a whole number, so string_value is empty.", "Change string_value to int_value and the numbers appear."], application: "NULL everywhere? Check the value column first, then the spelling of the key.",
      check: { q: "Which one reads engagement_time_msec?", options: ["value.string_value", "value.int_value", "value.key"], answer: 1, explain: "Slide 34: engagement_time_msec → int_value." } }
  ],
  flashcards: [
    { id: "c5t6-f1", front: "The UNNEST pattern for page_location", back: "(SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'page_location') AS page", slide: 34 },
    { id: "c5t6-f2", front: "Why does SELECT page_location fail?", back: "It is not a column; it is a line inside the event_params list.", slide: 33 },
    { id: "c5t6-f3", front: "What do you get from the wrong value column?", back: "NULL. The most common beginner error.", slide: 32 },
    { id: "c5t6-f4", front: "Value column for ga_session_id", back: "int_value", slide: 34 },
    { id: "c5t6-f5", front: "traffic_source", back: "The first source ever. User scope. It never changes.", slide: 35 },
    { id: "c5t6-f6", front: "session_traffic_source_last_click", back: "What brought this visit. Session scope. From July 2024.", slide: 36 },
    { id: "c5t6-f7", front: "collected_traffic_source", back: "The raw campaign tags on one event. Event scope.", slide: 35 },
    { id: "c5t6-f8", front: "Not sure which traffic field to use?", back: "session_traffic_source_last_click: it matches GA4's Traffic acquisition report.", slide: 36 }
  ],
  quiz: [
    { id: "c5t6-q1", type: "mcq", difficulty: "easy", prompt: "What does UNNEST do?", options: ["Deletes duplicates", "Opens a list so each entry becomes a small row", "Sorts the result", "Joins two datasets"], answer: 1, explain: "Then you can pick the one line you want.", slide: 34, section: "c5t6-n2" },
    { id: "c5t6-q2", type: "mcq", difficulty: "easy", prompt: "Which value column holds page_title?", options: ["string_value", "int_value", "float_value", "double_value"], answer: 0, explain: "A title is text.", slide: 32, section: "c5t6-n1" },
    { id: "c5t6-q3", type: "tf", difficulty: "easy", prompt: "traffic_source changes with every visit.", answer: false, explain: "It keeps the first source ever.", slide: 35, section: "c5t6-n3" },
    { id: "c5t6-q4", type: "match", difficulty: "medium", prompt: "Match each question to its field.", options: [["Which channels bring new users?", "traffic_source"], ["Which channels bring visits and sales?", "session_traffic_source_last_click"], ["Raw UTM tags for my own model", "collected_traffic_source"]], explain: "The table on slide 36.", slide: 36, section: "c5t6-n4" },
    { id: "c5t6-q5", type: "fill", difficulty: "medium", prompt: "Complete: (SELECT value.___ FROM UNNEST(event_params) WHERE key = 'ga_session_id')", answer: ["int_value"], explain: "ga_session_id is a whole number.", slide: 34, section: "c5t6-n2" },
    { id: "c5t6-q6", type: "mcq", difficulty: "medium", prompt: "In what order does BigQuery work through the UNNEST pattern?", options: ["SELECT, UNNEST, WHERE, AS", "UNNEST, WHERE, SELECT, AS", "WHERE, SELECT, UNNEST, AS", "AS, SELECT, UNNEST, WHERE"], answer: 1, explain: "Open the list, keep one line, take the value, name it.", slide: 34, section: "c5t6-n2" },
    { id: "c5t6-q7", type: "mcq", difficulty: "hard", scenario: "Lina first came from a newsletter in May. Today she types the address, and her last real campaign was a Google ad last week.", prompt: "What does traffic_source show?", options: ["direct", "google / cpc", "newsletter / email", "NULL"], answer: 2, explain: "traffic_source keeps the first source ever. The session field would credit the Google ad (last non-direct click).", slide: 36, section: "c5t6-n3" },
    { id: "c5t6-q8", type: "mcq", difficulty: "hard", scenario: "A query on the 2020–21 sample uses session_traffic_source_last_click and fails.", prompt: "Why?", options: ["The field needs UNNEST", "The field exists only from July 2024", "The sample has no users", "It needs quotes"], answer: 1, explain: "For older data use traffic_source.source.", slide: 36, section: "c5t6-n4" }
  ]
},

/* ===================================================================== */
{
  id: "c5t7", title: "SQL Building Blocks: Queries 1 & 2", slides: [37, 38, 39, 40, 41, 42, 43], minutes: 25,
  overview: {
    about: "Six SQL keywords, two GA4 tricks (_TABLE_SUFFIX and UNNEST), the order in which BigQuery reads a query, and the first two marketing queries: event counts and top pages.",
    why: "Most marketing questions need only these pieces. The logical order explains nearly every confusing error.",
    objectives: ["Say in plain English what each clause does.", "Put the seven logical steps in order.", "Explain why an alias or a COUNT fails in WHERE.", "Read Query 1 and Query 2 line by line."],
    vocabulary: [
      { term: "GROUP BY", def: "Combines rows into groups to count or sum.", slide: 38 },
      { term: "HAVING", def: "Keeps only the groups that pass a test.", slide: 39 },
      { term: "ORDER BY … DESC", def: "Sorts the result, largest first.", slide: 50 },
      { term: "LIMIT", def: "Shows only the first N rows. It does not reduce the cost.", slide: 39 },
      { term: "_TABLE_SUFFIX", def: "The date part of events_*, used to choose the date range.", slide: 38 },
      { term: "Alias", def: "The name you give a column with AS.", slide: 39 }
    ],
    hook: "You write SELECT first, but BigQuery reads it fifth. That one fact explains most errors."
  },
  notes: [
    { id: "c5t7-n1", heading: "The building blocks", slides: [38],
      fromSlides: [{ text: "GA4 trick 1: choose the date range", slide: 38 }, { text: "GA4 trick 2: open nested lists", slide: 38 }],
      simple: "SELECT what to show, FROM which table, WHERE which rows, GROUP BY which groups, ORDER BY how to sort, LIMIT how many rows. For GA4 add _TABLE_SUFFIX for dates and UNNEST for lists.",
      deep: "SELECT names the columns or calculations. FROM names the table in backticks. WHERE keeps matching rows. GROUP BY puts rows into groups so you can count or sum each one. ORDER BY sorts; ORDER BY 2 DESC means by the second column, largest first. LIMIT 10 shows ten rows. _TABLE_SUFFIX is the part of the table name that the * stands for, so _TABLE_SUFFIX BETWEEN '20210101' AND '20210131' reads January only. Useful functions: COUNT(*), COUNT(DISTINCT x), COUNTIF(test), SUM(x), ROUND(x, 2) and CONCAT(a, b).",
      exam: ["Write order: SELECT, FROM, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.", "_TABLE_SUFFIX BETWEEN '20210101' AND '20210131' = January 2021.", "ORDER BY 2 DESC = by the second column, largest first."],
      keyFacts: ["BETWEEN includes both ends.", "_TABLE_SUFFIX values are text, so they need quotes."], examples: [], misconceptions: ["_TABLE_SUFFIX works only when the address ends with *."] },
    { id: "c5t7-n2", heading: "The order BigQuery really reads", slides: [39],
      fromSlides: [{ text: "Write in reading order; think in logical order.", slide: 39 }, { text: "It runs after all data has been read.", slide: 39 }],
      simple: "BigQuery reads FROM, WHERE, GROUP BY, HAVING, SELECT, ORDER BY, LIMIT. So WHERE does not know names you make in SELECT, and it cannot use COUNT.",
      deep: "1 FROM finds the tables and opens any UNNEST in FROM. 2 WHERE drops rows. 3 GROUP BY makes groups. 4 HAVING keeps only some groups. 5 SELECT computes the columns. 6 ORDER BY sorts. 7 LIMIT cuts the output. Three results follow. Aliases in WHERE fail, because WHERE runs before SELECT: repeat the expression or build it in a WITH step first. No COUNT in WHERE, because no group exists yet: use HAVING COUNT(*) > 100. LIMIT does not save money, because it runs after all the data has been read. One exception: BigQuery allows GROUP BY with an alias from SELECT (slide 43).",
      exam: ["FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT.", "Alias in WHERE fails. Alias in GROUP BY and ORDER BY works.", "Filter rows with WHERE, groups with HAVING.", "LIMIT does not reduce the cost."],
      keyFacts: ["A date filter on _TABLE_SUFFIX does reduce the cost."], examples: ["Wrong: WHERE COUNT(*) > 100. Right: GROUP BY event_name HAVING COUNT(*) > 100."], misconceptions: ["HAVING is not a second WHERE. It works on groups after counting."] },
    { id: "c5t7-n3", heading: "Query 1: which events happen most?", slides: [40, 41], code: ["q1"],
      fromSlides: [{ text: "event_count = how often; users = how widely.", slide: 41 }],
      simple: "This query gives one row per event name with two numbers: how often it happened and how many users did it. It is a health check of your tracking.",
      deep: "SELECT event_name is the grouping column, so each event type appears once. COUNT(*) counts every row in the group, and COUNT(DISTINCT user_pseudo_id) counts each device ID once. The date filter keeps only the 31 January tables, so fewer bytes are processed. GROUP BY event_name makes the groups and ORDER BY event_count DESC puts the largest first. On the real sample page_view leads with 419,004 events from 94,630 users. Many events from few users means a small group repeats the action. Business use: are add_to_cart and purchase there? Is a custom event missing or suspiciously large?",
      exam: ["event_count = how often. users = how widely.", "31 daily tables are read, not all of them.", "Use: a tracking health check."],
      keyFacts: ["Real sample, January 2021: page_view 419,004 events and 94,630 users."], examples: [], misconceptions: ["The users column cannot be added up. The same person appears in many events."] },
    { id: "c5t7-n4", heading: "Query 2: the top 20 pages", slides: [42, 43], code: ["q2"],
      fromSlides: [{ text: "Top pages show where attention goes.", slide: 43 }],
      simple: "The UNNEST pattern reads page_location from each event and names it page. Keep only page_view events, count per page, sort and show 20.",
      deep: "The filter has two parts joined with AND: the first week of 2021 and event_name = 'page_view'. Without the second part scrolls and clicks would inflate the counts. Each remaining row is one page view, so COUNT(*) is the number of views. GROUP BY page works with the alias because BigQuery specially allows it. On the real sample the top page had 17,039 views. Business use: compare the top pages with pages that lead to purchases, to find content that attracts but doesn't convert.",
      exam: ["AND event_name = 'page_view' keeps scrolls and clicks out.", "GROUP BY page may use the alias.", "LIMIT 20 shows 20 rows but does not lower the cost.", "Use: find pages that attract but don't convert."],
      keyFacts: [], examples: [], misconceptions: ["You cannot add WHERE page = '…' to this query. Use the full UNNEST expression or a WITH step."] }
  ],
  steps: [
    { title: "FROM", what: "Find the tables and open any UNNEST in FROM.", why: "There is nothing to filter before the rows exist." },
    { title: "WHERE", what: "Drop rows that don't match: dates and event names.", why: "Single events are checked, before any counting.", check: { q: "Can WHERE use COUNT(*)?", options: ["Yes", "No, groups don't exist yet"], answer: 1, explain: "Use HAVING after GROUP BY." } },
    { title: "GROUP BY", what: "Put the remaining rows into groups.", why: "Each group becomes one result row." },
    { title: "HAVING", what: "Optional: keep only groups that pass a test, such as HAVING COUNT(*) > 100.", why: "Now the counts exist." },
    { title: "SELECT", what: "Compute the columns and give them names.", why: "Aliases are born here, in step 5.", check: { q: "Why does WHERE page = '…' fail when page is an alias?", options: ["page needs capitals", "WHERE runs before SELECT", "Aliases never work"], answer: 1, explain: "WHERE is step 2; the name is created in step 5." } },
    { title: "ORDER BY", what: "Sort the results.", why: "It runs after SELECT, so aliases work here." },
    { title: "LIMIT", what: "Cut the output to N rows, last of all.", why: "All data has already been read, so it saves no money.", practical: "Repair a broken query in SQL Lab exercise 8." }
  ],
  visual: { type: "flow", title: "The logical order of a query", caption: "Press Play to follow BigQuery through the seven steps.", slides: [39], data: { nodes: [{ label: "FROM", detail: "Find the tables; open any UNNEST in FROM." }, { label: "WHERE", detail: "Drop rows that don't match. No COUNT, no aliases." }, { label: "GROUP BY", detail: "Put the remaining rows into groups." }, { label: "HAVING", detail: "Keep only groups that pass a test." }, { label: "SELECT", detail: "Compute columns, COUNT and SUM. Aliases are created." }, { label: "ORDER BY", detail: "Sort the results." }, { label: "LIMIT", detail: "Cut the output to N rows. No money saved." }] } },
  examples: [
    { concept: "WHERE or HAVING?", example: "Show the events of January 2021 that happened more than 100 times.", walkthrough: ["January is a test on single rows, so it goes in WHERE with _TABLE_SUFFIX.", "\"More than 100 times\" is a test on groups, so it goes in HAVING.", "SELECT event_name, COUNT(*) … WHERE _TABLE_SUFFIX BETWEEN '20210101' AND '20210131' GROUP BY event_name HAVING COUNT(*) > 100"], application: "Ask yourself: can I check this on one single event? Yes: WHERE. No: HAVING.",
      check: { q: "Where does \"only mobile\" go?", options: ["WHERE", "HAVING", "LIMIT"], answer: 0, explain: "device.category can be checked on one event." } }
  ],
  flashcards: [
    { id: "c5t7-f1", front: "The logical order of a query", back: "FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT", slide: 39 },
    { id: "c5t7-f2", front: "WHERE vs HAVING", back: "WHERE filters rows before grouping; HAVING filters groups after it.", slide: 39 },
    { id: "c5t7-f3", front: "Does LIMIT save money?", back: "No. It runs after all the data has been read.", slide: 39 },
    { id: "c5t7-f4", front: "Read only January 2021", back: "WHERE _TABLE_SUFFIX BETWEEN '20210101' AND '20210131'", slide: 38 },
    { id: "c5t7-f5", front: "Why does an alias fail in WHERE?", back: "WHERE runs before SELECT, so the name does not exist yet.", slide: 39 },
    { id: "c5t7-f6", front: "event_count vs users in Query 1", back: "How often vs how widely.", slide: 41 },
    { id: "c5t7-f7", front: "Why AND event_name = 'page_view' in Query 2?", back: "So scrolls and clicks don't inflate the page counts.", slide: 43 }
  ],
  quiz: [
    { id: "c5t7-q1", type: "match", difficulty: "easy", prompt: "Match each clause to its job.", options: [["WHERE", "Keep only matching rows"], ["GROUP BY", "Combine rows into groups"], ["ORDER BY", "Sort the result"], ["LIMIT", "Show the first N rows"]], explain: "The table on slide 38.", slide: 38, section: "c5t7-n1" },
    { id: "c5t7-q2", type: "mcq", difficulty: "easy", prompt: "Which clause does BigQuery read first?", options: ["SELECT", "FROM", "WHERE", "LIMIT"], answer: 1, explain: "First it must find the tables.", slide: 39, section: "c5t7-n2" },
    { id: "c5t7-q3", type: "tf", difficulty: "easy", prompt: "LIMIT 10 makes a query cheaper.", answer: false, explain: "It runs after all the data has been read.", slide: 39, section: "c5t7-n2" },
    { id: "c5t7-q4", type: "fill", difficulty: "medium", prompt: "To keep only groups with more than 100 rows, write ___ COUNT(*) > 100.", answer: ["HAVING"], explain: "HAVING filters groups.", slide: 39, section: "c5t7-n2" },
    { id: "c5t7-q5", type: "mcq", difficulty: "medium", prompt: "What does the _TABLE_SUFFIX filter in Query 1 do?", options: ["Renames the tables", "Reads only 31 daily tables", "Sorts by date", "Removes duplicates"], answer: 1, explain: "The other tables are never read, so fewer bytes are processed.", slide: 41, section: "c5t7-n3" },
    { id: "c5t7-q6", type: "mcq", difficulty: "medium", prompt: "An event has 50,000 events but only 40 users. What does that suggest?", options: ["Very wide use", "A small group repeats the action", "The date is wrong", "Sampling"], answer: 1, explain: "Many events from few users means a small group repeats it.", slide: 41, section: "c5t7-n3" },
    { id: "c5t7-q7", type: "mcq", difficulty: "hard", scenario: "SELECT (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'page_title') AS page, COUNT(*) FROM `…events_*` WHERE page = 'Home' GROUP BY page", prompt: "Why does it fail?", options: ["GROUP BY cannot use an alias", "page does not exist yet when WHERE runs", "COUNT(*) needs a name", "page_title is a number"], answer: 1, explain: "Repeat the expression in WHERE, or build page in a WITH step first.", slide: 39, section: "c5t7-n2" },
    { id: "c5t7-q8", type: "mcq", difficulty: "hard", scenario: "In Query 2 a student removes AND event_name = 'page_view'.", prompt: "What happens?", options: ["The query fails", "The counts become too high", "Only the home page is shown", "Nothing changes"], answer: 1, explain: "Scrolls, clicks and other events also carry page_location, so they are counted too.", slide: 43, section: "c5t7-n4" }
  ]
},

/* ===================================================================== */
{
  id: "c5t8", title: "Marketing Examples & Reading Results", slides: [44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54], minutes: 30,
  overview: {
    about: "Three worked marketing examples, from query to decision: visitors per day, a three-step funnel, and the same funnel per device. Then the reasons why BigQuery and GA4 numbers differ.",
    why: "A query is only useful if it changes a decision. The exam can ask you to read a result, not only to write SQL.",
    objectives: ["Turn a daily table into patterns and decisions.", "Calculate the loss between two funnel steps as a number and as a share.", "Decide whether a problem is specific to mobile.", "Give reasons why BigQuery and GA4 numbers differ."],
    vocabulary: [
      { term: "COUNTIF(test)", def: "Counts only the rows for which the test is true.", slide: 44 },
      { term: "Funnel", def: "The steps to a purchase, with the number of people who did each one.", slide: 47 },
      { term: "SAFE_DIVIDE(a, b)", def: "a ÷ b, but NULL instead of an error when b is 0.", slide: 50 },
      { term: "Modelled data", def: "GA4 fills gaps from missing consent in its reports; the export has only collected events.", slide: 54 },
      { term: "HyperLogLog++", def: "The approximation GA4 uses to estimate unique users and sessions.", slide: 54 }
    ],
    hook: "15,793 people looked at a product and never added it to the cart. What would you fix first?"
  },
  notes: [
    { id: "c5t8-n1", heading: "Example 1: visitors per day", slides: [44, 45, 46], code: ["daily"],
      fromSlides: [{ text: "Find out what caused 8 December.", slide: 46 }, { text: "Traffic is strongest in the first two weeks and fades towards Christmas", slide: 46 }],
      simple: "One row per day shows the rhythm of the shop: strong weekdays, weaker weekends, one spike on 8 December, and a fall towards Christmas. Each pattern leads to a decision.",
      deep: "On normal weekdays the real sample has about 4,100–4,700 users and 20,000–21,500 page views. Saturday 5 and Sunday 6 December had 3,082 and 2,948 users, about 30% fewer. Tuesday 8 December had 6,689 users, about 42% more than the day before, but only 4.1 pages per user instead of about 5. Page views fall to 7,000–8,000 around Christmas and rise a little on 28–30 December. Decisions: find what caused the spike and repeat it, but check its landing page; spend more on weekdays; put most of the holiday budget into early December; use the small rise for an end-of-year offer.",
      exam: ["Weekend: about 30% fewer users than weekdays.", "Spike: 8 December, 6,689 users, +42% on the day before.", "4.1 pages per user on the spike day, about 5 normally: check the landing page.", "Decisions: repeat the spike, spend on weekdays, front-load December."],
      keyFacts: ["COUNTIF(event_name = 'page_view') counts page views; COUNT(DISTINCT user_pseudo_id) counts visitors."], examples: [],
      misconceptions: ["Slide 46 also says weekdays bring \"about 30% more\". From its own numbers (average 4,343 against 3,015 for 1–7 December) weekdays are about 44% more. \"Weekends are about 30% fewer\" is right."] },
    { id: "c5t8-n2", heading: "Example 2: where do we lose customers?", slides: [47, 48, 49], code: ["funnel3"],
      fromSlides: [{ text: "Product page → cart (15,793 people lost, the largest number)", slide: 49 }, { text: "Cart → purchase (5,138 people lost, the largest share)", slide: 49 }],
      simple: "22,906 people viewed a product, 7,113 added to cart and 1,975 bought. The first step loses the most people. The second loses the largest share. Start with the cart, because those people are closest to buying.",
      deep: "View to cart: 22,906 − 7,113 = 15,793 lost, about 69%. Cart to purchase: 7,113 − 1,975 = 5,138 lost, about 72%. Overall 1,975 of 22,906 is 8.6%. Quick win: cart reminders, because the group is smaller but one step from buying. Biggest long-term opportunity: the product page, because it loses the most people. We count user_pseudo_id because a funnel is about people: if Sara looks at 10 products she makes 10 view_item rows, but she is one person. One limit to know: this query does not check the order of the steps or that they happened in one visit.",
      exam: ["Largest number lost: view → cart (15,793, about 69%).", "Largest share lost: cart → purchase (5,138, about 72%).", "First: the cart (quick win). Long term: the product page.", "A funnel counts people, so COUNT(DISTINCT …)."],
      keyFacts: ["22,906 → 7,113 → 1,975. Overall 8.6% of viewers bought."], examples: [], misconceptions: ["The step with the largest number lost is not always the one to fix first."] },
    { id: "c5t8-n3", heading: "Example 2 extended: is mobile worse?", slides: [50, 51, 52], code: ["device"],
      fromSlides: [{ text: "The funnel is not worse on mobile.", slide: 52 }, { text: "41 buyers is too few to draw firm conclusions.", slide: 52 }],
      simple: "Add device.category and GROUP BY device to get one funnel per device. All three convert almost the same, about 8.5%. So there is no mobile problem to fix.",
      deep: "In the real sample desktop has 13,540 viewers and 1,150 buyers (8.5%), mobile 9,161 and 799 (8.7%), tablet 490 and 41 (8.4%). About 31% add to cart and about 27% of carts are bought on every device. Decisions: don't make mobile checkout the priority; fix what hurts every device, the product page and the abandoned carts; split the ad budget by reach and cost, not by conversion; keep tablet low priority. SAFE_DIVIDE(a, b) gives NULL if b is 0, while a normal a / b would stop the whole query with a division by zero error. 100 * turns 0.086 into 8.6 and ROUND(…, 1) keeps one decimal.",
      exam: ["GROUP BY device = one funnel per device.", "Result: 8.5%, 8.7%, 8.4%. Mobile is not worse.", "SAFE_DIVIDE: NULL instead of a division by zero error.", "Split the budget by reach and cost."],
      keyFacts: ["Share of viewers: desktop about 58%, mobile about 40%, tablet about 2%."], examples: [], misconceptions: ["Fewer buyers on mobile does not mean it converts worse. Compare the percentages, not the counts."] },
    { id: "c5t8-n4", heading: "Next questions: products", slides: [53], code: ["products"],
      fromSlides: [{ text: "Which products are viewed a lot but rarely added to cart?", slide: 53 }],
      simple: "Good analysis ends with the next question: which source brings buyers, which products are viewed but not added, and was November different? For products, open the items list.",
      deep: "1) Which source brings buyers, not just viewers? Group by traffic_source.medium, or by the session field for newer data. 2) Which products are viewed a lot but rarely added? Use UNNEST(items) and compare view_item with add_to_cart per product. 3) Was November, with Black Friday, different? Change the dates and compare the two funnels. The query below shows how UNNEST(items) works after FROM: each product of a purchase becomes its own row, so you can sum quantity and revenue. Slide 37 lists a best-selling products query but the slides do not show it, so this version is FocusNest's.",
      exam: ["Buyers by source: group by traffic_source.medium.", "Products: UNNEST(items) after FROM, one row per product.", "Other month: change the _TABLE_SUFFIX dates."],
      keyFacts: ["items has item_name, quantity and item_revenue."], examples: [], misconceptions: ["COUNT(*) after UNNEST(items) counts products, not purchases."] },
    { id: "c5t8-n5", heading: "Why BigQuery and GA4 numbers differ", slides: [54],
      fromSlides: [{ text: "Rule of thumb: small differences are normal. A large gap usually means a bug in your query", slide: 54 }],
      simple: "GA4 estimates, models and sometimes hides numbers; BigQuery counts exactly what was collected. A small difference is normal. For a large one, check your dates, filters and traffic field first.",
      deep: "Six reasons. Estimation: GA4 estimates unique users and sessions with HyperLogLog++, your SQL counts exactly. Modelled data: consent-mode modelling fills gaps in reports, the export has only collected events. Thresholds: reports may hide small rows, the export never does. Time zone: event_date uses the property's time zone, event_timestamp is UTC. Late events: daily tables can still change for about 3 days. Your choices: the wrong traffic field, event exclusions, or a filter in your query.",
      exam: ["Six reasons: estimation, modelled data, thresholds, time zone, late events, your choices.", "Small gap = normal. Large gap = check dates, filters and traffic field."],
      keyFacts: ["Your SQL counts exactly; GA4 uses HyperLogLog++."], examples: [], misconceptions: ["A difference does not mean that BigQuery is wrong."] }
  ],
  steps: [
    { title: "Start with the question", what: "Where do we lose customers between viewing and buying?", why: "The question decides what you count: people, not events." },
    { title: "Run the funnel", what: "Three COUNT(DISTINCT IF(…)) columns for December 2020.", why: "One query, one row, three steps.", visual: "viewed_product  added_to_cart  purchased\n22,906          7,113          1,975" },
    { title: "Work out the losses", what: "22,906 − 7,113 = 15,793 (69%). 7,113 − 1,975 = 5,138 (72%).", why: "You need both the number and the share.", check: { q: "Which step loses the largest share?", options: ["View → cart", "Cart → purchase"], answer: 1, explain: "72% of carts are not bought, against 69% lost at the first step." } },
    { title: "Decide", what: "Cart reminders first, then a better product page.", why: "People with a full cart are one step from buying.", check: { q: "Why start with the cart?", options: ["It loses the most people", "Those people are closest to buying", "It is the first step"], answer: 1, explain: "It is the quickest win; the product page is the long-term one." } },
    { title: "Ask the next question", what: "Is it worse on mobile? Add device.category and GROUP BY device.", why: "It tells you whether the problem belongs to one device or to all.", practical: "Run it in the SQL Lab and compare the percentages." }
  ],
  visual: { type: "bars", title: "One funnel per device", caption: "December 2020, real sample (slide 51). Switch between counts and percentages.", slides: [51, 52], data: { groups: ["% of viewers who bought", "% of all viewers"], series: [{ label: "Desktop", values: [8.5, 58], detail: "13,540 viewers, 1,150 buyers." }, { label: "Mobile", values: [8.7, 40], detail: "9,161 viewers, 799 buyers. Not worse than desktop." }, { label: "Tablet", values: [8.4, 2], detail: "490 viewers, 41 buyers: too few for firm conclusions." }], unit: "%" } },
  examples: [
    { concept: "Number lost and share lost", example: "A funnel shows 1,000 viewers, 400 carts and 100 buyers.", walkthrough: ["View → cart: 1,000 − 400 = 600 lost = 60%.", "Cart → purchase: 400 − 100 = 300 lost = 75%.", "Largest number: the first step. Largest share: the second.", "Quick win: cart reminders. Long term: the product page."], application: "Always report both. They can point at different steps. (These numbers are made up for practice.)",
      check: { q: "What percentage of viewers bought?", options: ["10%", "25%", "40%"], answer: 0, explain: "100 of 1,000." } },
    { concept: "A gap between GA4 and BigQuery", example: "GA4 shows 10,000 users for a week, your query shows 19,500.", walkthrough: ["Estimation or late events explain only a small gap.", "Almost double is a large gap, so suspect the query.", "Check the dates: does _TABLE_SUFFIX cover one week or two?", "Then check the filters and what you count: user_pseudo_id, not events."], application: "Small gap: accept it. Large gap: debug dates, filters and traffic field.",
      check: { q: "What do you check first with a large gap?", options: ["GA4's algorithm", "Your dates and filters", "The BigQuery price"], answer: 1, explain: "Slide 54: a large gap usually means a bug in your query." } }
  ],
  flashcards: [
    { id: "c5t8-f1", front: "COUNTIF vs COUNT(DISTINCT IF(…))", back: "Actions vs people.", slide: 47 },
    { id: "c5t8-f2", front: "December funnel of the real sample", back: "22,906 viewed → 7,113 added to cart → 1,975 bought (8.6%).", slide: 48 },
    { id: "c5t8-f3", front: "Largest number lost vs largest share lost", back: "View → cart: 15,793 people. Cart → purchase: 72%.", slide: 49 },
    { id: "c5t8-f4", front: "What does SAFE_DIVIDE(a, b) do when b is 0?", back: "It returns NULL instead of stopping the query.", slide: 50 },
    { id: "c5t8-f5", front: "Is the funnel worse on mobile?", back: "No: about 8.5% on every device.", slide: 52 },
    { id: "c5t8-f6", front: "What happened on 8 December 2020?", back: "A spike: 6,689 users, about 42% more than the day before, but fewer pages per user.", slide: 46 },
    { id: "c5t8-f7", front: "Six reasons why BigQuery ≠ GA4", back: "Estimation, modelled data, thresholds, time zone, late events, your choices.", slide: 54 }
  ],
  quiz: [
    { id: "c5t8-q1", type: "mcq", difficulty: "easy", prompt: "Which function counts only page views in the daily query?", options: ["COUNT(*)", "COUNTIF(event_name = 'page_view')", "SUM(page_view)", "LIMIT 1"], answer: 1, explain: "COUNTIF counts the rows that pass the test.", slide: 44, section: "c5t8-n1" },
    { id: "c5t8-q2", type: "tf", difficulty: "easy", prompt: "The slides conclude that the mobile checkout must be fixed first.", answer: false, explain: "Mobile converts as well as desktop, so there is no mobile-specific problem.", slide: 52, section: "c5t8-n3" },
    { id: "c5t8-q3", type: "mcq", difficulty: "easy", prompt: "What does SAFE_DIVIDE(5, 0) return?", options: ["0", "An error", "NULL", "5"], answer: 2, explain: "A normal 5 / 0 would stop the query.", slide: 50, section: "c5t8-n3" },
    { id: "c5t8-q4", type: "mcq", difficulty: "medium", prompt: "Which funnel step loses the largest NUMBER of people?", options: ["View → cart", "Cart → purchase", "Both the same"], answer: 0, explain: "15,793 against 5,138.", slide: 49, section: "c5t8-n2" },
    { id: "c5t8-q5", type: "multi", difficulty: "medium", prompt: "Which are reasons why GA4 and BigQuery numbers differ? Select all.", options: ["GA4 estimates unique users", "Consent-mode modelling", "BigQuery hides small rows", "Late events"], answer: [0, 1, 3], explain: "GA4 reports may hide small rows; the export never does.", slide: 54, section: "c5t8-n5" },
    { id: "c5t8-q6", type: "fill", difficulty: "medium", prompt: "To get one funnel per device, add device.category to SELECT and write ___ BY device.", answer: ["GROUP"], explain: "GROUP BY makes one result row per device.", slide: 50, section: "c5t8-n3" },
    { id: "c5t8-q7", type: "mcq", difficulty: "hard", scenario: "A shop has 2,000 viewers, 500 carts and 200 buyers.", prompt: "Which statement is right?", options: ["Cart → purchase loses the largest number", "View → cart loses the largest number and the largest share", "Both steps lose 75%", "Cart → purchase loses 40%"], answer: 1, explain: "View → cart loses 1,500 (75%). Cart → purchase loses 300 (60%).", slide: 49, section: "c5t8-n2" },
    { id: "c5t8-q8", type: "mcq", difficulty: "hard", scenario: "On the spike day users rise 42% but pages per user fall from about 5 to 4.1.", prompt: "What is the best next step?", options: ["Stop the campaign", "Find the cause, repeat it and check its landing page", "Move the budget to weekends", "Ignore it"], answer: 1, explain: "The visitors came but looked at fewer pages, so check that the landing page leads them further.", slide: 46, section: "c5t8-n1" }
  ]
}
] });
