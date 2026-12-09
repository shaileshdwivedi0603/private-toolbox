# Hash Generator

## Steps
1. Type text into **Text**, or drop a file onto the box (or click it) to hash the file instead.
2. Read its SHA-1, SHA-256, SHA-384 and SHA-512 hashes. Copy the one you need.
3. To check a download, paste its published checksum under **Verify a checksum**: the page says which hash it matches, or that it doesn't match.

## Example
```try #text
hello world
```

## Good to know
- Files of any size are hashed on your device with the browser's built-in Web Crypto; they're never uploaded.
- Upper and lower case checksums are treated the same.
- SHA-1 is shown for checking old checksums, but it's no longer safe against deliberate tampering. Prefer SHA-256.
- MD5 isn't offered, because it's broken for security uses.

## Questions
### Can I hash a password with this?
Plain SHA hashes are too fast for storing passwords; servers should use bcrypt, scrypt or Argon2. This tool is for checksums and fingerprints.
