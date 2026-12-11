---
name: sorgera-cli
description: Agent-native CLI (@sorgera/cli v1.1.0) for Peppol BIS 3.0/3.1, 7 PINT rule-packs, ZUGFeRD 2.5, Factur-X 1.09.2, KSeF FA(3) validation, Sorgera Studio Universal XML-to-PDF & .sgtpl template portability, real-time Peppol SML/SMP lookup, Unified Credit checks, and Sorgera On-Premise Enterprise Engine automation.
---

# Sorgera Agent-Native CLI (`@sorgera/cli` v1.1.0)

Following `HKUDS/CLI-Anything` standards, `@sorgera/cli` exposes every Sorgera Cloud, Sorgera Studio, and On-Premise Enterprise e-invoicing workflow over deterministic `--json` output and predictable exit codes so coding agents (Claude Code, Codex, Antigravity, OpenCode) never need browser automation.

## Authentication & Credit Model
- Set `SORGERA_API_KEY="<your-bearer-token>"` (from `https://services.sorgera.com/dashboard` or `sorgera auth token`) or pass `--api-key <token>`.
- **Unified Credit Costs:**
  - Cloud validators and PDF converters use the live per-product rate from `sorgera rates` (`GET /api/credit-rates`).
  - `convert cii-to-ubl` uses the free, rate-limited multipart endpoint.
  - `check-participant`, `explorer`, `rates`, `credits`, `changelog`, `studio templates`, `studio parse`, `studio export`, `studio import`: **0 credits**.
  - `onprem ...` commands run against your local Sorgera On-Premise Desktop/Docker engine (`SORGERA_ONPREM_URL`, default `http://127.0.0.1:8080`) with zero cloud invoice calls.
- If a command returns HTTP `403` (`"topUpUrl": "/pricing"`), direct the user to top up or subscribe at `https://services.sorgera.com/pricing`.

## Commands
```bash
# Validate Peppol BIS 3.0 / 3.1
sorgera validate peppol --file ./invoice.xml --version 2026-11 --json

# Validate 7 PINT jurisdictions (ae | aunz | sg | jp | my | om | eu)
sorgera validate pint --profile ae --file ./uae-invoice.xml --json

# Validate Germany (ZUGFeRD 2.5 / XRechnung 3.0), France (Factur-X 1.09.2 / CTC / CDAR), Poland (KSeF FA(3))
sorgera validate germany --file ./zugferd.pdf --json
sorgera validate france --file ./facturx.xml --json
sorgera validate e-reporting --file ./flux10.xml --json
sorgera validate ksef --file ./fa3.xml --json

# Sorgera Studio Universal XML-to-PDF & .sgtpl Template Workflows
sorgera convert universal --file ./invoice.xml --template-id tpl_123 --lang en --out ./invoice.pdf --json
sorgera studio render --file ./invoice.xml --preview --out ./preview.pdf --json
sorgera studio parse --file ./invoice.xml --lang ar-en --json
sorgera studio templates --json
sorgera studio discover --json
sorgera studio export tpl_123 --out ./brand.sgtpl --json
sorgera studio import --file ./brand.sgtpl --json

# Convert XML to white-label PDF / Hybrid PDF/A-3B / UBL (13 languages incl. ar / ar-en RTL)
sorgera convert peppol --file ./invoice.xml --lang ar-en --out ./invoice.pdf --json
sorgera convert zugferd --file ./ubl.xml --lang de --output-mode hybrid_pdf --layout din5008 --out ./zugferd.pdf --json
sorgera convert france --file ./facturx.xml --lang fr --output-mode facturx_pdf --out ./facturx.pdf --json
sorgera convert ksef --file ./fa3.xml --lang pl --ksef-uuid "123-20261211-ABC-01" --out ./ksef.pdf --json
sorgera convert cii-to-ubl --file ./facturx.pdf --profile peppol --out ./ubl.xml --json

# Peppol SML/SMP Lookup & Read-only utilities (0 credits)
sorgera check-participant 0208:0123456789 --env prod --document-type Invoice --json
sorgera explorer "Siemens" --country DE --json
sorgera rates --json
sorgera credits --json
sorgera changelog --json
sorgera auth token --client-id "$SORGERA_CLIENT_ID" --client-secret "$SORGERA_CLIENT_SECRET" --json

# Sorgera On-Premise Enterprise Local Engine (100% offline)
sorgera onprem health --json
sorgera onprem templates import --file ./brand.sgtpl --set-default --json
sorgera onprem validate peppol --file ./invoice.xml --version 2026-11 --json
sorgera onprem convert universal --file ./invoice.xml --lang de --out ./local.pdf --json
sorgera onprem extract --file ./zugferd.pdf --out ./factur-x.xml --json
sorgera onprem release --json
```

## Exit Codes
- `0`: Request succeeded and (`isValid !== false`)
- `2`: Validation completed normally, but `isValid === false` (structured errors on `stdout`)
- `1`: Auth missing/invalid (`401`), insufficient credits (`403`), missing file, or server error

## Remote MCP Alternative
Connect MCP clients directly to `https://services.sorgera.com/api/mcp` using Streamable HTTP JSON-RPC 2.0 with `Authorization: Bearer <token>`.
