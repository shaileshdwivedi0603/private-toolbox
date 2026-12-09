// HTTP status codes and well-known ports, with short plain-English notes.
// retry: whether a client may safely try again (with backoff).

export const STATUS = [
  [100, "Continue", "The server got the headers; send the body."],
  [101, "Switching Protocols", "Upgrading the connection, for example to websockets."],
  [103, "Early Hints", "Preload these resources while the real response is prepared."],
  [200, "OK", "Success."],
  [201, "Created", "Success; a new resource was created (see the Location header)."],
  [202, "Accepted", "Accepted for processing later; not finished yet."],
  [203, "Non-Authoritative Information", "Success, but a proxy changed the response."],
  [204, "No Content", "Success, with no body."],
  [206, "Partial Content", "Part of a file, as asked for with a Range header (resumed downloads, video)."],
  [207, "Multi-Status", "Several results in one body (WebDAV)."],
  [301, "Moved Permanently", "Use the new address from now on. Browsers may change POST to GET."],
  [302, "Found", "Temporarily elsewhere. Browsers may change POST to GET."],
  [303, "See Other", "Fetch the result from another address with GET (after a form POST)."],
  [304, "Not Modified", "Your cached copy is still current."],
  [307, "Temporary Redirect", "Temporarily elsewhere; repeat the same method and body there."],
  [308, "Permanent Redirect", "Moved for good; repeat the same method and body there."],
  [400, "Bad Request", "The request is malformed (bad syntax, invalid JSON, missing fields)."],
  [401, "Unauthorized", "Not authenticated: log in or send valid credentials."],
  [403, "Forbidden", "Authenticated (or not needed), but not allowed."],
  [404, "Not Found", "Nothing at this address (or the server won't say it exists)."],
  [405, "Method Not Allowed", "This address doesn't accept this method (for example POST)."],
  [406, "Not Acceptable", "The server can't produce a format the Accept header allows."],
  [407, "Proxy Authentication Required", "Log in to the proxy first."],
  [408, "Request Timeout", "The client took too long to send the request.", true],
  [409, "Conflict", "Clashes with the current state (edit conflict, already exists)."],
  [410, "Gone", "Removed for good, with no forwarding address."],
  [411, "Length Required", "Send a Content-Length header."],
  [412, "Precondition Failed", "An If-Match / If-Unmodified-Since condition was false (someone else changed it)."],
  [413, "Content Too Large", "The body is bigger than the server accepts (upload limit)."],
  [414, "URI Too Long", "The address is too long, often a query string that should be a POST body."],
  [415, "Unsupported Media Type", "The server doesn't accept this Content-Type."],
  [416, "Range Not Satisfiable", "The requested byte range is outside the file."],
  [417, "Expectation Failed", "The server can't meet the Expect header."],
  [418, "I'm a teapot", "An April Fools' joke from 1998 (RFC 2324); some APIs use it for fun."],
  [421, "Misdirected Request", "Sent to a server that can't answer for this host (shared HTTP/2 connections)."],
  [422, "Unprocessable Content", "Well-formed, but the values fail validation."],
  [423, "Locked", "The resource is locked (WebDAV)."],
  [425, "Too Early", "The server won't risk processing a replayable early-data request.", true],
  [426, "Upgrade Required", "Switch protocol (for example to TLS or HTTP/2) and try again."],
  [428, "Precondition Required", "Send a conditional request (If-Match) to avoid lost updates."],
  [429, "Too Many Requests", "Rate limited: wait (see Retry-After) and try again.", true],
  [431, "Request Header Fields Too Large", "Headers are too big, often too many or too large cookies."],
  [451, "Unavailable For Legal Reasons", "Blocked for legal reasons (court order, censorship)."],
  [499, "Client Closed Request (nginx)", "Not standard: the client hung up before the server answered. Often a client timeout shorter than the server's work."],
  [500, "Internal Server Error", "The server failed unexpectedly. Check its logs.", true],
  [501, "Not Implemented", "The server doesn't support this method at all."],
  [502, "Bad Gateway", "A proxy or load balancer got an invalid response from the app behind it (crashed, restarting, wrong port).", true],
  [503, "Service Unavailable", "Overloaded or down for maintenance; may send Retry-After. Also: no healthy backends.", true],
  [504, "Gateway Timeout", "A proxy or load balancer gave up waiting for the app behind it.", true],
  [505, "HTTP Version Not Supported", "The server doesn't support this HTTP version."],
  [507, "Insufficient Storage", "The server is out of space to finish the request."],
  [508, "Loop Detected", "The server found an infinite loop while processing."],
  [511, "Network Authentication Required", "Log in to the network first (hotel or airport Wi-Fi portal)."],
  [520, "Unknown Error (Cloudflare)", "Not standard: the origin server returned something empty or unexpected.", true],
  [521, "Web Server Is Down (Cloudflare)", "Not standard: the origin refused the connection.", true],
  [522, "Connection Timed Out (Cloudflare)", "Not standard: couldn't connect to the origin in time.", true],
  [523, "Origin Is Unreachable (Cloudflare)", "Not standard: no route to the origin (DNS or network)."],
  [524, "A Timeout Occurred (Cloudflare)", "Not standard: connected, but the origin didn't answer within 100 seconds.", true],
  [525, "SSL Handshake Failed (Cloudflare)", "Not standard: TLS between Cloudflare and the origin failed."],
  [526, "Invalid SSL Certificate (Cloudflare)", "Not standard: the origin's certificate isn't valid."],
].map(([code, name, meaning, retry = false]) => ({ code, name, meaning, retry }));

