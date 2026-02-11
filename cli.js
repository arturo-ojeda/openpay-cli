#!/usr/bin/env node
'use strict';

// --- 1. Console suppression ---
// The SDK has console.log calls in setBaseUrl() and url-utils.js that would pollute JSON output.
// We silence them globally since this CLI uses process.stdout.write/process.stderr.write exclusively.
const _origLog = console.log;
const _origError = console.error;
console.log = function () {};
console.error = function () {};

// --- 2. SDK require ---
const Openpay = require('./openpay-node/lib/openpay');

// Restore console after SDK is loaded (setBaseUrl runs in constructor, url-utils runs at require time)
// We keep them suppressed — they could fire again on re-define. CLI never uses console.log anyway.

// --- 3. Arg parsing ---
const argv = process.argv.slice(2);

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--') {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (arg.startsWith('--')) {
      const eqIdx = arg.indexOf('=');
      if (eqIdx !== -1) {
        flags[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
      } else {
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith('--') && !next.startsWith('-')) {
          flags[arg.slice(2)] = next;
          i++;
        } else {
          flags[arg.slice(2)] = true;
        }
      }
    } else if (arg.startsWith('-') && arg.length === 2) {
      flags[arg.slice(1)] = true;
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
}

const { flags, positional } = parseArgs(argv);

// --- 4. Help system ---
const MAIN_HELP = `Usage: openpay-cli <resource> <action> [id] [flags]
       openpay-cli <resource> <id> <sub-resource> <action> [sub-id] [flags]

Environment variables (required):
  OPENPAY_MERCHANT_ID    Your merchant ID
  OPENPAY_API_KEY        Your private API key

Environment variables (optional):
  OPENPAY_COUNTRY        Country code: mx (default), co, pe
  OPENPAY_PRODUCTION     Set to "true" for production (default: sandbox)
  OPENPAY_BASE_URL       Override the API base URL (e.g. https://custom-api.example.com)

Resources:
  merchant               Merchant info
  customers              Customer management
  charges                Charge transactions
  payouts                Payout transactions
  fees                   Fee transactions
  plans                  Subscription plans
  cards                  Card tokens (merchant-level)
  webhooks               Webhook endpoints
  tokens                 Payment tokens
  checkouts              Checkout sessions
  stores                 Store locations

Flags:
  --pretty               Pretty-print JSON output
  --limit <n>            Max results to return
  --offset <n>           Offset for pagination
  --creation-gte <date>  Filter: created on or after (ISO 8601)
  --creation-lte <date>  Filter: created on or before (ISO 8601)
  --amount-gte <n>       Filter: amount >= n
  --amount-lte <n>       Filter: amount <= n
  --status <status>      Filter: by status
  --order-id <id>        Filter: by order ID
  -h, --help             Show this help

Examples:
  openpay-cli merchant get --pretty
  openpay-cli customers list --limit 10
  openpay-cli customers get cust_abc123
  openpay-cli customers cust_abc123 charges list --limit 5
  openpay-cli customers cust_abc123 cards get card_xyz
  openpay-cli charges list --creation-gte 2024-01-01 --status completed
  openpay-cli plans plan_123 subscriptions list
  openpay-cli webhooks list --pretty
  openpay-cli stores list --limit 20

Run "openpay-cli <resource> --help" for resource-specific help.`;

const RESOURCE_HELP = {
  merchant: `Usage: openpay-cli merchant get [flags]

Commands:
  merchant get           Get merchant account info`,

  customers: `Usage: openpay-cli customers <action> [id] [flags]
       openpay-cli customers <id> <sub-resource> <action> [sub-id] [flags]

Commands:
  customers list                              List customers
  customers get <id>                          Get a customer

Customer sub-resources:
  customers <id> charges list                 List customer charges
  customers <id> charges get <chargeId>       Get a customer charge
  customers <id> subscriptions list           List customer subscriptions
  customers <id> subscriptions get <subId>    Get a customer subscription
  customers <id> cards list                   List customer cards
  customers <id> cards get <cardId>           Get a customer card
  customers <id> bankaccounts list            List customer bank accounts
  customers <id> bankaccounts get <bankId>    Get a customer bank account
  customers <id> transfers list               List customer transfers
  customers <id> transfers get <transferId>   Get a customer transfer
  customers <id> payouts list                 List customer payouts
  customers <id> payouts get <payoutId>       Get a customer payout`,

  charges: `Usage: openpay-cli charges <action> [id] [flags]

Commands:
  charges list           List charges
  charges get <id>       Get a charge`,

  payouts: `Usage: openpay-cli payouts <action> [id] [flags]

Commands:
  payouts list           List payouts
  payouts get <id>       Get a payout`,

  fees: `Usage: openpay-cli fees <action> [flags]

Commands:
  fees list              List fees`,

  plans: `Usage: openpay-cli plans <action> [id] [flags]
       openpay-cli plans <id> subscriptions list [flags]

Commands:
  plans list                          List plans
  plans get <id>                      Get a plan
  plans <id> subscriptions list       List plan subscriptions`,

  cards: `Usage: openpay-cli cards <action> [id] [flags]

Commands:
  cards list             List cards (merchant-level)
  cards get <id>         Get a card`,

  webhooks: `Usage: openpay-cli webhooks <action> [id] [flags]

Commands:
  webhooks list          List webhooks (no filters supported)
  webhooks get <id>      Get a webhook`,

  tokens: `Usage: openpay-cli tokens <action> [id] [flags]

Commands:
  tokens list            List tokens (no filters supported)
  tokens get <id>        Get a token`,

  checkouts: `Usage: openpay-cli checkouts <action> [id] [flags]

Commands:
  checkouts list         List checkouts
  checkouts get <id>     Get a checkout`,

  stores: `Usage: openpay-cli stores <action> [flags]

Commands:
  stores list            List stores`,
};

