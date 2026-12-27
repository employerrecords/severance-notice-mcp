# Severance and Notice MCP Server

Lets an AI assistant look up statutory notice periods and severance pay in 100 countries. Every answer names the law and links to the source. It runs on your computer, with no API key, no dependencies and no network calls.

## Setup

You need [Node.js](https://nodejs.org) 18 or later and Git. Add this to your MCP client's configuration:

```json
{
  "mcpServers": {
    "severance-notice": {
      "command": "npx",
      "args": ["-y", "github:employerrecords/severance-notice-mcp"]
    }
  }
}
```

## Tools

| Tool | What It Does |
|---|---|
| `get_exit_rules` | Notice, severance, caps, probation limit and legal basis for one country |
| `compare_countries` | Compares 2 to 20 countries at one length of service |
| `rank_countries` | Lists the highest or lowest exit costs, worldwide or by region |

## Questions You Can Ask

- How much notice and severance does Spain require after six years?
- Compare the cost of ending a five-year contract in Germany, Mexico and the UK.
- Which European countries have the lowest statutory exit cost?

## About the Data

The weeks are the legal minimum for a permanent white-collar employee on a $60,000 salary, dismissed for an economic reason. A different salary, a collective agreement or the contract can change them.

Answers use the nearest benchmark: 1 year for under 3 years of service, 5 years for 3 to 7.5, and 10 years above that.

Ethiopia, Lebanon and Pakistan are returned with `verified: false` because the figures were not confirmed against the official text. Canada uses Ontario law and Pakistan uses Punjab law.

The data was reviewed on 26 October 2026. It is reference data, not legal advice.

The figures come from [Severance Pay and Notice Periods by Country](https://employerrecords.com/research/severance-pay-by-country/) by [EmployerRecords](https://employerrecords.com/). You can also get them as a [CSV file](https://github.com/employerrecords/severance-notice-by-country) or a [Go package](https://github.com/employerrecords/go-severance).

## License

The code is under the MIT License. The data in `data.json` is under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): credit EmployerRecords and link to the report.
