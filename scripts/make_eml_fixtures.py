"""Writes sample .eml emails for the Email → PDF tests into tests/fixtures/eml.js
(as base64, because the test page itself can't fetch: its policy blocks network
requests too).

The emails are built with Python's own email library, the way a mail program
writes them, so the tests check our reader against an independent MIME writer.
Boundaries are fixed so the output is the same on every run.

Usage (from the project root):  python scripts/make_eml_fixtures.py
"""
import base64
import json
import struct
import zlib
from email import policy
from email.headerregistry import Address
from email.message import EmailMessage
from email.mime.text import MIMEText
from email.header import Header
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "tests" / "fixtures" / "eml.js"
DATE = "Mon, 07 Dec 2026 09:30:00 +0000"


def png(width, height, rgb):
    """A small solid-colour PNG."""
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    rows = b"".join(b"\0" + bytes(rgb) * width for _ in range(height))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


def fix_boundaries(message, name):
    for n, part in enumerate(p for p in message.walk() if p.is_multipart()):
        part.set_boundary(f"=={name}-{n}==")


def newsletter():
    """multipart/mixed > related > alternative (text + HTML), an inline image,
    a PDF with a non-English name, and an attached email."""
    m = EmailMessage(policy=policy.SMTP)
    m["Subject"] = "Café ☕ menu, 日本語 and more"
    m["From"] = Address("Zoë, Smith", addr_spec="zoe@example.com")
    m["To"] = [Address("Ada Lovelace", addr_spec="ada@example.com"), Address(addr_spec="bob@example.org")]
    m["Cc"] = "Team: carol@example.net;"
    m["Date"] = DATE
    m["Message-ID"] = "<newsletter-1@example.com>"
    m.set_content("Hello Ada,\n\nToday's special: crème brûlée for 5 €.\n")
    m.add_alternative(
        '<html><body><h2 class="greeting">Hello Ada,</h2>'
        "<p>Today's special: crème brûlée for 5 €.</p>"
        '<p><img id="logo" src="cid:logo@offgrid" alt="logo"></p>'
        '<p><img src="https://tracker.example/open.gif" width="1" height="1"></p>'
        "</body></html>", subtype="html", cte="base64")
    m.get_payload()[1].add_related(png(24, 16, (31, 111, 235)), "image", "png", cid="<logo@offgrid>", filename="logo.png")
    m.add_attachment(b"%PDF-1.4\n% sample\n", maintype="application", subtype="pdf", filename="Résumé 2026.pdf")

    inner = EmailMessage(policy=policy.SMTP)
    inner["Subject"] = "Original booking"
    inner["From"] = "bookings@example.com"
    inner["Date"] = DATE
    inner.set_content("Table for two at 7pm.\n")
    m.add_attachment(inner)
    fix_boundaries(m, "news")
    return m.as_bytes()


def japanese():
    """Legacy Japanese mail: ISO-2022-JP subject, name and body (7-bit)."""
    m = MIMEText("こんにちは、世界。\n会議は午後3時です。\n", "plain", "iso-2022-jp")
    m["Subject"] = Header("会議のお知らせ", "iso-2022-jp").encode()
    m["From"] = f'{Header("山田 太郎", "iso-2022-jp").encode()} <yamada@example.jp>'
    m["To"] = "team@example.jp"
    m["Date"] = DATE
    return m.as_bytes(policy=policy.SMTP)


def main():
    fixtures = {"newsletter.eml": newsletter(), "japanese.eml": japanese()}
    lines = ["// Sample .eml emails written by Python's email library (scripts/make_eml_fixtures.py).",
             "export const EML_FIXTURES = {"]
    for name, data in fixtures.items():
        lines.append(f"  {json.dumps(name)}: {json.dumps(base64.b64encode(data).decode())},")
        print(f"{name}: {len(data):,} bytes")
    lines.append("};")
    OUT.write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
