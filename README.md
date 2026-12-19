# In-Ex Tractor

Track income, expenses and investments in Bangladeshi taka (৳). Each person runs a separate copy on their own computer. No account or internet connection is required to use a complete local installation.

## Run on Windows 10 or 11, x64

Sign in to GitHub with an account that can access the private repository. Download the [Windows x64 ZIP](https://github.com/alis-yankee/daily-budget-tracer/archive/refs/tags/v0.2.0-windows-x64.zip). You can also select the **v0.2.0-windows-x64** tag on GitHub and choose **Code → Download ZIP**. This package contains the app and its Python runtime.

1. Use **Save as** to place the portable ZIP directly on D: or another non-C drive. Extract the whole folder there, for example to `D:\In-Ex-Tractor`. Avoid running the launcher from inside the ZIP because Windows can extract it into a temporary folder on C:.
2. Open `Start.cmd`. The portable package includes Python. Keep the console window open while recording entries. The server normally opens a dedicated Edge or Chrome window. If needed, its address is `http://127.0.0.1:3000/`.
3. Select **Add entry**, choose the date and complete the form. **Save entry** writes immediately to `data\ledger.sqlite3` inside the app folder. Wait for **Entry saved** before closing the app. Unsubmitted form fields are temporary.
4. Press Ctrl+C in the console to stop the server. Run the same launcher next time. To back up the ledger, stop the server and copy `data\ledger.sqlite3` to a safe folder on a separate drive. To restore, keep a backup of any existing file, then put the saved copy back at that path with the server stopped.

The Windows launcher refuses to start from C: and sets its temp folder under `data`. It requests a dedicated browser profile and cache under `data` when launching Edge or Chrome. Windows and your installed browser still control their own system files, crash reports and logs. Keep this folder on a private drive because the SQLite file contains readable financial records.

### Update a previous installation

Close the app and stop the server. Back up `data\ledger.sqlite3` before updating. Extract the new package into a fresh folder on D: and copy just your original `ledger.sqlite3` into its `data` folder, creating the folder if needed. Start the new copy and check **Investments → All time**. On a different person's PC, use the clean ZIP and let the app create an empty database.

### Starting from the source ZIP or a Git clone

The source package uses Python 3.10+ with SQLite and has no third-party Python dependencies.

- For the Windows launcher, extract the official [Python 3.14.3 Windows embeddable package for x64](https://www.python.org/ftp/python/3.14.3/python-3.14.3-embed-amd64.zip) into `runtime` alongside `server.py`. Check that `runtime\python.exe` exists. The portable ZIP already includes it.
- On Linux or macOS, run `python3 -B server.py --open` from the extracted folder.
- If port 3000 is busy, run `runtime\python.exe -B server.py --port 3010 --open` in Windows Command Prompt or use `python3 -B server.py --port 3010 --open` on Linux or macOS.
- The normal server listens on the local computer only. The `--preview` flag is for an isolated cloud demo. It listens on all interfaces and uses a separate preview database.

## Using the tracker

- Choose **Day**, **Month** or **Year** and click the displayed date to select any date in the period. The arrows move one period. The dashboard and transactions follow the same selection. Type dates in **DD-MM-YYYY** format, such as **09-01-2026**, or use the calendar icon. New entries default to the selected date in a period view and to today in **All time**.
- Available balance for the selected period equals **income minus expenses**. Investments have their own total and are excluded from cash flow and the spending ratio. The ratio uses just expenses divided by income. Comparison percentages use the preceding period. Hover over chart bars or category labels for exact amounts. Use the three-dot menu to change the breakdown.
- Select a transaction to edit or delete it. **Transactions** includes search, type and category filters. **Investments** opens in **All time** and shows cumulative contributions by category. Choose a shorter period to see only entries from that period. Search and category filters narrow the history list.
- Use **Add investment** to record each purchase. Clicking a row opens that entry. **Save changes** updates it. **Save as a new investment** adds a separate entry and keeps the original.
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
| [web/charts.js](web/charts.js) | Totals, chart calculations and savings quotes |
| [server.py](server.py) | Local server, entry validation and SQLite storage |
| [Start.cmd](Start.cmd) | Windows launcher |

## Sharing a trial

The owner can invite another GitHub account under **Settings → Collaborators**. For a trial without repository access, share a fresh Windows ZIP from the link above. Keep the local `data` folder private. Git ignores `data` and `runtime`.

## Included assets

DM Sans is distributed under the [SIL Open Font License](web/DM-Sans-LICENSE.txt). The icon subset uses the [Lucide license](web/Lucide-LICENSE.txt). The portable Windows distribution includes the official CPython runtime with its own runtime/LICENSE.txt.
