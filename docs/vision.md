# Vision

> **Status:** Draft. The founder's description is in, and [the design](brand.md#the-design) answers several questions. The open questions are below.
> **Last updated:** 2026-12-08

## In the founder's words

> 3AFSA (عفسة) is a Tunisian streetwear brand that puts the words of the street and the rap scene on hoodies. Every hoodie carries a line: a lyric, a punchline or a quote, sometimes deep, sometimes light. It is made for young people aged 15 to 28 who want to wear what they feel, at a mid-range price. The brand starts with hoodies for men and women, released in drops, and sells them through its own online shop in French and English, where customers can pay on delivery or by card. Behind the shop, an admin dashboard lets the team confirm orders, manage hoodies and stock, and answer customers. No blueprint, just 3afsa.

*Written when the brand was still called 3AFSA. It is now called **TUNIVIBE** ([D-013](decisions.md#d-013--the-brand-is-called-tunivibe)), the tagline at the end, *No blueprint, just 3afsa.*, has been dropped, and only some hoodies carry a line.*

## What is decided

### The brand

- **TUNIVIBE** is a **Tunisian streetwear brand**. It was first called 3AFSA (عفسة) ([D-013](decisions.md#d-013--the-brand-is-called-tunivibe)).
- It puts **the words of the street and the rap scene** on hoodies. **Some hoodies carry a line**: a lyric, a punchline or a quote, sometimes deep, sometimes light. **Others carry no line**: the brand is not only about hoodies with text.
- More in [brand.md](brand.md).

### Who it is for

- **Young people aged 15 to 28** who want to wear what they feel.
- **Mid-range price.**

### Where it sells

- **Tunisia only** at launch: prices in Tunisian dinars, delivery inside Tunisia. ([D-011](decisions.md#d-011--tunisia-only-at-launch))

### What it sells

- **Hoodies**, for **men and women**, to start with. Each hoodie is for men, for women, or for both ([D-025](decisions.md#d-025--hoodies-photos-per-colour-men-women-or-both-and-typed-stock)).
- Released in **drops**: a drop is a group of hoodies that come out together, by themselves, at a chosen day and hour ([D-026](decisions.md#d-026--drops-come-out-by-themselves-at-a-chosen-time)). The live drop is the one on the home page; when the next one comes out, the hoodies left stay on sale.

### The web store

- TUNIVIBE's **own online shop**: a website, not a mobile app.
- In **French and English**. It opens in **French**; English is behind the language switch. Hoodie texts (name, description, fit, care) are written **in French only** and show the same in both languages ([D-015](decisions.md#d-015--hoodie-texts-are-written-in-french-only)).
- Customers pay **on delivery (cash)** or **by card**.

From the design, the store also has:

- **Checkout without an account.** An account is optional: it keeps the customer's details, addresses and orders, and lets them follow an order.
- **Search** across hoodies and lines.
- **Reviews:** anyone can write one, and it shows once the team approves it.
- **Discount codes:** a percentage off, an amount off, or free delivery.
- **Help pages** (delivery, returns, size guide), **Our story**, **contact**, **terms of sale** and **privacy**.
- On the home page: the live drop, a **drop film**, an **Instagram** row and a **newsletter** sign-up.

### The dashboard

The team uses it to:

- **confirm orders**
- **manage hoodies and stock**
- **answer customers**

From the design:

- **Confirming an order:** a team member calls the customer, then confirms. Only orders paid on delivery need it; orders paid by card go straight to being prepared. The dashboard counts the parcels each customer refused before, so the team can call people who often refuse.
- **Delivery:** for each order the team picks the delivery company and types in the tracking number by hand. Delivery times and prices are set per area, with optional free delivery above an amount.
- **Answering customers:** messages come from the store's contact form, and the team answers them by email from the dashboard.
- The dashboard also manages drops, discount codes, customers, reviews, the store's pages (in French and English, saved as drafts before publishing), and the team, with roles.

## Not at launch

- Clothing other than hoodies
- A mobile app ([D-002](decisions.md#d-002--customers-use-a-website-not-a-mobile-app))
- Selling or delivering outside Tunisia ([D-011](decisions.md#d-011--tunisia-only-at-launch))

## Still to decide

### Card payment

- Which Tunisian card payment provider? Candidates to compare include Konnect, Flouci, Paymee and ClicToPay.
- Most providers require a registered business and a Tunisian bank account. Is TUNIVIBE registered yet?

### The lines

- Where do the lines come from: artists' lyrics, original writing, sayings from the street?
- For lyrics: do we have the artists' permission? Lyrics belong to their authors (and often their labels), so printing them on products for sale usually needs permission. Should the store credit the artist on the hoodie's page?
- What language are the lines in (Tunisian Arabic, French...)? They are shown in Latin letters on the site, not in Arabic letters ([brand.md](brand.md#languages)). Does the store explain or translate them for customers?

### The hoodies

- What do the hoodies without a line show: the logo only, a graphic, or nothing?
- Which sizes and colours? (The design shows S to XL, and black, white and grey, as samples.)
- How many hoodies and pieces does a drop have? Once a hoodie sells out, is it ever made again?

### Orders and delivery

- Which delivery company or companies deliver the orders? Candidates found on 2026-12-06 (prices and claims from their own sites or blogs, to check with each company):
  - **Intigo:** published prices (about 8.56 TND per small parcel below 100 a month, lower with volume), next-day target, cash available the day after delivery, returns free below a return rate.
  - **Pronto Express:** published prices (about 8 TND per parcel, less on monthly plans), free pickup, cash paid back in 24 to 48 hours, an API on its Business plan.
  - **Aramex:** well known, with an API, but more expensive (about 6 to 9 TND plus a cash-collection fee).
  - **First Delivery, Navex, Best Delivery:** prices on request.
  - **Rapid-Poste:** cheapest and widest network, but slower, drop-off at the post office, and no API.
- What to ask each one: the price per parcel at our volume, the cash-collection fee, how fast and how the cash is paid back, the fee for a refused parcel and how many delivery attempts, pickup, all 24 governorates and the times, a tracking link for the customer, an API, lost-parcel cover.
- Delivery areas: one price and time for all of Tunisia, or separate areas (for example Grand Tunis and the other governorates), depending on the chosen company's prices.
- What happens after an order is prepared: how it moves to On its way, Delivered, Returned or Cancelled (the design doesn't show it yet).

### Returns

- The return period: at least 10 working days from delivery, by law ([legal texts](legal/README.md)).
- Exchanges of size or colour: allowed? Who pays the shipping?
- How customers who paid on delivery are refunded (bank or postal transfer, D17...).

### Legal

- Register the business, declare the customer data to the INPDP, and get its authorisation to keep data on servers outside Tunisia. The full list is in [legal/README.md](legal/README.md).
- Customers aged 15 to 17: Tunisian law requires a guardian's consent to process a minor's data.

### Customer service

- Besides the contact form, do customers also reach TUNIVIBE on WhatsApp or Instagram, and does the team answer there?

### Success and timing

- Is there a date for the first drop?
- What will tell us the platform is working? Six months after launch, what has changed?
- What would make it a failure, even if everything technically works?
