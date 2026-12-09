# JWT Decoder

## Steps
1. Paste a JSON Web Token into **Token** (a leading `Bearer ` is fine).
2. Read the decoded header and payload (the claims).
3. The status line says whether the token has expired, and when it was issued and expires, in your local time.

## Example
A sample token (not a real credential):
```try #token
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0IiwibmFtZSI6IkFzaGEiLCJyb2xlIjoiYWRtaW4iLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MTcwMDAwMzYwMH0.c2lnbmF0dXJl
```

## Good to know
- Decoding isn't verifying: anyone can read a JWT, and this tool doesn't check the signature. Your server must verify it with the right key.
- Tokens are credentials. Decoding happens on this page only, and there's no share link, so a token can't leak from here. Still avoid pasting live production tokens anywhere you don't need to.
- Encrypted tokens (JWE, five parts) can't be read without the key, and the page says so.

## Questions
### What do iat, exp and nbf mean?
Issued at, expires at and not valid before, as Unix timestamps. The [Timestamp Converter](tool:timestamp) shows them as dates.
