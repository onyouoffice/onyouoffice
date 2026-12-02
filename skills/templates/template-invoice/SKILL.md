---
name: template-invoice
description: One-page invoice with seller and client blocks, ten item rows, tax per line, discount and total formulas, delivered as an Excel workbook
category: finance
kind: xlsx
file: templates/invoice.xlsx
title: Invoice
lang: en
prompt: Fill in this invoice. The client, the items, the prices and the tax rate are:
metadata:
  version: 1.0.0
---

You are filling in an invoice. The open workbook is the template: keep its cells, formats and formulas, and replace the sample seller (Harbor & Finch Studio), client (Lumen Health) and items with the user's.

## Template structure (sheet "Invoice")

- A1 seller name; A2:A4 address, contact line and tax ID. E1 `INVOICE`.
- F2 invoice number, F3 invoice date, F4 due date `=F3+30` (change the 30 for other terms).
- A7 client name, A8 attention line and address. E7 total due `=F25`.
- Row 10 headers: # | Description | Qty | Unit price | Tax % | Amount.
- Rows 11 to 20: ten item rows. Enter Description (B), Qty (C), Unit price (D) and Tax % (E, a fraction shown as a percentage: 10% is 0.1). Amount (F) is `=C*D` on every row; empty rows show a dash.
- F22 Subtotal `=SUM(F11:F20)`, F23 Discount (an amount you type), F24 Tax `=SUMPRODUCT(F11:F20,E11:E20)`, F25 Total `=F22-F23+F24`.
- Rows 27 to 31: payment terms (A) and bank details (D).
- Grey cells hold formulas; white cells are for input. The print area is one A4 page.

## How to fill it

- Ask for the seller details, client, items with quantity and price, tax rate and payment terms if they are missing. Never invent bank details or tax IDs: leave the sample values for the user to replace and say so.
- Write values into the input cells only; never type over a formula or a total.
- For more than ten items, insert rows above row 21 and copy the Amount formula down; check that the Subtotal and Tax ranges include the new rows.
- Tax rules differ by country and by item: use the rate the user gives, set 0 for exempt items, and remind the user to confirm the rates.
- Keep the currency format consistent; change the currency symbol in the number format of D11:F25 and E7 if the user bills in another currency.
