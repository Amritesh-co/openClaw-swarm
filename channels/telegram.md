# Telegram Channel Setup

## Steps
1. Open Telegram → search `@BotFather`
2. Send `/newbot` → follow prompts → copy the bot token
3. Run: `openclaw channels add telegram`
4. Paste token when prompted
5. Start a chat with your bot
6. Run: `openclaw pairing approve telegram [PAIRING_CODE]`

## Binding the Commander Agent
```bash
openclaw agents bind --agent commander --channel telegram --chat-id YOUR_CHAT_ID
```

## Usage
Send any message to your Telegram bot → Commander receives it → delegates to swarm.
