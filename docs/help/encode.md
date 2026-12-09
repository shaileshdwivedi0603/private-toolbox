# Base64 & URL Encoder

## Steps
1. Choose the encoding: **Base64**, **Base64URL**, **URL** or **HTML entities**.
2. Paste text into **Input**.
3. Press **Encode ↓** or **Decode ↓**.
4. **↑ Use output as input** sends the result back up, to decode again or chain steps.

## Example
```try #input then #encode
héllo world & friends 👋
```

## Good to know
- Text is treated as UTF-8, so accents, Indian scripts and emoji survive the round trip.
- Base64URL is the variant used in JWTs and URLs: `-` and `_` instead of `+` and `/`, and no `=` padding.
- URL encoding turns spaces and symbols into `%20`-style codes, as needed in query strings.
- HTML entities make text safe to show inside HTML (`<` becomes `&lt;`).

## Questions
### Is Base64 encryption?
No. Anyone can decode it; it only makes binary data safe to send as text. Don't use it to hide passwords.
