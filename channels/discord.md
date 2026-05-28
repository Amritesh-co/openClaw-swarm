# Discord Channel Setup

## Steps
1. Go to https://discord.com/developers/applications → New Application
2. Bot section → Add Bot → copy token
3. Enable: Message Content Intent, Server Members Intent
4. Invite bot to your server with proper permissions
5. Run: `openclaw channels add discord`
6. Paste bot token when prompted

## Binding the Commander Agent
```bash
openclaw agents bind --agent commander --channel discord --chat-id YOUR_CHANNEL_ID
```

## Usage
@ mention your bot or DM it in Discord → Commander routes to swarm.
