# Security Headers Checker

## Steps
1. Get your site's response headers: run `curl -sI https://your-site.example` in a terminal, or open the browser's developer tools (F12), the **Network** tab, click the page, and copy its **Response Headers**.
2. Paste them into **Response headers**. They're checked as you paste (or press **Check headers**).
3. Read the grade and the table: what to fix, what to improve, and what's already good.
4. Copy the **Suggested headers** as plain headers, or as nginx or Apache configuration.

## Example
```try #input then #check
HTTP/2 200
content-type: text/html
strict-transport-security: max-age=31536000; includeSubDomains
x-content-type-options: nosniff
x-frame-options: DENY
server: nginx/1.18.0
```

## Good to know
- This page never contacts your site: it only reads what you paste.
- With `curl -sIL`, which follows redirects, only the final response is checked.
- Checks: Content-Security-Policy, HSTS, clickjacking protection, nosniff, Referrer-Policy, Permissions-Policy, Cross-Origin-Opener-Policy, cookie flags, CORS, version leaks and outdated headers.
- Test a new Content-Security-Policy as `Content-Security-Policy-Report-Only` first, to see what it would block before it blocks anything.

## Questions
### My grade is low but the site works. Should I worry?
The headers are defences that limit the damage if something else goes wrong. Start with the ones marked **Fix**.
