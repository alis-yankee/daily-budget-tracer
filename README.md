# In-Ex Tractor
My First Project

**I took the liberty to use codex and customize it according to my needs just to keep it as simple as possible**

Track income, expenses and investments in Bangladeshi taka (BDT) (৳). Each person runs a separate copy on their own computer. No account or internet connection is required to use a complete local installation.

## Run on Windows 10 or 11, x64

[Download the Windows x64 ZIP](https://github.com/alis-yankee/daily-budget-tracer/archive/refs/heads/main.zip) or use **Code → Download ZIP** on the public repository's main branch. The ZIP includes Python in the `runtime` folder. The app creates `data` on first launch.

1. Use **Save as** to place the portable ZIP directly on D: or another non-C drive. Extract the whole folder there, for example to `D:\In-Ex-Tractor`. Avoid running the launcher from inside the ZIP because Windows can extract it into a temporary folder on C:.
2. Open the extracted folder that contains `runtime`, `web` and `server.py`. Double-click `Start.cmd` there. Keep the console window open while recording entries. The server normally opens a dedicated Edge or Chrome window. You can choose to run `Start-Lite.cmd` and its address is `http://127.0.0.1:3000/` on any browser to avoid creating a heavy data folder. 
3. Select **Add entry**, choose the date and complete the form. **Save entry** writes immediately to `data\ledger.sqlite3` inside the app folder. Wait for **Entry saved** before closing the app. Unsubmitted form fields are temporary.
4. Press Ctrl+C in the console to stop the server. Run the same launcher next time. To back up the ledger, stop the server and copy `data\ledger.sqlite3` to a safe folder on a separate drive. To restore, keep a backup of any existing file, then put the saved copy back at that path with the server stopped.

The Windows launcher refuses to start from C: and sets its temp folder under `data`. It requests a dedicated browser profile and cache under `data` when launching Edge or Chrome. Windows and your installed browser still control their own system files, crash reports and logs. Keep this folder on a private drive because the SQLite file contains readable financial records.

### Update a previous installation

1. Close the app and stop the server with Ctrl+C. Back up `data\ledger.sqlite3` and `web\categories.json` on D:.
2. Extract the latest ZIP to a separate folder. For the balance carryover update, copy `server.py` into your existing app folder beside `Start.cmd`.
3. Copy `app.js`, `charts.js`, `index.html`, `ledger.js` and `style.css` from the extracted `web` folder into your existing `web` folder. Replace matching files. This adds `ledger.js` and preserves your existing categories and local database.
4. Restart your usual launcher. Check the opening balance and **Investments → All time**. On a different person's PC, use the clean ZIP and let the app create an empty database.

### Other startup options

The source package uses Python 3.10+ with SQLite and has no third-party Python dependencies.

- On Linux or macOS, run `python3 -B server.py --open` from the extracted folder.
- If port 3000 is busy, run `runtime\python.exe -B server.py --port 3010 --open` in Windows Command Prompt or use `python3 -B server.py --port 3010 --open` on Linux or macOS.
- The normal server listens on the local computer only. The `--preview` flag is for an isolated cloud demo. It listens on all interfaces and uses a separate preview database.

## Using the tracker

- Choose **Day**, **Month** or **Year** and click the displayed date to select any date in the period. The arrows move one period. The dashboard and transactions follow the same selection. Type dates in **DD-MM-YYYY** format, such as **09-01-2026**, or use the calendar icon. New entries default to the selected date in a period view and to today in **All time**.
- **Available balance** carries forward all prior cash movements, including deficits. December’s closing balance becomes January’s opening balance. Add the selected period’s income, subtract expenses and investments funded from cash, and include any manual corrections. The spending ratio still uses expenses divided by income.
- Click **Opening** on the balance card to enter the correct starting amount for the selected day, month or year. The app records the difference on the first day of that period. Earlier edits still flow through. **Use carryover** removes the correction for that date. For a correction inside a month, select its day or open the adjustment in Transactions.
- Select a transaction to edit or delete it. **Transactions** includes search, type and category filters. **Investments** opens in **All time** and shows cumulative contributions by category. Choose a shorter period to see only entries from that period. Search and category filters narrow the history list.
- Under **Add investment**, choose the asset category and its source. **Initial investment** records a holding without changing cash. Older records default to this source. **Investment from balance** is the default for new purchases and deducts cash once on the entry date. Both count toward **Investments · All time** on Overview and the Investments page. The Overview card also shows the amount added during the selected period.
- To reclassify a past purchase, click its row, choose its source and click **Save changes**. **Save as a new investment** creates another entry. If you already recorded the same purchase as an expense, edit that expense into an investment to avoid a second deduction.
- To record a ChatGPT purchase, choose **Expense → Learning → ChatGPT** and **Credit card**. Alternatively use **Expense → Card Payment → Learning → ChatGPT**. Both paths store one purchase with Learning as its category. You can find it with either filter. If the date, amount, category and subcategory match a purchase and either payment method is credit card, the app asks whether to open it or record a distinct purchase.
- For a credit card bill that covers purchases already entered, choose **Card Payment → Pay a card bill**. This settlement is listed separately and excluded from expenses and balance. Record each underlying purchase on its actual date.
- Every entry accepts a description of up to 100 characters.

## Inspect or customize

| File | Purpose |
| --- | --- |
| [web/categories.json](web/categories.json) | Dropdown categories and subcategories. Restart the server after editing. Keep existing names to edit historical entries. |
| [web/index.html](web/index.html) | Dashboard, navigation and forms |
| [web/style.css](web/style.css) | Colors, typography and mobile layout |
| [web/app.js](web/app.js) | Date selection, filters, forms and credit card checks |
| [web/ledger.js](web/ledger.js) | Edit `cashChange` for the effect of each entry and `balanceFor` for carryover and opening corrections |
| [web/charts.js](web/charts.js) | Totals, chart calculations and savings quotes |
| [server.py](server.py) | Local server, entry validation and SQLite storage |
| [Start.cmd](Start.cmd) | Windows launcher |

## Sharing a trial

Share the public ZIP link above. Keep your local `data` folder private. It can contain personal transactions and a browser profile. Git excludes it from commits.

## Included assets

DM Sans is distributed under the [SIL Open Font License](web/DM-Sans-LICENSE.txt). The icon subset uses the [Lucide license](web/Lucide-LICENSE.txt). The portable Windows distribution includes the official CPython runtime with its own runtime/LICENSE.txt.
