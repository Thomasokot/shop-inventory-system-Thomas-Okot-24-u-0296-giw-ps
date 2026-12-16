# User guide

## Sign in and access

Sign in with the account created by an administrator. Change the temporary password immediately. Your available screens and actions depend on server-assigned role permissions; ask an administrator if an expected action is unavailable.

The seeded roles are administrator, supervisor, cashier, storekeeper, accountant, and read-only. Administrators manage users and role permissions. The API remains authoritative even if a screen is visible.

If you forget your password, select **Forgot your password?** on the web or mobile sign-in screen and enter your staff email. If email recovery is configured, open the one-time link sent to that address within 30 minutes in a browser and choose a new password of at least 12 characters. Then sign in again on mobile. Resetting a password signs out other web and mobile sessions. If you cannot receive email, ask an administrator to reset your account; they must give you the generated temporary password through an approved private channel.

## Set up the catalogue

If the overview shows **Getting started**, follow the suggested steps: add products, record the first supplier delivery, then open a cash session before selling. Actions and information are shown according to your role.

1. Add product categories as needed.
2. Create each product with a unit, selling price, and reorder level. The system generates its product code automatically. Initial average cost is only a starting value; actual stock and moving average cost are updated by receipts.
3. Create suppliers before recording deliveries.
4. Use the Settings screen to set the tax percentage only after the applicable rate is confirmed. Sales quote and final totals use the server's configured rate.

Average cost is not editable on product updates. Use goods receipts to update the moving weighted-average cost. Archive unused products instead of deleting historical records.

## Receive goods

1. Open **Goods received** and choose **Receive goods**.
2. Select a supplier and optionally enter its invoice or delivery reference.
3. Add each distinct product as a line. Enter the received quantity and unit cost for that delivery.
4. Save once. Receipt rows and all stock/cost movements are committed together.

The same product cannot appear more than once in a receipt. A retry of the same form uses the same idempotency key. A reversal requires a reason and is rejected if stock from the receipt is no longer available.

## Sell products

1. Open a cash session and enter the counted opening float. Only one session may be open for your account.
2. In **Point of sale**, search for products or scan a barcode on a supported mobile device.
3. Choose a receipt or invoice, then choose **Walk-in**, **Existing customer**, or **Enter new client details**. Entered details can include an individual or organization name, contact person, phone, email, and billing address. An invoice requires a customer or client details; receipts may be walk-in with no bill-to details. If you have customer-creation permission, select **Save this client to the customer list** to reuse the details later.
4. Set quantities and, if permitted, a discount. Wait for the server quote to finish before completing the sale.
5. Choose cash, mobile money, card, bank transfer, or customer credit. Credit sales require an existing customer with a configured active credit account and must remain within that customer's available credit; one-off clients cannot be used for credit.
6. Select **Review sale** or **Review quotation** to check the client, items, payment method, and total. Confirm only when the summary is correct. A sale cannot be recorded without your open cash session. The server rechecks the session, stock, and totals, then records payments and updates inventory atomically.

If stock, prices, or tax change after the quote, the server may reject the sale; update the cart and obtain a fresh quote. If the connection drops during submission, the POS keeps the current details and offers a retry for an uncertain response. Review the details and retry before starting another sale; the same request key prevents a repeated submission from intentionally creating a duplicate.

The overview highlights when a cash session is needed and offers an open-session action when your role permits it. Otherwise, ask a supervisor to open one. Dashboard lists and navigation are limited to the information and actions your role can access.

Invoices receive a separate invoice number and retain the billing details that were current when the sale was completed. Print a new document after completion or reprint a past sale from the sales register. Web printing uses the browser's print dialog; mobile offers the device print service and PDF sharing. Printing availability depends on the device and printer setup.

## Quotations

Choose **Quotation** at the point of sale, select an existing customer or enter new client details, add products, and save it. You can optionally save newly entered details to the customer list if your account has permission. A quotation is valid for 30 days by default and does not reserve stock, create a sale, or add credit. The saved quotation includes the client, items, quoted prices, and tax/discount values.

Open a saved quotation and choose **Convert** to complete it as a receipt or invoice. Conversion requires an open cash session and payment details. The system rechecks current stock, prices, tax, and customer status; if prices or tax changed, it will ask you to prepare a new quotation rather than silently changing the agreed amount. Open quotations can also be cancelled.

## Cash sessions

The session records the opening float and cash sales, refunds, approved cash expenses, and documented cash movements. The system calculates expected drawer cash from these records; non-cash payments do not increase it.

At close, count the physical drawer and enter the amount. The session closes only if the count exactly matches expected cash. If it does not match, the session stays open, the attempt and difference are audited, and the app explains the expected and counted amounts. Recount the cash and review the recorded activity; supervisor variance overrides are disabled. Once the records and drawer match, submit the count again. Cashier reminders appear throughout the app after the configured number of hours; reminders do not close sessions automatically.

An administrator can set the in-app reminder interval (1–24 hours; default 8) under **Settings**. Existing legacy sessions awaiting variance review can be returned to the cashier for recounting; they cannot be closed with a variance override.

Non-cash payment methods are recorded separately and do not increase expected cash. Approved cash expenses are recorded into the approver's currently open session.

## Customers and credit

Client details entered directly at the point of sale are saved on that receipt, invoice, or quotation, so they remain on reprints even if the directory is not updated. Select **Save this client to the customer list** when you want to reuse the details. For an organization, enter the organization name and a billing contact where available. Create or select a customer and configure a credit limit before making a credit sale. The app shows outstanding balance and remaining credit. Credit payments are applied oldest-first to open sales. Review the customer statement to reconcile account activity.

## Expenses

Record a category, amount, date, description, and payment method. Expenses enter a pending state and require an authorized review decision. Approved expenses can be reversed with a reason; do not delete or silently overwrite posted records.

## Stock counts and adjustments

Create counts with a clear reason and physically counted quantities. An authorized reviewer approves or rejects the count. Approval fails if stock changed after the count was created, so recount and submit a fresh count if needed.

Use audited stock adjustments only with the appropriate permission and a reason. Negative stock is blocked.

## Reports, audit, and trace

Reports are permission-filtered and can be exported only when both the report and export permissions are granted. Audit history records important actions. Transaction trace displays known links and audit events; it may report incomplete relationship coverage rather than claiming that every related record is present.

## Limitations

- The system handles shop administration and sales only; it is not a clinical or patient-care system.
- Offline transactions are not supported.
- Barcode scanning requires a camera-capable mobile device; on web, search by product name/code/barcode.
- The app uses UGX and supports configurable tax; confirm tax policy before entering production sales.
- Printed invoices are sales documents; confirm applicable tax, fiscalization, and legal requirements before using them as official tax invoices.
