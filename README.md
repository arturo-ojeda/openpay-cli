# openpay-cli

Read-only CLI for the [OpenPay](https://www.openpay.mx/) payments API. Supports Mexico, Colombia, and Peru.

Only exposes `list` and `get` operations — no create, update, delete, capture, or refund.

## Installation

Download the latest binary for your platform from [Releases](https://github.com/arturo-ojeda/openpay-cli/releases):

```bash
# macOS (Apple Silicon)
curl -L -o openpay-cli https://github.com/arturo-ojeda/openpay-cli/releases/latest/download/openpay-cli-darwin-arm64

# macOS (Intel)
curl -L -o openpay-cli https://github.com/arturo-ojeda/openpay-cli/releases/latest/download/openpay-cli-darwin-x64

# Linux (x64)
curl -L -o openpay-cli https://github.com/arturo-ojeda/openpay-cli/releases/latest/download/openpay-cli-linux-x64

chmod +x openpay-cli
```

## Configuration

Set these environment variables:

| Variable | Required | Description |
|----------|----------|-------------|
| `OPENPAY_MERCHANT_ID` | Yes | Your merchant ID |
| `OPENPAY_API_KEY` | Yes | Your private API key |
| `OPENPAY_COUNTRY` | No | `mx` (default), `co`, or `pe` |
| `OPENPAY_PRODUCTION` | No | Set to `true` for production (default: sandbox) |
| `OPENPAY_BASE_URL` | No | Override the API base URL (e.g. `https://custom-api.example.com`) |

```bash
export OPENPAY_MERCHANT_ID="your_merchant_id"
export OPENPAY_API_KEY="sk_test_your_key"
```

## Usage

```
openpay-cli <resource> <action> [id] [flags]
openpay-cli <resource> <id> <sub-resource> <action> [sub-id] [flags]
```

### Merchant

```bash
openpay-cli merchant get --pretty
```

### Customers

```bash
openpay-cli customers list --limit 10
openpay-cli customers get cust_abc123
```

### Charges

```bash
openpay-cli charges list --creation-gte 2024-01-01 --status completed
openpay-cli charges get trx_xyz789
```

### Customer sub-resources

```bash
openpay-cli customers cust_abc123 charges list --limit 5
openpay-cli customers cust_abc123 charges get trx_xyz
openpay-cli customers cust_abc123 cards list
openpay-cli customers cust_abc123 subscriptions list
openpay-cli customers cust_abc123 bankaccounts list
openpay-cli customers cust_abc123 transfers list
openpay-cli customers cust_abc123 payouts list
```

### Other resources

```bash
openpay-cli payouts list
openpay-cli fees list
openpay-cli plans list
openpay-cli plans plan_123 subscriptions list
openpay-cli cards list
openpay-cli webhooks list
openpay-cli tokens list
openpay-cli checkouts list
openpay-cli stores list
```

### Flags

| Flag | Description |
|------|-------------|
| `--pretty` | Pretty-print JSON output |
| `--limit <n>` | Max results to return |
| `--offset <n>` | Offset for pagination |
| `--creation-gte <date>` | Filter: created on or after (ISO 8601) |
| `--creation-lte <date>` | Filter: created on or before (ISO 8601) |
| `--amount-gte <n>` | Filter: amount >= n |
| `--amount-lte <n>` | Filter: amount <= n |
| `--status <status>` | Filter: by status |
| `--order-id <id>` | Filter: by order ID |

> `webhooks list` and `tokens list` do not support filters.

### Exit codes

| Code | Meaning |
|------|---------|
| 0 | Success |
| 1 | Configuration or usage error |
| 2 | API error |

## Building from source

Requires [Bun](https://bun.sh/).

```bash
bun install
bun run cli.js --help          # run directly
bash build.sh                  # compile binaries to dist/
```

## License

MIT
