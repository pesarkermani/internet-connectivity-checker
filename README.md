# Internet Connectivity Checker

A lightweight browser extension (Manifest V3) that checks your internet connection status, shows your public IP address, and measures an approximate ping — right from the toolbar popup.

## Features

- Online/offline status with a green/red indicator
- Public IP address (via ipify)
- Approximate ping (HTTP round-trip time, min + average of 3 attempts)
- Verified against multiple endpoints (Google, Cloudflare, ipify) — if one is blocked, the others still confirm connectivity
- Auto-refresh every 30 seconds while online; 5-second retry countdown while offline
- Request timeouts, so a stalled connection never freezes the popup
- No background worker, no data collection, no account needed

## Install

- **Microsoft Edge:** [Internet Connectivity Checker on Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/internet-connectivity-che/hiphbfnkgifjkajdlbiikgajnfhpldjk)
- **Load unpacked (Chrome / Edge):** download the [latest release](../../releases/latest), extract it, open `chrome://extensions` (or `edge://extensions`), enable Developer mode, and choose "Load unpacked".

## Permissions

The extension requests no browser permissions. It only contacts three public endpoints to check connectivity: `google.com/generate_204`, `cp.cloudflare.com/generate_204`, and `api.ipify.org`.

## License

MIT — see LICENSE.
