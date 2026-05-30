from pathlib import Path
from sys import path

# The project owns the `mcp` package namespace for Cortex-specific modules, but
# the official MCP SDK also exposes `mcp.server.*`. Extend this package search
# path so `from mcp.server.fastmcp import FastMCP` still resolves to the SDK.
for entry in list(path):
    candidate = Path(entry) / "mcp"
    if candidate.exists() and candidate != Path(__file__).parent:
        globals()["__path__"].append(str(candidate))
