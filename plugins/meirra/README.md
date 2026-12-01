# Meirra plugin

SEO reports, site audits, search ranking checks and email verification in Claude, through the Meirra connector. The plugin bundles the Meirra connector with skills that tell Claude when to use each tool, in what order, and how to report the result.

## What it contains

- A connector reference in [.mcp.json](.mcp.json): the remote MCP server at `https://api.meirra.com/mcp`. The plugin runs no code on your computer.
- Skill `seo-report`: Run an SEO report on one web page or a technical SEO audit of a whole site with the Meirra connector, then explain what to fix first.
- Skill `check-ranking`: Find where a website ranks in search results for one or more keywords with the Meirra connector, in a chosen country and language.
- Skill `verify-email`: Check whether email addresses can receive mail before sending to them, with the Meirra connector.

## Connect

In Claude Code, install it with `/plugin install meirra --marketplace MeirraTeam/meirra-mcp`. In Claude on the web and in the desktop app, add it from the plugin directory.

After installing, connect the Meirra connector from the plugin page and sign in with your Meirra account. Searching the documentation works before sign-in; reports, audits, ranking checks and email checks need an account with a prepaid API wallet, and each states its cost in its result.

## Data

The connector sends only what a tool needs to Meirra at `https://api.meirra.com/mcp`: the URL, keyword, domain or email address you ask about. The plugin sends nothing anywhere else and reads nothing from your computer.

Documentation: https://www.meirra.com/help/api/mcp. Privacy policy: https://www.meirra.com/legal/privacy-policy. Support: hello@meirra.com.
