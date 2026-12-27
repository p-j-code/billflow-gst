# BillFlow

A GST billing app for small businesses in India. React on the front, Node.js and MongoDB behind it.

> **This is an old version, from April 2026.** It has a known mistake in how some bills add up. That's fixed in the version I
> work on now, and I've left it in here as a puzzle. Please don't use this one for real billing.

## What it does

- Makes GST bills, with a live preview and two PDF designs
- Works out CGST and SGST, or IGST, from the two states
- Keeps customers, suppliers and what each of them owes you
- Credit notes, debit notes and proforma invoices
- Records payments
- Search over 220 HSN and SAC codes
- Sales register, outstanding, HSN summary and a GSTR-1 file
- Share links for bills, so a customer can open one without an account
- Other people can be added to a business. Their roles are saved, but not enforced yet, so everyone can do everything

Three things need your own keys, which go in `backend/.env`: sending bills by email, Razorpay payment links, and storing logos on
Cloudflare R2. Everything else works without them.

## Run it

You need Node.js and MongoDB, either on your computer or on MongoDB Atlas.

```bash
cd backend
npm install
cp .env.example .env
```

Open `backend/.env`. Set `MONGO_URI` (for MongoDB on your own computer, `mongodb://127.0.0.1:27017/billflow`) and change the two
JWT secrets to long random text. Then:

```bash
npm run seed:hsn
npm run dev
```

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and create an account. The API runs on port 4500. If you change that in `backend/.env`, change it in
`frontend/vite.config.js` too.

PDFs are made with Puppeteer, which downloads its own Chrome during `npm install`. If it isn't there, the app gives you the bill
as a web page.

## How it picks the tax

| Seller and buyer | Tax |
|---|---|
| Same state | CGST and SGST, half each |
| Different states | IGST |
| Buyer's state isn't known | CGST and SGST |

The state comes from the address, or from the first two digits of the GSTIN.

## Where things are

| Folder | What's in it |
|---|---|
| `backend/utils/gstCalc.js` | The sums on every bill |
| `backend/controllers/` | One file per feature: invoices, notes, payments, reports, exports |
| `backend/models/` | What gets saved in MongoDB |
| `backend/templates/` | The two PDF designs |
| `frontend/src/pages/` | The screens |
| `frontend/src/hooks/useGstCalc.js` | The same sums, for the live preview |

## Using the code

You're welcome to read it and try it. It doesn't have an open-source licence, so please ask me before you use it in something else.

Made by [Prem Jethwa](https://premjethwa.netlify.app).
