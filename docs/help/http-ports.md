# HTTP Status Codes & Port Numbers

## Steps
1. Type into **Search**: a code (`504`), part of one (`5` lists every 5xx), a word (`timeout`, `rate limit`), a port (`6443`) or a service (`redis`).
2. Read what each status code means, and whether a client should retry it.
3. The ports table lists the protocol and the service that usually uses each port.

## Example
```try #q
gateway
```

## Good to know
- "Retry? Yes, with backoff" means retrying after a growing pause is safe, as for 429, 502, 503 and 504. Respect a `Retry-After` header when there is one.
- Non-standard codes you'll meet in practice are included, such as nginx's 499 and Cloudflare's 520-526.
- Port numbers are conventions, not rules: a service can run on any port.

## Questions
### What's the difference between 502 and 504?
502: the proxy or load balancer got a bad answer from the app behind it (often crashed or restarting). 504: it waited and got no answer in time.
