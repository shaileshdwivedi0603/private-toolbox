# CIDR / Subnet Calculator

## Steps
1. Type an IPv4 block such as `10.0.0.0/16` into **CIDR block**. An address with a mask (`10.20.30.40 255.255.240.0`) or a single address also works.
2. Read the network and broadcast addresses, subnet mask, wildcard, first and last usable host, and how many addresses it holds.
3. Under **Is an address in this block?**, type an address to check whether it's inside.

## Example
```try #input
192.168.10.77/26
```

## Good to know
- A `/31` has 2 usable addresses (point-to-point links) and a `/32` is a single host.
- If you type an address that isn't the start of the block (like `192.168.10.77/26`), it shows the real network it belongs to.
- The type line says whether the block is private (RFC 1918), public, loopback, link-local and so on.
- IPv6 isn't supported yet.

## Questions
### How many hosts fit in a /24?
256 addresses, of which 254 are usable: the first is the network address and the last is the broadcast address.
### What's a wildcard mask?
The inverse of the subnet mask, used by Cisco access lists and some firewalls.
