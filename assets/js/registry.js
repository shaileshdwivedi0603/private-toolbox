// Site settings and the list of tools. Adding a tool = one entry here,
// plus tools/<slug>/index.html and assets/js/tools/<slug>.js.

export const SITE = {
  name: "The Offgrid Toolbox",
  tagline: "Free developer and everyday tools that run entirely in your browser. Your data stays off the grid.",
  author: "Shailesh Dwivedi",
  authorUrl: "https://d3grzrpp7aqb1x.cloudfront.net",
  sourceUrl: "https://github.com/shaileshdwivedi0603/private-toolbox",
};

export const CATEGORIES = [
  ["data", "Data & formats"],
  ["sre", "SRE & DevOps"],
  ["encode", "Encoding & security"],
  ["files", "PDF & images"],
];

// Shown first on the home page, in this order
export const POPULAR = ["json", "pdf", "image", "cron", "qr", "jwt"];

export const TOOLS = [
  { slug: "json", category: "data", icon: "🧾", name: "JSON Formatter & Converter",
    description: "Format, validate and minify JSON, and convert JSON ↔ YAML.",
    keywords: "json yaml yml pretty print beautify validate minify convert" },
  { slug: "diff", category: "data", icon: "🔀", name: "Text Diff",
    description: "Compare two texts line by line and see what was added or removed.",
    keywords: "diff compare text lines changes merge" },
  { slug: "regex", category: "data", icon: "🔍", name: "Regex Tester",
    description: "Test a regular expression, highlight matches and see capture groups.",
    keywords: "regex regexp regular expression match pattern test" },

  { slug: "cron", category: "sre", icon: "⏰", name: "Cron Generator & Explainer",
    description: "Build a cron expression, read it in plain English and see the next run times.",
    keywords: "cron crontab schedule expression job next run explain generate" },
  { slug: "timestamp", category: "sre", icon: "🕒", name: "Timestamp Converter",
    description: "Convert Unix timestamps and dates across time zones.",
    keywords: "unix epoch timestamp date time zone utc iso convert" },
  { slug: "cidr", category: "sre", icon: "🌐", name: "CIDR / Subnet Calculator",
    description: "Network, broadcast, mask and host range for an IPv4 CIDR block.",
    keywords: "cidr subnet ip ipv4 network mask netmask calculator range" },
  { slug: "slo", category: "sre", icon: "📈", name: "SLO & Error Budget Calculator",
    description: "Turn an availability target into allowed downtime, and track the error budget.",
    keywords: "slo sla availability uptime nines error budget downtime" },

  { slug: "jwt", category: "encode", icon: "🔑", name: "JWT Decoder",
    description: "Decode a JSON Web Token's header and claims, with expiry checks.",
    keywords: "jwt token decode json web token claims bearer" },
  { slug: "encode", category: "encode", icon: "🔤", name: "Base64 & URL Encoder",
    description: "Encode and decode Base64, Base64URL, URL and HTML entities.",
    keywords: "base64 base64url url encode decode html entities escape" },
  { slug: "hash", category: "encode", icon: "🧮", name: "Hash Generator",
    description: "SHA-1, SHA-256, SHA-384 and SHA-512 of text or a file.",
    keywords: "hash sha sha256 sha1 sha512 checksum digest file" },

  { slug: "pdf", category: "files", icon: "📄", name: "PDF Merge & Split",
    description: "Combine PDFs, or extract and split pages.",
    keywords: "pdf merge combine split extract pages join" },
  { slug: "image", category: "files", icon: "🖼️", name: "Image Compressor & Converter",
    description: "Resize, compress and convert images to JPEG, PNG or WebP.",
    keywords: "image compress resize convert jpg jpeg png webp photo" },
  { slug: "msg", category: "files", icon: "📧", name: "Email to PDF (MSG & EML)",
    description: "Save an Outlook .msg or a .eml email (Gmail, Thunderbird, Apple Mail) as a PDF and extract its attachments. Remote images never load.",
    keywords: "msg outlook email mail eml gmail thunderbird apple mime rfc822 pdf convert print save attachments" },
  { slug: "qr", category: "files", icon: "🔳", name: "QR Code Generator",
    description: "Make a QR code for a link or text and download it as PNG or SVG.",
    keywords: "qr qrcode code generator link url" },
];
