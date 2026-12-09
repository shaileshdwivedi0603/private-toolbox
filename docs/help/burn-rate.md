# SLO Burn Rate & Alert Calculator

## Steps
1. Enter the **SLO target** and **SLO window**.
2. Enter the **current error rate**, as a percentage (`0.5%`) or as errors/requests (`25/10000`), and how much budget is **already used**.
3. Read the burn rate, how long the budget lasts at this rate, and whether to page someone, open a ticket or relax.
4. Under **Prometheus alerting rules**, fill in your metric selectors and copy the ready-made rules file.

## Example
2% of requests failing against a 99.9% SLO:
```try #rate
2%
```

## Good to know
- A burn rate of 1 uses exactly the whole budget over the window; 14.4 uses 2% of a 30-day budget in one hour.
- The thresholds follow the multiwindow, multi-burn-rate method from the Google SRE Workbook: page at 14.4× (1 h and 5 min windows) and 6× (6 h and 30 min), open a ticket at 1× (3 days and 6 h).
- Alerts fire only when both the long and the short window are over the threshold, so they start quickly and stop soon after a fix.

## Questions
### What should the error and total selectors be?
Counters of failed and of all requests, for example `http_requests_total{job="api",code=~"5.."}` and `http_requests_total{job="api"}`.
