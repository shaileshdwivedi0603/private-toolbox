# SLO & Error Budget Calculator

## Steps
1. Type an availability target (like `99.9`), or click one of the common targets.
2. The table shows how much downtime that allows per day, week, 30 days, quarter and year.
3. Under **Error budget**, choose the SLO window and type the downtime so far (like `25m` or `1h 30m`) to see how much budget is left.

## Example
```try #target
99.95
```

## Good to know
- 99.9% ("three nines") allows about 43 minutes of downtime in 30 days; 99.99% about 4 minutes.
- Downtime can be written as `90s`, `25m`, `1h 30m` or `2d 4h`; a plain number means minutes.
- When the budget is used up, the SLO is breached for that window.

## Questions
### How fast is my budget being used?
Use the [SLO Burn Rate & Alert Calculator](tool:burn-rate) for burn rates and alert thresholds.
