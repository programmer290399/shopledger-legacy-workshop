# ShopLedger

ShopLedger is a small Node.js and Express app for a wholesale and retail shop. Staff can place orders, track stock, bill customers on khata (store credit), and print invoices with Goods and Services Tax (GST). This repository is a workshop for getting oriented in an unfamiliar legacy codebase and fixing a focused ticket.

**[Open the interactive visual guide](https://programmer290399.github.io/shopledger-legacy-workshop/)** to step through a sale, see a worked GST example, and browse the module map.

## How the app fits together

```mermaid
flowchart LR
    Browser["Browser till<br/>public/"] -->|sends cart| Express["Express<br/>server.js + routes/"]
    Express -->|calls rules| Rules["Shop rules<br/>lib/"]
    Rules -->|reads rules| Config["Shop settings<br/>config.js"]
    Express -->|loads and saves| Store["JSON store<br/>lib/store.js"]
    Store -->|reads and writes| DB[("data/db.json")]
    classDef focus fill:#08735e,color:#fff,stroke:#004d3e
    class Express focus
```

- [`routes/`](routes/) handles the catalog, orders, customer accounts, and reports.
- [`lib/`](lib/) handles inventory, pricing, GST, coupons, khata, invoices, and reporting.
- [`config.js`](config.js) holds shop settings and billing rules. `data/db.json` holds the catalog, orders, customers, settlements, and recent audit events.

## From cart to invoice

1. The browser previews the cart, then submits it to `POST /api/orders`.
2. The [order route](routes/orders.js) loads catalog prices and checks sellable stock.
3. [Checkout pricing](lib/pricing.js) applies the coupon, then calculates GST on each discounted line. For a ₹400 rice order, `FLAT50` reduces the taxable amount to ₹350. Adding ₹17.50 GST brings the bill to **₹367.50**.
4. For a khata sale, the server checks the customer’s credit limit and charges their account. It deducts stock, saves the order and audit entry, and returns `201`.
5. Staff can open `/orders/:id/invoice` to print the invoice. The [invoice module](lib/invoice.js) uses the same pricing calculation as checkout, and the GST audit compares the result with the stored order.

## Run locally

CI uses Node.js 24. From the repository root, run:

```sh
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). The app writes orders and settlements to its local `data/db.json`, so use a disposable checkout to try those flows.

Run `npm test` for the in-memory pricing and invoice tests. GitHub Actions runs the suite for pull requests into `main` and pushes to `main`.