export const CLASSES = {
  1: "Informational", 2: "Success", 3: "Redirection", 4: "Client error", 5: "Server error",
};

export const PORTS = [
  [20, "TCP", "FTP data"], [21, "TCP", "FTP control"], [22, "TCP", "SSH, SFTP, SCP"], [23, "TCP", "Telnet (unencrypted; avoid)"],
  [25, "TCP", "SMTP (server to server mail)"], [53, "TCP/UDP", "DNS"], [67, "UDP", "DHCP server"], [68, "UDP", "DHCP client"],
  [69, "UDP", "TFTP"], [80, "TCP", "HTTP"], [88, "TCP/UDP", "Kerberos"], [110, "TCP", "POP3"], [123, "UDP", "NTP (time)"],
  [135, "TCP", "Microsoft RPC"], [137, "UDP", "NetBIOS name"], [139, "TCP", "NetBIOS session (old SMB)"], [143, "TCP", "IMAP"],
  [161, "UDP", "SNMP"], [162, "UDP", "SNMP traps"], [179, "TCP", "BGP"], [389, "TCP/UDP", "LDAP"], [443, "TCP/UDP", "HTTPS (UDP for HTTP/3, QUIC)"],
  [445, "TCP", "SMB (Windows file sharing)"], [465, "TCP", "SMTP over TLS (submission)"], [500, "UDP", "IPsec IKE"], [514, "UDP", "Syslog"],
  [587, "TCP", "SMTP submission (mail clients)"], [636, "TCP", "LDAP over TLS"], [873, "TCP", "rsync"], [993, "TCP", "IMAP over TLS"],
  [995, "TCP", "POP3 over TLS"], [1194, "UDP", "OpenVPN"], [1433, "TCP", "Microsoft SQL Server"], [1521, "TCP", "Oracle database"],
  [1883, "TCP", "MQTT"], [2049, "TCP/UDP", "NFS"], [2181, "TCP", "ZooKeeper"], [2375, "TCP", "Docker API (unencrypted; never expose)"],
  [2376, "TCP", "Docker API over TLS"], [2379, "TCP", "etcd client"], [2380, "TCP", "etcd peers"], [3000, "TCP", "Grafana; Node.js dev servers"],
  [3306, "TCP", "MySQL / MariaDB"], [3389, "TCP/UDP", "Remote Desktop (RDP)"], [4317, "TCP", "OpenTelemetry OTLP (gRPC)"],
  [4318, "TCP", "OpenTelemetry OTLP (HTTP)"], [4789, "UDP", "VXLAN overlay networks"], [5000, "TCP", "Docker registry; Flask dev server"],
  [5044, "TCP", "Logstash Beats input"], [5060, "TCP/UDP", "SIP (VoIP)"], [5432, "TCP", "PostgreSQL"], [5601, "TCP", "Kibana"],
  [5672, "TCP", "RabbitMQ (AMQP)"], [5900, "TCP", "VNC"], [6379, "TCP", "Redis"], [6443, "TCP", "Kubernetes API server"],
  [8080, "TCP", "HTTP alternative; proxies and app servers"], [8443, "TCP", "HTTPS alternative"], [8086, "TCP", "InfluxDB"],
  [8200, "TCP", "HashiCorp Vault"], [8500, "TCP", "HashiCorp Consul"], [9000, "TCP", "SonarQube; MinIO; PHP-FPM"],
  [9090, "TCP", "Prometheus"], [9092, "TCP", "Kafka"], [9093, "TCP", "Prometheus Alertmanager"], [9100, "TCP", "Prometheus node exporter"],
  [9200, "TCP", "Elasticsearch / OpenSearch HTTP"], [9300, "TCP", "Elasticsearch node-to-node"], [9418, "TCP", "Git protocol"],
  [10250, "TCP", "Kubelet API"], [10256, "TCP", "kube-proxy health"], [11211, "TCP/UDP", "Memcached"], [15672, "TCP", "RabbitMQ management"],
  [27017, "TCP", "MongoDB"], [30000, "TCP/UDP", "Kubernetes NodePort range starts (30000-32767)"], [51820, "UDP", "WireGuard"],
].map(([port, protocol, service]) => ({ port, protocol, service }));

const words = (q) => q.toLowerCase().split(/\s+/).filter(Boolean);

/** Status codes matching a search: "5", "50", "504", "timeout", "rate limit". */
export function findStatus(query) {
  const q = query.trim();
  if (/^\d{1,3}$/.test(q)) return STATUS.filter((s) => String(s.code).startsWith(q));
  const w = words(q);
  return STATUS.filter((s) => w.every((x) => `${s.code} ${s.name} ${s.meaning} ${CLASSES[String(s.code)[0]]}`.toLowerCase().includes(x)));
}

export function findPorts(query) {
  const q = query.trim();
  if (/^\d{1,5}$/.test(q)) return PORTS.filter((p) => String(p.port).startsWith(q));
  const w = words(q);
  return PORTS.filter((p) => w.every((x) => `${p.port} ${p.protocol} ${p.service}`.toLowerCase().includes(x)));
}
