# Security

Report a vulnerability privately: open the repository's **Security** tab and choose **Report a vulnerability**. Please don't open a public issue.

## What this protects against

Karobar runs on a shop's own computer and is used over the shop's network. In order of how likely they are:

| Threat | What stops it |
|---|---|
| Staff hiding theft: deleting a sale, giving friends big discounts, false refunds | Sales, payments, stock and cash records are append-only in the database. Discounts over 10%, all refunds, going over a credit limit and correcting a customer's balance need a manager. Every such action is in the activity log. |
| Someone on the shop's Wi-Fi guessing PINs | Five wrong tries lock a staff code for 15 minutes, and one address gets 30 tries a minute. PINs are stored with Argon2id. |
| A stolen or shared tablet | Sessions end after 12 hours, and at once when the person is switched off or their PIN changes. |
| A malicious website open in the same browser | `SameSite=Strict` cookies, and a required header other sites can't send. |
| A changed price sent from the browser | The server prices every sale itself. |
| Using the printer setting to reach other machines | Only private network addresses are allowed, only on the printer port, and only the owner can set one. |
| A route added without an access check | The server refuses to start. |

## What it does not protect against

- Someone with the database password or physical access to the server. They can switch the append-only rules off. Encrypt the disk and lock the machine away.
- Someone on the network deliberately locking a colleague out by typing five wrong PINs, or using up the 30 sign-in tries a minute that one address gets. Behind Docker Desktop, or any router that hides addresses, every device may count as one address. Keep customers off the shop's network.
- Someone on the network printing to the receipt printer or opening the drawer directly. Receipt printers have no password.
- Reading traffic on the network when the app is served over plain `http`. Use `https`.
