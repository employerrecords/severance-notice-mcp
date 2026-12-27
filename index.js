#!/usr/bin/env node
// MCP server (stdio) for statutory notice and severance in 100 countries.
// No dependencies and no network calls: the data ships in data.json.
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";

const rows = JSON.parse(readFileSync(new URL("./data.json", import.meta.url), "utf8"));
const REPORT = "https://employerrecords.com/research/severance-pay-by-country/";
const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const BASIS =
  "Legal minimum for a permanent white-collar employee on a $60,000 salary, dismissed for an economic reason. " +
  "Reference data reviewed 2026-10-26, not legal advice.";
const ALIASES = {
  uk: "united kingdom", "great britain": "united kingdom", us: "united states", usa: "united states",
  "united states of america": "united states", uae: "united arab emirates", czechia: "czech republic",
  "türkiye": "turkey", turkiye: "turkey", "republic of korea": "south korea", korea: "south korea",
  "viet nam": "vietnam", holland: "netherlands", "the netherlands": "netherlands",
};

const find = (name) => {
  const key = String(name).trim().toLowerCase();
  return rows.find((r) => r.country.toLowerCase() === (ALIASES[key] ?? key));
};
const band = (y) => (y < 3 ? "1" : y < 7.5 ? "5" : "10");
const weeks = (r, y) => {
  const b = band(y);
  const notice = Number(r[`notice_weeks_${b}y`]);
  const severance = Number(r[`severance_weeks_${b}y`]);
  return { benchmark_years: Number(b), notice_weeks: notice, severance_weeks: severance, total_weeks: Math.round((notice + severance) * 10) / 10 };
};
const link = (r) => REPORT + "#" + r.country.toLowerCase().replaceAll(" ", "-");
const verified = (r) => r.verified === "yes";

const country = { type: "string", description: "Country name in English, for example Spain" };
const years = { type: "number", minimum: 0, description: "Completed years of service. Uses the nearest of the 1, 5 and 10 year benchmarks." };
const readOnly = { readOnlyHint: true, openWorldHint: false };

const tools = [
  {
    name: "get_exit_rules",
    title: "Get Exit Rules",
    description: "Statutory notice, severance, caps, probation limit and legal basis for ending employment in one country.",
    inputSchema: { type: "object", properties: { country, years_of_service: years }, required: ["country"] },
    annotations: readOnly,
    run: ({ country, years_of_service }) => {
      const r = need(country);
      const at = (n) => ({ year_1: Number(r[`${n}_weeks_1y`]), year_5: Number(r[`${n}_weeks_5y`]), year_10: Number(r[`${n}_weeks_10y`]) });
      return {
        country: r.country,
        region: r.region,
        ...(years_of_service === undefined ? {} : { for_years_of_service: { years_of_service, ...weeks(r, years_of_service) } }),
        notice_weeks: at("notice"),
        severance_weeks: at("severance"),
        severance_owed_on: r.severance_trigger || "Not verified",
        severance_cap: r.severance_cap,
        owed_on_resignation: r.owed_on_resignation,
        valid_reason_required: r.valid_reason_required === "Yes",
        max_probation_months: r.max_probation_months === "" ? null : Number(r.max_probation_months),
        legal_basis: r.legal_basis,
        verified: verified(r),
        basis: BASIS,
        source: link(r),
      };
    },
  },
  {
    name: "compare_countries",
    title: "Compare Countries",
    description: "Compare statutory notice and severance, in weeks of pay, across several countries at one length of service.",
    inputSchema: {
      type: "object",
      properties: { countries: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 20 }, years_of_service: years },
      required: ["countries", "years_of_service"],
    },
    annotations: readOnly,
    run: ({ countries, years_of_service }) => {
      if (!Array.isArray(countries) || countries.length < 2 || countries.length > 20) throw new Error("countries must list 2 to 20 names.");
      return {
        years_of_service,
        countries: countries
          .map(need)
          .map((r) => ({ country: r.country, ...weeks(r, years_of_service), severance_owed_on: r.severance_trigger || "Not verified", verified: verified(r), source: link(r) }))
          .sort((a, b) => b.total_weeks - a.total_weeks),
        basis: BASIS,
        source: REPORT,
      };
    },
  },
  {
    name: "rank_countries",
    title: "Rank Countries",
    description: "List verified countries from highest or lowest statutory exit cost, in weeks of pay. Can be limited to one region.",
    inputSchema: {
      type: "object",
      properties: {
        years_of_service: years,
        order: { type: "string", enum: ["highest", "lowest"], default: "highest" },
        region: { type: "string", enum: [...new Set(rows.map((r) => r.region))].sort() },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 10 },
      },
      required: ["years_of_service"],
    },
    annotations: readOnly,
    run: ({ years_of_service, order = "highest", region, limit = 10 }) => {
      const pool = rows.filter((r) => verified(r) && (!region || r.region === region));
      if (!pool.length) throw new Error(`No countries found for region "${region}".`);
      const sign = order === "lowest" ? 1 : -1;
      return {
        years_of_service,
        order,
        countries: pool
          .map((r) => ({ country: r.country, ...weeks(r, years_of_service) }))
          .sort((a, b) => sign * (a.total_weeks - b.total_weeks) || a.country.localeCompare(b.country))
          .slice(0, Math.min(Math.max(Math.trunc(limit), 1), 100)),
        basis: BASIS,
        source: REPORT,
      };
    },
  },
];

function need(name) {
  const r = find(name);
  if (!r) throw new Error(`No data for "${name}". Covered countries: ${rows.map((x) => x.country).join(", ")}.`);
  return r;
}

function call({ name, arguments: args = {} } = {}) {
  const tool = tools.find((t) => t.name === name);
  if (!tool) throw Object.assign(new Error(`Unknown tool: ${name}`), { code: -32602 });
  try {
    for (const key of tool.inputSchema.required) if (args[key] === undefined) throw new Error(`Missing argument: ${key}`);
    const y = args.years_of_service;
    if (y !== undefined && (typeof y !== "number" || !(y >= 0))) throw new Error("years_of_service must be a number of 0 or more.");
    return { content: [{ type: "text", text: JSON.stringify(tool.run(args), null, 2) }] };
  } catch (e) {
    return { content: [{ type: "text", text: e.message }], isError: true };
  }
}

function handle({ method, params }) {
  switch (method) {
    case "initialize":
      return {
        protocolVersion: VERSIONS.includes(params?.protocolVersion) ? params.protocolVersion : VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: "severance-notice-mcp", title: "Severance and Notice by Country", version: "0.1.0", websiteUrl: REPORT },
        instructions: "Figures are statutory minimums in weeks of pay. Mention the severance trigger and cap, and flag rows where verified is false.",
      };
    case "ping":
      return {};
    case "tools/list":
      return { tools: tools.map(({ run, ...t }) => t) };
    case "tools/call":
      return call(params);
    default:
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
  }
}

const send = (m) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...m }) + "\n");

createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return send({ id: null, error: { code: -32700, message: "Parse error" } });
  }
  if (msg?.id === undefined || msg.method === undefined) return;
  try {
    send({ id: msg.id, result: handle(msg) });
  } catch (e) {
    send({ id: msg.id, error: { code: e.code ?? -32603, message: e.message } });
  }
});
