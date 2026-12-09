# Password & Secret Generator

## Steps
1. Set the **Length** with the slider and tick the kinds of characters to use.
2. A password is made at once; press **New password** for another, and **Copy** to copy it.
3. The line below rates its strength and estimates how long it would take to guess.
4. For API keys and signing secrets, use **Secret key**: pick a size and a format (Hex, Base64 or Base64URL).

## Good to know
- Everything comes from your browser's cryptographic random number generator, and every character is picked without bias.
- Each chosen kind of character appears at least once.
- **Avoid look-alikes** leaves out characters that are easy to misread (I, l, 1, O, 0, o), which helps when a password is typed by hand.
- 20 characters from all four sets is about 130 bits of randomness, far beyond what can be guessed.
- Nothing is saved: once you leave the page, the passwords are gone. Store them in a password manager.

## Questions
### How long should a password be?
For anything important, at least 16 random characters, unique to each site. A password manager makes that easy.
### What size should an API secret be?
32 bytes (256 bits) suits signing keys (such as JWT HS256), session secrets and API tokens.
