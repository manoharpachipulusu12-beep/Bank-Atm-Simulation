# Pocket Bank

A banking and ATM system: a bank desk for staff and a working ATM screen for customers.

HTML, CSS and JavaScript for the screens. One C program for the data and all operations. No database.

Sample ATM login: account 50001, PIN 1234. Use made-up details only.

## Run

- **Website:** open `index.html` in a browser.
- **Only the C program:** `gcc main.c -o pocketbank`, then `./pocketbank` (on Windows `pocketbank.exe`).

## Operations

The numbers are the `case` numbers in `runOperation()` in `main.c`.

1. Create account
2. All accounts
3. Search account
4. Deposit
5. Withdraw
6. Balance enquiry
7. Mini statement
8. Full statement
9. Transfer money
10. ATM login
11. Change PIN
12. Update details
13. Block or unblock
14. Close account
15. Bank summary

Rules: Minimum balance ₹500 (Savings) or ₹1,000 (Current). ATM: multiples of ₹100, up to ₹10,000. 3 wrong PINs block the account.

## How it works

1. A button on the page calls `callC(number, values)` in `common.js`.
2. `runOperation()` in `main.c` uses `switch` to call the right function.
3. The function checks the rules and changes the struct arrays.
4. The result goes back to the page as text.

To see everything inside the arrays, run the C program in a terminal and choose 50.

Data stays in this browser after a refresh. Each browser has its own copy. **Reset data** loads the sample records again.

## Files

| File | Work |
| --- | --- |
| `main.c` | Structs, arrays and all operations |
| `helper.h` | Small functions for text and dates |
| `app-wasm.js` | `main.c` compiled for the browser |
| `common.js` | Connects the page to C |
| `script.js` | Screens |
| `atm.js` | ATM screen |
| `style.css`, `fonts/` | Design |
| `compile.py` | Makes `app-wasm.js` again |

## After changing main.c

```
pip install ziglang
python compile.py
```

## Deploy on Vercel

Push this folder to a GitHub repo, import it in Vercel, choose **Other** as the framework and leave the build command empty.
