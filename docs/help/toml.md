# JSON ↔ TOML Converter

## Steps
1. Paste TOML (or JSON) into **Input**.
2. Press **TOML → JSON** or **JSON → TOML**.
3. Copy or download the result.

## Example
A `pyproject.toml` section:
```try #input then #to-json
[project]
name = "offgrid"
version = "1.2.0"
dependencies = ["requests>=2.31", "rich"]

[tool.black]
line-length = 100
```

## Good to know
- Follows TOML 1.0: tables, arrays of tables (`[[bin]]`), inline tables, dotted keys, multi-line strings, and hex, octal and binary numbers.
- Invalid TOML is reported with its line, for example a key set twice or a string without quotes.
- Dates and times stay as text in JSON, because JSON has no date type.
- JSON `null` can't be written as TOML (TOML has no null), so the converter says which key to fix.

## Questions
### Why is a big number shown in quotes?
Integers larger than JavaScript can hold exactly (above 9,007,199,254,740,991) are kept as text so no digits are lost.
