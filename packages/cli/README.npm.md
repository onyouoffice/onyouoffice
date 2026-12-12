# Onyou Office CLI and MCP server

Create, read, edit, and convert Office documents from the command line or through a local Model Context Protocol (MCP) server. Requires Node.js 22.12+ in the 22.x series or Node.js 24+.

```sh
npx onyouoffice --help
npx onyouoffice mcp --help
```

To add the `onyouoffice` command to your PATH, run `npm install -g onyouoffice`.

## Connect an MCP client

Use `npx -y onyouoffice mcp` as the client's stdio command. For clients that accept an `mcpServers` object, use this configuration.

```json
{
  "mcpServers": {
    "onyouoffice": {
      "command": "npx",
      "args": ["-y", "onyouoffice", "mcp"]
    }
  }
}
```

The server reads and writes local files. Use absolute paths or paths relative to the working directory your MCP client supplies.

Core document operations run without the desktop app. GUI commands and app-backed rendering require the [Onyou Office desktop app](https://onyouoffice.com). Desktop helpers provide native sheet operations and OCR where available. Search, image generation, and media commands use providers configured in the app.

## Source and license

The CLI is distributed under AGPL-3.0-only. Upstream and third-party notices are included in the package. See the [source repository](https://github.com/onyouoffice/onyouoffice) for source code, documentation, and issues.