function showHelp(resource) {
  if (resource && RESOURCE_HELP[resource]) {
    process.stdout.write(RESOURCE_HELP[resource] + '\n');
  } else {
    process.stdout.write(MAIN_HELP + '\n');
  }
  process.exit(0);
}

// Show help if --help, -h, or no args
if (flags.help || flags.h) {
  showHelp(positional[0]);
}
if (positional.length === 0) {
  showHelp();
}

// Per-resource help: `openpay-cli customers --help` is already handled above
// since --help flag is parsed before positional routing.

// --- 5. Config validation ---
const merchantId = process.env.OPENPAY_MERCHANT_ID;
const apiKey = process.env.OPENPAY_API_KEY;
const country = process.env.OPENPAY_COUNTRY || 'mx';
const isProduction = process.env.OPENPAY_PRODUCTION === 'true';

if (!merchantId) {
  process.stderr.write('Error: OPENPAY_MERCHANT_ID environment variable is required\n');
  process.exit(1);
}
if (!apiKey) {
  process.stderr.write('Error: OPENPAY_API_KEY environment variable is required\n');
  process.exit(1);
}

// Initialize SDK
const openpay = new Openpay(merchantId, apiKey, country, isProduction);

// Override base URL if provided
const customBaseUrl = process.env.OPENPAY_BASE_URL;
if (customBaseUrl) {
  Openpay.BASE_URL = customBaseUrl;
  Openpay.SANDBOX_URL = customBaseUrl;
}

// --- 6. Promisify helper ---
function callSdk(fn, ...args) {
  return new Promise((resolve, reject) => {
    fn(...args, (error, body, response) => {
      if (error) {
        reject(error);
      } else {
        resolve(body);
      }
    });
  });
}

// --- 7. Filter builder ---
function buildFilters() {
  const filters = {};
  if (flags.limit !== undefined) filters.limit = flags.limit;
  if (flags.offset !== undefined) filters.offset = flags.offset;
  if (flags['creation-gte'] !== undefined) filters['creation[gte]'] = flags['creation-gte'];
  if (flags['creation-lte'] !== undefined) filters['creation[lte]'] = flags['creation-lte'];
  if (flags['amount-gte'] !== undefined) filters['amount[gte]'] = flags['amount-gte'];
  if (flags['amount-lte'] !== undefined) filters['amount[lte]'] = flags['amount-lte'];
  if (flags.status !== undefined) filters.status = flags.status;
  if (flags['order-id'] !== undefined) filters.order_id = flags['order-id'];
  return Object.keys(filters).length > 0 ? filters : null;
}

