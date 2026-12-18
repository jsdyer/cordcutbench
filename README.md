# Cord Cut Bench

By Jeffrey Dyer

[Compare cable and streaming costs](https://coolcode.ca/cordcutbench/) in Canadian dollars. Build a viewing calendar, check when a price promotion ends and compare two years of bills before dropping a TV package.

<!-- coolcode:guide -->
Enter the price of your whole TV and internet bundle and a quote for internet alone. Select the months you plan to pay for each streaming service. In the example, keeping sports for six months saves $180 in year one compared with the bundle. Selecting All year on the sports pass lowers that saving to $60. The chart and the bill table show which months change. Print the two-year plan with your viewing checklist or download the bills as CSV.
<!-- /coolcode:guide -->

## Build a comparison

1. Start with the editable example or use **Start empty** for zero costs and an empty service list. These buttons reset prices and service choices while preserving the viewing checklist. A page reload resets the entire planner.
2. Choose the first billing month. Enter your total TV and internet payment, including recurring equipment costs, then the full price of internet after removing TV. Include any lost discounts. Keep tax treatment consistent. Enter dollar amounts with up to two decimal places and no thousands separators. Use 0 for a free option.
3. When an introductory rate expires, tick **Price changes**. Set the number of bills at the current price and enter the new monthly amount. Add hardware and switching fees once. Include any applicable early termination and installation costs.
4. Add the services that change after switching. Omit services that cost the same on either side. Toggle paid months for each service. The calendar repeats in the second year and keeps the actual calendar months when the first billing month changes.
5. Select any pair of bars to see that bill’s charges. Switch years to inspect the same calendar month in the next year. On a narrow screen, select **Show all charges** to view the full monthly table.
6. Fill in the checklist with any essentials including local channels, sports blackouts and device support. Confirm coverage directly with the operator before changing services.

Use [Internet & Mobile Plan Cost Calculator](https://coolcode.ca/plancost/) to compare standalone offers and [Subscription Audit](https://coolcode.ca/subscriptionaudit/) for other recurring bills. The CRTC’s [TV shopping checklist](https://crtc.gc.ca/eng/television/services/list.htm) and [package change guidance](https://crtc.gc.ca/eng/contact/television/q1.htm) provide background on channel choices, discounts and switching expenses. No provider prices, live TV listings, blackouts or coverage data are fetched.

## Worked example and limits

All prices below are hypothetical CAD amounts. The starting month is January.

| Cost | Year one | Year two |
| --- | ---: | ---: |
| Keep the $150 monthly bundle | $1,800 | $1,800 |
| Internet at $85 per month | $1,020 | $1,020 |
| Movies at $30 per month | $360 | $360 |
| Sports at $20 from October through March | $120 | $120 |
| Hardware plus exit and setup fees | $120 | $0 |
| Total after switching | $1,620 | $1,500 |
| Savings compared with the bundle | $180 | $300 |

Every calculation uses integer cents. The first bill includes the hardware and all upfront fees. A monthly saving is the bundle price less that month’s internet, active services and upfront costs. Running savings accumulate from bill one. A negative figure means switching has cost more through that bill.

Break-even is the first bill where running savings reach at least zero and stay there through bill 24. The example reaches it in June with $30 saved so far. A temporary early surplus followed by a loss will not trigger an early payback result. No claim is made about later bills.

The maximum flat internet quote is the first year’s bundle cost minus all first-year services and upfront charges, divided by 12 and rounded down to a cent. In the example, ($1,800 − $480 − $120) / 12 = $100 per month. This hypothetical quote replaces any internet promotion in the plan. A negative budget means that even free internet would leave the switch more expensive.

Calculations assume whole monthly payments. Verify renewal prices, terms and dates with the providers. The calculator does not model partial months, annual prepayments, refunds or more than one price change per internet or bundle offer. If the same service has distinct rates in different calendar months that recur each year, create separate entries with non-overlapping months.

## Privacy and downloads

The app runs entirely in the current tab. It never sends entered names, prices, months or checklist entries to a service, saves them in browser storage or puts them in URLs. CoolCode’s shared navigation and aggregate visit counter run independently of the calculation. Following links opens the indicated sites. The CSV includes 24 numeric bills with generated month labels and excludes custom names and checklist text. Printing includes those names and checks, so review the print preview before sharing.

## Expand or customize

Edit `web/config.mjs` to change `example` or `checklist`. Amounts in configuration are integer cents. `start` and each unique month in `months` are 1–12, January to December. Add a service inside `example.streams`, for instance

```js
{ name: 'Documentaries', price: 799, months: [6, 7, 8] }
```

This adds $23.97 in each year. Set `internet.change` to `{ after: 6, rate: 9500 }` for a $95 monthly internet rate starting with bill seven. Use `null` for a constant rate. Both price changes support 1–23 initial bills. Visitors can add their own services and checklist rows independently of the example. If you change the example, update the worked figures in this README, the on-page example and any example-specific test expectations.

`web/model.mjs` contains the calculations and CSV generator. `web/app.mjs` handles the controls, chart, bill table and printed summary. `web/index.html` and `web/style.css` provide the interface. `tool.json` provides catalogue and search metadata. No external dataset, API key, collector, schedule or data refresh is needed. Rebuild and publish after source edits.

## Test and publish

Use Python 3.12+ and Node 24+. Run the same checks as the GitHub Actions workflow.

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Preview [the local site](http://localhost:8000/) and stop the preview server when finished. Chromium checks require Playwright for testing only.

```sh
python3 -m venv .venv
. .venv/bin/activate
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install --with-deps chromium
python3 tests/browser_smoke.py
```

Set `CHROMIUM_PATH` to use an existing compatible Chromium binary instead of the Playwright download. The smoke test serves `dist/` at `/cordcutbench/` on a temporary local port and writes ignored screenshots under `browser-checks/`.

Keep GitHub Pages set to GitHub Actions. After checking the diff and verifying both commit identities use the GitHub noreply address, push the tested source to `main`. The **Browser tool · Check and publish** workflow deploys successful main builds and supports manual dispatch. Pull requests only build and test. Leave generated `dist/` out of Git.

Verify the [published planner](https://coolcode.ca/cordcutbench/) on phone and desktop. Follow the [CoolCode tool lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md) for the hub catalogue, verified deployment, visitor registration, inventory, unscheduled operation and sitemap. Import the marked guide with `python3 scripts/sync_guides.py --with-manifests --tool cordcutbench` in the hub, then run `python3 scripts/sync_readme.py` and its integration checks.
