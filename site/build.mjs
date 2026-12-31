// Builds the website into site/_site with nothing but Node.
//
//   node site/build.mjs
//
// It fails when a code sample, here or in README.md, is not word for word in the
// file it names, when a local link or anchor goes nowhere, or when prose holds a
// dash or an emoji the house style does not use.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const site = dirname(fileURLToPath(import.meta.url));
const repo = resolve(site, "..");
const out = join(site, "_site");
const GITHUB = "https://github.com/jwaldrip/graphql-cql-iyi";
const BASE = "https://jwaldrip.github.io/graphql-cql-iyi/";

const problems = [];
const read = (path) => readFileSync(join(repo, path), "utf8");
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const slug = (text) => text.toLowerCase().replace(/`/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---- samples ---------------------------------------------------------------

// Where *lines* begin in *file* from *start* on, whatever their common indent; -1 when nowhere.
function find(file, lines, start) {
  for (let at = start; at + lines.length <= file.length; at++) {
    const first = lines.findIndex((line) => line.trim() !== "");
    const indent = file[at + first].slice(0, file[at + first].length - lines[first].length);
    if (indent.trim() !== "") continue;
    if (lines.every((line, i) => (line.trim() === "" ? file[at + i].trim() === "" : file[at + i] === indent + line))) return at;
  }
  return -1;
}

// Checks *code* against *source*. A line that is only `# ...` stands for lines left out.
function check(code, source, where) {
  if (!existsSync(join(repo, source))) return problems.push(`${where}: no file ${source}`);
  const file = read(source).split("\n");
  let from = 0;
  for (const part of code.split(/^\s*(?:# )?\.\.\.$/m)) {
    const lines = part.replace(/^\n+|\s+$/g, "").split("\n");
    if (lines.join("").trim() === "") continue;
    const at = find(file, lines, from);
    if (at < 0) return problems.push(`${where}: not in ${source}:\n    ${lines.slice(0, 4).join("\n    ")}`);
    from = at + lines.length;
  }
}

const WORDS = {
  iyi: /^(module|import|pub|class|struct|trait|impl|for|enum|def|abstract|private|end|do|if|unless|else|elsif|case|when|then|while|return|nil|true|false|self|getter|property|on|as|forall|graphql_\w+|field|authorize|has_\w+|belongs_to|test|puts)$/,
  graphql: /^(query|mutation|subscription|fragment|on|type|interface|union|enum|input|scalar|implements|directive|extend|schema|true|false|null)$/,
  sql: /^(select|from|where|in|as|order|group|by|asc|desc|over|partition|and|or|not|row_number|count)$/,
  ts: /^(import|export|from|const|let|new|return|async|await|function|for|of|if|else|continue|yield|type|throw|true|false|null|undefined)$/,
};
const TOKENS = {
  iyi: /(?<note>#(?!\{).*)|(?<text>%?"(?:\\.|[^"\\])*")|(?<mark>@\[)|(?<name>[A-Za-z_]\w*[?!]?)|(?<rest>[^A-Za-z_"#@%]+|.)/g,
  graphql: /(?<note>#.*)|(?<text>"""[^]*?"""|"(?:\\.|[^"\\])*")|(?<mark>@\w+)|(?<name>[$]?[A-Za-z_]\w*)|(?<rest>[^A-Za-z_"#@$]+|.)/g,
  ts: /(?<note>\/\/.*)|(?<text>"(?:\\.|[^"\\])*"|`[^`]*`)|(?<name>[A-Za-z_$][\w$]*)|(?<rest>[^A-Za-z_$"`/]+|.)/g,
  // The driver logs a statement, then the values it bound.
  sql: /(?<bound>\[.*\]$)|(?<mark>\$\d+)|(?<name>[A-Za-z_]\w*)|(?<rest>"[^"]*"|[^A-Za-z_"$[]+|.)/gm,
  json: /(?<key>"(?:\\.|[^"\\])*"(?=:))|(?<text>"(?:\\.|[^"\\])*")|(?<rest>[^"]+)/g,
};

function paint(code, lang) {
  const tokens = TOKENS[lang];
  if (!tokens) return escape(code);
  let html = "";
  for (const { groups } of code.matchAll(tokens)) {
    const [kind, text] = Object.entries(groups).find(([, value]) => value !== undefined);
    let style = kind;
    if (kind === "name") style = WORDS[lang]?.test(text) ? "word" : /^[A-Z]/.test(text) ? "type" : "rest";
    html += style === "rest" ? escape(text) : `<i class="${style}">${escape(text)}</i>`;
  }
  return html;
}

const isLang = (word) => ({ crystal: "iyi" })[word] ?? word;

function dedent(code) {
  const lines = code.replace(/\n$/, "").split("\n");
  const indent = Math.min(...lines.filter((line) => line.trim() !== "").map((line) => line.search(/\S/)));
  return lines.map((line) => line.slice(indent)).join("\n");
}

function sample(code, info, where) {
  const [word, source] = info.trim().split(/\s+/);
  const lang = isLang(word ?? "");
  if (source) check(code, source, where);
  else if (!where.startsWith("README.md")) problems.push(`${where}: a \`${word}\` sample names no source file`);
  const from = source ? `<figcaption><a href="${GITHUB}/blob/main/${source}">${source}</a></figcaption>` : "";
  return `<figure class="code"><pre tabindex="0"><code>${paint(dedent(code), lang)}</code></pre>${from}</figure>`;
}

// ---- Markdown, the part of it these pages use --------------------------------

function inline(text) {
  const held = [];
  const hold = (html) => `\u0001${held.push(html) - 1}\u0001`;
  return escape(text.replace(/`([^`]+)`/g, (_, code) => hold(`<code${code.length < 24 ? ' class="short"' : ""}>${escape(code.replace(/\\\|/g, "|"))}</code>`)))
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => `<a href="${href.replace(/^(?!https?:|#)([^#]+)\.md/, "$1.html")}">${label}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\u0001(\d+)\u0001/g, (_, i) => held[i]);
}

function markdown(text, where) {
  const lines = text.split("\n");
  const headings = [];
  let html = "";
  let title = "";
  let i = 0;
  const cells = (line) => line.replace(/^\||\|\s*$/g, "").split(/(?<!\\)\|/).map((cell) => inline(cell.trim()));
  while (i < lines.length) {
    const line = lines[i];
    let match;
    if (line.trim() === "") i++;
    else if ((match = line.match(/^```(.*)$/))) {
      const end = lines.indexOf("```", i + 1);
      html += sample(lines.slice(i + 1, end).join("\n") + "\n", match[1], `${where}:${i + 1}`);
      i = end + 1;
    } else if ((match = line.match(/^(#+) (.*)$/))) {
      if (match[1].length === 1) title = match[2];
      else {
        const id = slug(match[2]);
        if (match[1].length === 2) headings.push({ id, text: inline(match[2]) });
        html += `<h${match[1].length} id="${id}"><a href="#${id}">${inline(match[2])}</a></h${match[1].length}>`;
      }
      i++;
    } else if (line.startsWith("|")) {
      const rows = [];
      while (lines[i]?.startsWith("|")) rows.push(cells(lines[i++]));
      const [head, , ...body] = rows;
      const labels = head.map((cell) => cell.replace(/<[^>]+>/g, ""));
      html += `<div class="table"><table><thead><tr>${head.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${body
        .map((row) => `<tr>${row.map((c, n) => `<td data-label="${escape(labels[n])}">${c}</td>`).join("")}</tr>`)
        .join("")}</tbody></table></div>`;
    } else if (/^(-|\d+\.) /.test(line)) {
      const tag = line.startsWith("-") ? "ul" : "ol";
      const items = [];
      while (i < lines.length && /^(-|\d+\.) |^ {2,}\S/.test(lines[i])) {
        if (/^(-|\d+\.) /.test(lines[i])) items.push(lines[i].replace(/^(-|\d+\.) /, ""));
        else items[items.length - 1] += " " + lines[i].trim();
        i++;
      }
      html += `<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join("")}</${tag}>`;
    } else {
      const start = i;
      while (i < lines.length && lines[i].trim() !== "" && !/^(#+ |```|\||- )/.test(lines[i])) i++;
      if (i === start) throw new Error(`${where}:${i + 1}: cannot read this line`);
      html += `<p>${inline(lines.slice(start, i).join(" "))}</p>`;
    }
  }
  return { title, headings, html };
}

// ---- pages -------------------------------------------------------------------

const DOCS = [
  ["getting-started", "Getting started", "Two tables, three classes, and the SQL they turn into."],
  ["relationships", "Relationships", "belongs_to, has_one and has_many, loaded in batches."],
  ["aggregates", "Aggregates", "Counts, sums, averages, least and most, for every parent at once."],
  ["queries", "Queries", "Lists, pages, lookups by key, and conditions of your own."],
  ["databases", "Databases", "Postgres, MySQL and SQLite, and where they differ."],
  ["limits", "Limits", "What it does not do."],
];

const ci = Object.fromEntries([...read(".github/workflows/ci.yml").matchAll(/^  (\w+): (\S+)$/gm)].map(([, name, value]) => [name, value]));
const mark = readFileSync(join(site, "assets/mark.svg"), "utf8").replace(/\s*\n\s*/g, "");

function fill(template, values) {
  return template.replace(/\{\{([\w:@/.-]+)\}\}/g, (whole, name) => {
    if (name.startsWith("ci:")) return ci[name.slice(3)] ?? (problems.push(`nothing in ci.yml is ${name}`), whole);
    return values[name] ?? (problems.push(`no value for ${whole}`), whole);
  });
}

function samplesIn(html, where) {
  return html
    .replace(/<sample lang="(\w+)"(?: src="([^"]+)")?>\n?([^]*?)<\/sample>/g, (_, lang, source, code) => sample(code, `${lang} ${source ?? ""}`, where))
    .replace(/<line lang="(\w+)" src="([^"]+)"(?: part="([^"]+)")?>([^]*?)<\/line>/g, (_, lang, source, part = "", code) => {
      check(code, source, where);
      const attributes = (part.startsWith("in") ? ' class="in"' : "") + (/\d/.test(part) ? ` data-part="${part.replace(/^in /, "")}"` : "");
      return `<code${attributes}>${paint(code, lang)}</code>`;
    })
    .replace(/<rows statement="(\d)"><\/rows>/g, (_, n) => table(answered[n - 1]))
    .replace(/<part lang="(\w+)" src="([^"]+)">([^]*?)<\/part>/g, (_, lang, source, code) => {
      // Text from the middle of a line.
      if (!read(source).includes(code)) problems.push(`${where}: not in ${source}: ${code}`);
      return `<code>${paint(code, lang)}</code>`;
    })
    .replace(/<answer to="([^"]+)"><\/answer>/g, (_, asked) => answer(asked, where))
    .replace(/<ids of="(\w+)"><\/ids>/g, (_, level) => hundred[level].join(" "));
}

// Rows as the table they are.
function table(rows) {
  const cells = (tag, values) => `<tr>${values.map((value) => `<${tag}>${escape(String(value))}</${tag}>`).join("")}</tr>`;
  return `<div class="rows" tabindex="0"><table><thead>${cells("th", Object.keys(rows[0]))}</thead><tbody>${rows.map((row) => cells("td", Object.values(row))).join("")}</tbody></table></div>`;
}

// The rows each statement in quickstart.out answers. The program prints the
// statements but not their rows, so each one is run here, with the values it
// bound, over the tables quickstart.iyi makes. SQLite calls a count `count(*)`
// where Postgres, which the log is from, calls it `count`.
const answered = (() => {
  const db = new DatabaseSync(":memory:");
  for (const [, sql] of read("examples/quickstart.iyi").matchAll(/^    "((?:drop|create|insert) .*)",$/gm)) db.exec(sql);
  const [printed, ...log] = read("examples/quickstart.out").trim().split("\n");
  return log.map((line, n) => {
    const [, sql, bound] = line.match(/^(.*)  (\[.*\])$/);
    const rows = db.prepare(sql).all(Object.fromEntries(JSON.parse(bound).map((value, i) => [`$${i + 1}`, value])));
    if (rows.length === 0) problems.push(`examples/quickstart.out: statement ${n + 1} answers no rows`);
    for (const { name, title } of rows) {
      if (!printed.includes(`"${name ?? title}"`) && (name ?? title)) problems.push(`examples/quickstart.out: ${name ?? title} is not in the answer`);
    }
    return rows.map((row) => Object.fromEntries(Object.entries(row).map(([column, value]) => [column === "count(*)" ? "count" : column, value])));
  });
})();

// The answer the tests on every database expect of a query in fixtures/blog.iyi.
function answer(asked, where) {
  const cases = [...read("fixtures/blog.iyi").matchAll(/^ +\{"((?:\\.|[^"\\])*)", %\((.*)\), (\d+)\},$/gm)];
  const found = cases.find(([, query]) => query.includes(asked));
  if (!found) return problems.push(`${where}: no query in fixtures/blog.iyi has ${asked}`), "";
  const [, query, json, statements] = found;
  // The number as it was written: 5.0, not 5.
  const [rows] = Object.values(JSON.parse(json, (_, value, { source }) => (typeof value === "number" ? source : value)).data);
  return `<code>${paint(query.replaceAll('\\"', '"'), "graphql")}</code>${table(rows)}<p>${statements} statements on each.</p>`;
}

// The ids behind "100 users with their posts and authors are exactly 3
// statements" in postgres_test.iyi, by the rule fixtures/blog.iyi seeds with:
// user n wrote n % 4 posts, numbered as they come.
check("  while n <= 100", "fixtures/blog.iyi", "site/build.mjs");
check("    while i < n % 4\n      post += 1", "fixtures/blog.iyi", "site/build.mjs");
check('test "100 users with their posts and authors are exactly 3 statements" do', "postgres_test.iyi", "site/build.mjs");
const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1);
const hundred = {
  users: upTo(100),
  posts: upTo(upTo(100).reduce((sum, n) => sum + (n % 4), 0)),
  authors: upTo(100).filter((n) => n % 4 > 0),
};

rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, "docs"), { recursive: true });
cpSync(join(site, "assets"), join(out, "assets"), { recursive: true });
writeFileSync(join(out, ".nojekyll"), "");

const page = (path) => readFileSync(join(site, "pages", path), "utf8");
const index = `<ol>${DOCS.map(([name, title, about]) => `<li><a href="docs/${name}.html">${title}</a><span>${about}</span></li>`).join("")}</ol>`;

writeFileSync(join(out, "index.html"), fill(samplesIn(page("index.html"), "pages/index.html"), { mark, index, base: BASE, github: GITHUB }));
writeFileSync(join(out, "404.html"), fill(page("404.html"), { mark, index, base: BASE, github: GITHUB }));

DOCS.forEach(([name, label, about], n) => {
  const source = `site/docs/${name}.md`;
  const { title, headings, html } = markdown(fill(read(source), {}), source);
  const nav = DOCS.map(([other, text]) => `<li><a href="${other}.html"${other === name ? ' aria-current="page"' : ""}>${text}</a></li>`).join("");
  const toc = headings.map((h) => `<li><a href="#${h.id}">${h.text}</a></li>`).join("");
  const next = DOCS[n + 1];
  const values = {
    mark, nav, toc, title: inline(title), plain: title.replace(/`/g, ""), about, body: html, source, base: BASE, github: GITHUB, name,
    next: next ? `<a class="next" href="${next[0]}.html">Next: ${next[1]}</a>` : "",
  };
  writeFileSync(join(out, "docs", `${name}.html`), fill(page("doc.html"), values));
});

writeFileSync(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${["", ...DOCS.map(([name]) => `docs/${name}.html`)].map((path) => `<url><loc>${BASE}${path}</loc></url>`).join("")}</urlset>\n`);

// ---- README.md, links and house style ------------------------------------------

markdownFences("README.md");
function markdownFences(path) {
  const text = read(path);
  for (const match of text.matchAll(/^```(.*)\n([^]*?)^```$/gm)) sample(match[2], match[1], `${path}:${text.slice(0, match.index).split("\n").length}`);
  for (const [, target] of text.matchAll(/(?:\]\(|(?:src|srcset|href)=")([^)"\s]+)/g)) {
    if (/^https?:|^#/.test(target)) {
      if (target.startsWith(BASE)) {
        const local = target.slice(BASE.length).replace(/#.*/, "");
        if (!existsSync(join(out, local || "index.html"))) problems.push(`${path}: no page ${target}`);
      }
    } else if (!existsSync(join(repo, target.replace(/#.*/, "")))) problems.push(`${path}: no file ${target}`);
  }
}

const pages = readdirSync(out, { recursive: true }).filter((path) => path.endsWith(".html"));
const built = new Map(pages.map((path) => [resolve(out, path), readFileSync(join(out, path), "utf8")]));
for (const [path, html] of built) {
  const name = relative(out, path);
  if (name === "404.html") continue;
  for (const [, target] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|data:|mailto:)/.test(target)) continue;
    const [file, anchor] = target.split("#");
    const to = file ? resolve(dirname(path), file.endsWith("/") ? file + "index.html" : file) : path;
    if (!existsSync(to)) problems.push(`${name}: no file ${target}`);
    else if (anchor && !built.get(to)?.includes(`id="${anchor}"`)) problems.push(`${name}: no anchor ${target}`);
  }
}
const styled = [...pages.map((path) => [path, built.get(resolve(out, path))]), ["README.md", read("README.md")]];
for (const [path, text] of styled) {
  const found = text.match(/.{0,30}[\u2013\u2014\p{Extended_Pictographic}].{0,10}/u);
  if (found) problems.push(`${path}: a dash or an emoji: ${found[0]}`);
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`${pages.length} pages in ${relative(process.cwd(), out) || "."}`);
