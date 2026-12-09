# Timestamp Converter

## Steps
1. Paste a Unix timestamp or a date into **Timestamp or date**, or press **Use now**.
2. See it in every common format: ISO 8601, your local time, UTC, seconds and milliseconds, and how long ago or ahead it is.
3. Under **In other time zones**, add any zone (for example `America/New_York`) to compare.

## Example
```try #input
1700000000
```

## Good to know
- Seconds, milliseconds, microseconds and nanoseconds are recognised by their length, so `1700000000` and `1700000000000` both work.
- Dates like `2026-12-07`, `2026-12-07T14:30:00Z` or `2026-12-07 14:30` are accepted. A date and time without a zone is read in your local time; a date on its own means midnight UTC (the web standard).
- Time zones use their official names (IANA), which handle daylight saving automatically.

## Questions
### Why is my log time off by some hours?
Logs are often in UTC. Compare the UTC line with your local time line.