// --- 8. Route function ---
function route(pos) {
  const resource = pos[0];
  const action = pos[1];

  // merchant get
  if (resource === 'merchant' && action === 'get') {
    return callSdk(openpay.merchant.get.bind(openpay.merchant));
  }

  // customers — top-level or sub-resource
  if (resource === 'customers') {
    // customers list
    if (action === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(openpay.customers.list.bind(openpay.customers), f)
        : callSdk(openpay.customers.list.bind(openpay.customers));
    }
    // customers get <id>
    if (action === 'get' && pos[2]) {
      return callSdk(openpay.customers.get.bind(openpay.customers), pos[2]);
    }
    // customers <custId> <subResource> <action> [subId]
    const custId = pos[1];
    const subResource = pos[2];
    const subAction = pos[3];
    const subId = pos[4];

    if (!custId || !subResource || !subAction) {
      return fail(`Invalid customer sub-resource command. Run "openpay-cli customers --help" for usage.`);
    }

    const subHandlers = {
      charges: openpay.customers.charges,
      subscriptions: openpay.customers.subscriptions,
      cards: openpay.customers.cards,
      bankaccounts: openpay.customers.bankaccounts,
      transfers: openpay.customers.transfers,
      payouts: openpay.customers.payouts,
    };

    const handler = subHandlers[subResource];
    if (!handler) {
      return fail(`Unknown customer sub-resource: ${subResource}`);
    }

    if (subAction === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(handler.list.bind(handler), custId, f)
        : callSdk(handler.list.bind(handler), custId);
    }
    if (subAction === 'get' && subId) {
      return callSdk(handler.get.bind(handler), custId, subId);
    }
    return fail(`Invalid action "${subAction}" for customers ${subResource}. Use "list" or "get <id>".`);
  }

  // charges
  if (resource === 'charges') {
    if (action === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(openpay.charges.list.bind(openpay.charges), f)
        : callSdk(openpay.charges.list.bind(openpay.charges));
    }
    if (action === 'get' && pos[2]) {
      return callSdk(openpay.charges.get.bind(openpay.charges), pos[2]);
    }
    return fail(`Invalid charges command. Run "openpay-cli charges --help" for usage.`);
  }

  // payouts
  if (resource === 'payouts') {
    if (action === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(openpay.payouts.list.bind(openpay.payouts), f)
        : callSdk(openpay.payouts.list.bind(openpay.payouts));
    }
    if (action === 'get' && pos[2]) {
      return callSdk(openpay.payouts.get.bind(openpay.payouts), pos[2]);
    }
    return fail(`Invalid payouts command. Run "openpay-cli payouts --help" for usage.`);
  }

  // fees
  if (resource === 'fees') {
    if (action === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(openpay.fees.list.bind(openpay.fees), f)
        : callSdk(openpay.fees.list.bind(openpay.fees));
    }
    return fail(`Invalid fees command. Run "openpay-cli fees --help" for usage.`);
  }

  // plans — top-level or plan subscriptions
  if (resource === 'plans') {
    if (action === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(openpay.plans.list.bind(openpay.plans), f)
        : callSdk(openpay.plans.list.bind(openpay.plans));
    }
    if (action === 'get' && pos[2]) {
      return callSdk(openpay.plans.get.bind(openpay.plans), pos[2]);
    }
    // plans <planId> subscriptions list
    const planId = pos[1];
    const sub = pos[2];
    const subAct = pos[3];
    if (planId && sub === 'subscriptions' && subAct === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(openpay.plans.listSubscriptions.bind(openpay.plans), planId, f)
        : callSdk(openpay.plans.listSubscriptions.bind(openpay.plans), planId);
    }
    return fail(`Invalid plans command. Run "openpay-cli plans --help" for usage.`);
  }

  // cards
  if (resource === 'cards') {
    if (action === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(openpay.cards.list.bind(openpay.cards), f)
        : callSdk(openpay.cards.list.bind(openpay.cards));
    }
    if (action === 'get' && pos[2]) {
      return callSdk(openpay.cards.get.bind(openpay.cards), pos[2]);
    }
    return fail(`Invalid cards command. Run "openpay-cli cards --help" for usage.`);
  }

  // webhooks (no filters on list)
  if (resource === 'webhooks') {
    if (action === 'list') {
      return callSdk(openpay.webhooks.list.bind(openpay.webhooks));
    }
    if (action === 'get' && pos[2]) {
      return callSdk(openpay.webhooks.get.bind(openpay.webhooks), pos[2]);
    }
    return fail(`Invalid webhooks command. Run "openpay-cli webhooks --help" for usage.`);
  }

  // tokens (no filters on list)
  if (resource === 'tokens') {
    if (action === 'list') {
      return callSdk(openpay.tokens.list.bind(openpay.tokens));
    }
    if (action === 'get' && pos[2]) {
      return callSdk(openpay.tokens.get.bind(openpay.tokens), pos[2]);
    }
    return fail(`Invalid tokens command. Run "openpay-cli tokens --help" for usage.`);
  }

  // checkouts
  if (resource === 'checkouts') {
    if (action === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(openpay.checkouts.list.bind(openpay.checkouts), f)
        : callSdk(openpay.checkouts.list.bind(openpay.checkouts));
    }
    if (action === 'get' && pos[2]) {
      return callSdk(openpay.checkouts.get.bind(openpay.checkouts), pos[2]);
    }
    return fail(`Invalid checkouts command. Run "openpay-cli checkouts --help" for usage.`);
  }

  // stores (list only)
  if (resource === 'stores') {
    if (action === 'list') {
      const f = buildFilters();
      return f
        ? callSdk(openpay.stores.list.bind(openpay.stores), f)
        : callSdk(openpay.stores.list.bind(openpay.stores));
    }
    return fail(`Invalid stores command. Run "openpay-cli stores --help" for usage.`);
  }

  return fail(`Unknown resource: ${resource}. Run "openpay-cli --help" for available commands.`);
}

function fail(message) {
  process.stderr.write('Error: ' + message + '\n');
  process.exit(1);
}

// --- 9. Main ---
async function main() {
  try {
    const result = await route(positional);
    const json = flags.pretty
      ? JSON.stringify(result, null, 2)
      : JSON.stringify(result);
    process.stdout.write(json + '\n');
    process.exit(0);
  } catch (err) {
    const output = typeof err === 'object' ? JSON.stringify(err, null, 2) : String(err);
    process.stderr.write(output + '\n');
    process.exit(2);
  }
}

main();
