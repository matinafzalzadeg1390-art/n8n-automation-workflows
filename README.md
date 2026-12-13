# n8n Automation Workflows for Small Businesses

Three ready-to-import [n8n](https://n8n.io) workflows for shops and service businesses that sell and talk to customers through Telegram. Messages are in Persian (Farsi), dates use the Jalali calendar and the Asia/Tehran timezone; change the strings in the Code nodes to localize.

| Workflow | What it does |
|---|---|
| `telegram-shop-order-bot` | A customer sends an order in a simple template → parsed, priced from a catalog, saved to Google Sheets, confirmed to the customer and pushed to the admin chat. |
| `website-lead-to-telegram` | A website contact form POSTs to a webhook → the lead is cleaned and validated (phone/e-mail normalization, honeypot spam trap), saved to Google Sheets and sent to the owner on Telegram. |
| `daily-sales-report` | Every night at 21:00 it reads today's orders from the sheet and sends totals, unique customers, average order and top products to Telegram. |

## Quick start
1. In n8n choose **Import from file** and select a JSON from `workflows/`.
2. Create credentials: *Telegram API* (token from @BotFather) and *Google Sheets OAuth2*.
3. Follow the setup note inside each workflow (sticky note): sheet ID, admin chat ID, catalog.
4. Create the sheet tabs using the header rows in `examples/` (`Orders`, `Leads`).
5. Activate the workflow.

Credential IDs in the exports are placeholders (`TELEGRAM_CREDENTIAL_ID`-style); n8n asks you to pick your own on import. No secrets are stored in this repository.

## Tests
No dependencies, Node 18+:
```bash
node scripts/validate.js          # structure: nodes, connections, placeholders, JS syntax
node test/code-nodes.test.js      # runs each Code node's logic against sample data
```
The tests cover order parsing (Persian digits, missing fields, unknown product, `/start`), lead normalization (`+98` numbers, HTML escaping, honeypot) and the daily report (totals, cancelled orders, empty day).

## Customizing
- **Catalog and admin chat:** top of the `Parse Order` Code node.
- **Report time:** the Schedule Trigger node; set *Settings → Timezone* to your zone.
- **Another messenger or CRM:** replace the Telegram or Google Sheets node; the Code nodes keep working.

## License
MIT
