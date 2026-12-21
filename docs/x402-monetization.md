# Optional x402 Metered Billing Gateway

`osv-audit-hub` remains **free and self-hostable** at its core. For operators who want to monetize high-volume or commercial API traffic without building merchant billing from scratch, you can front the live Worker with [`x402-meter-gateway`](https://github.com/TheMoonlightLabs/x402-meter-gateway).

## How It Works
1. **Unpaid requests** to the gateway return `HTTP 402 Payment Required` with an `x402` Base USDC (`eip155:8453`) payment challenge.
2. **Paid requests** include an `X-PAYMENT` header (EIP-3009 USDC authorization) or an owner-configured Stripe metered API key, and are proxied to `https://an-kai-osv-audit.moonlightlabs.workers.dev`.
3. **SSRF protection** is enforced at the gateway so only public `https://` upstreams are reachable.

## Live Smoke Test
```bash
curl -i "https://an-sable-x402-gateway.moonlightlabs.workers.dev/v1/meter/proxy?target=https://an-kai-osv-audit.moonlightlabs.workers.dev/health&price_usdc=0.002"
```
Expected response: `HTTP/2 402` with JSON `accepts` payload for `0.002` USDC on Base.

## Owner Configuration
Edit `config/x402-gateway.json` and set `owner_settlement.x402_pay_to` to your Base EVM wallet address (no merchant KYC required), or wire your `STRIPE_SECRET_KEY` on a self-hosted gateway deployment for fiat metered billing.
