const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]);
const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
assert.deepEqual(duplicates, [], "HTML IDs must be unique");

const pages = [...html.matchAll(/id="page-([^"]+)"/g)].map((match) => match[1]);
const navStart = html.indexOf('<nav class="nav"');
const navEnd = html.indexOf("</nav>", navStart) + 6;
assert.ok(navStart >= 0 && navEnd > navStart, "Navigation element must exist");
const nav = html.slice(navStart, navEnd);
const targets = [...nav.matchAll(/<button\b[^>]*data-page="([^"]+)"/g)].map((match) => match[1]);
assert.ok(pages.includes("home"), "Learning dashboard page must exist");
assert.ok(targets.includes("home"), "Learning dashboard navigation item must exist");
assert.deepEqual(pages.filter((page) => !targets.includes(page)), [], "Every page must have a navigation entry");
assert.deepEqual(targets.filter((target) => !pages.includes(target)), [], "Every navigation entry must target an existing page");
assert.equal(new Set(targets).size, targets.length, "Navigation targets must be unique");
assert.equal((nav.match(/<details class="nav-group">/g) || []).length, 6, "Navigation must contain six learning groups");
assert.match(html, /<button class="nav-home active" data-page="home">/, "Dashboard must be the initial navigation selection");
assert.match(html, /<section class="panel dashboard-panel" id="page-home">/, "Dashboard must be visible in the initial document");
assert.match(html, /<section class="panel hidden" id="page-chart">/, "The kana chart must not be the initial page");
assert.match(html, /function renderDashboard\(\)/, "Dashboard renderer must be present");

const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
  .map((match) => match[1])
  .filter((script) => script.trim());
assert.ok(scripts.length > 0, "At least one inline application script must exist");
for (const script of scripts) new Function(script);
const literalLookups = [...new Set(scripts.flatMap(script => [...script.matchAll(/\$\("([^"]+)"\)/g)].map(m => m[1])))];
assert.deepEqual(literalLookups.filter(id => !ids.includes(id)), [], "All literal DOM lookups must reference an existing HTML ID");

console.log("Smoke checks passed: " + pages.length + " pages, " + targets.length + " navigation entries, " + ids.length + " unique IDs, JavaScript syntax valid.");
