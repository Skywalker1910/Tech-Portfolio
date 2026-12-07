# Enrolling an administrator device

The admin hostname requires mutual TLS. Each approved computer needs a distinct client certificate issued by your private device CA. Generate the private key on the device using a hardware-backed, non-exportable key store (for example a Windows TPM). A certificate issued to an exportable key can be copied to another computer.

1. Obtain the SHA-256 fingerprint of each approved leaf certificate. For a PEM certificate use `openssl x509 -in device.pem -noout -fingerprint -sha256`. Remove the colons and use lowercase hex. Keep private keys on the devices.
2. Set `ADMIN_DEVICE_FINGERPRINTS` in Amplify to the comma-separated fingerprints. Set `ADMIN_KEY` and a separate randomly generated `ADMIN_GATEWAY_SECRET` (at least 32 random bytes encoded as hex). Set `ADMIN_ORIGIN` to the full HTTPS admin origin without a trailing slash.
3. Run Caddy on a dedicated HTTPS hostname with the supplied [gateway configuration](../deploy/admin/Caddyfile). Set `ADMIN_HOST`, `PORTFOLIO_HOST`, `ADMIN_DEVICE_CA_FILE` and the matching gateway secret. Point DNS for the admin hostname at that gateway. Keep the gateway secret out of browser configuration and logs.
4. Ensure requests reaching SSR carry the gateway headers and session cookie. Disable CDN caching for admin HTML, private APIs and authenticated contact reads. Grant the SSR role GetItem, PutItem, DeleteItem and UpdateItem on the existing portfolio table. Enable its expiresAt TTL. Expiry is also enforced on every session read.
5. Before switching production access, check that direct access to the portfolio admin URL is denied, a device without the certificate cannot open the gateway, and an enrolled device can sign in and sign out. Removing a fingerprint and applying the updated runtime configuration revokes that device's sessions. Keep a second enrolled device for recovery.

The login quota allows five submissions per device per fixed 15-minute window. Public chat reserves at most 200 requests per UTC day and contact intake permits 30 validated submissions per UTC hour across the deployment. These are request ceilings. Provider charges vary with model usage.
