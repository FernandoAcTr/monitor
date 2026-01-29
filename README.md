
# Service Monitor

This project is a simple service monitor that checks the status of HTTP/HTTPS endpoints or host availability via ping. It can send notifications to a Discord channel when a service goes down or recovers.

## Requirements
- [Deno](https://deno.com/) installed (v1.30+)
- Internet access to monitor external services

## Installation
1. Clone this repository or download the files.
2. Make sure you have Deno installed.

## Configuration
Edit the `servers.json` file to define the services to monitor. Example:

```
[
  {
    "name": "My API",
    "url": "http://localhost:3000/health",
    "interval": 10,
    "lostInterval": 2,
    "failThreshold": 3,
    "strategy": "http",
    "webhook": "https://discord.com/api/webhooks/xxxx"
  },
  {
    "name": "Google",
    "url": "google.com",
    "interval": 3,
    "lostInterval": 1,
    "failThreshold": 3,
    "strategy": "ping"
  }
]
```

- `name`: Service name.
- `url`: URL or hostname to monitor.
- `interval`: Interval (seconds) between checks when the service is up.
- `lostInterval`: Interval (seconds) between checks when the service is down.
- `failThreshold`: Number of consecutive failures before marking the service as down.
- `strategy`: "http", "https", or "ping".
- `webhook`: (optional) Discord webhook URL for notifications.

## Usage

Run the monitor with:

```
deno run --allow-net --allow-read --allow-run main.ts
```

- `--allow-net`: Allows network requests.
- `--allow-read`: Allows reading local files (like `servers.json`).
- `--allow-run`: Allows running system commands (needed for the `ping` strategy).

## Notifications
If you configure a Discord webhook, you will receive alerts when a service goes down or recovers.

## License
MIT
