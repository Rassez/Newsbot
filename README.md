# Newsbot

A Discord bot that posts the latest Finnish news (Iltalehti, Yle, MTV) to your Discord channels.

Every few minutes the bot checks each news site's RSS feed. When there is a new article, it posts it to Discord as an embed with the title, description, image and the news site's logo.

## What you need

- [Node.js](https://nodejs.org/) 22.18 or newer (it runs TypeScript directly, no build step)
- A Discord webhook for each channel you want news in
  (Channel settings → Integrations → Webhooks → New Webhook → Copy Webhook URL)

## Setup

1. Install the packages:

   ```
   npm install
   ```

2. Copy `.env.example` to a new file called `.env` and paste in your webhook URLs:

   ```
   WEBHOOK_1=https://discord.com/api/webhooks/...
   ```

   Keep `.env` secret. Anyone with a webhook URL can post to your channel. It is already in `.gitignore`, so it will not be committed.

3. Start the bot:

   ```
   npm start
   ```

## Choosing which news goes where

Open `config.json`. Each webhook has a list of news feeds it gets:

```json
"webhooks": [
  { "name": "News channel", "urlEnv": "WEBHOOK_1", "feeds": ["Iltalehti", "Yle-Uutiset"] }
]
```

- `name`: any name you like. It is shown in the bot's log.
- `urlEnv`: the name of the line in `.env` that holds the webhook URL.
- `feeds`: the news feeds to post here. Use the exact names from the `feeds` list in `config.json`.

The same feed can go to many webhooks.

`refreshtime` is how often the bot checks for news, in minutes.

## Adding a new news feed

Add a new entry to the `feeds` list in `config.json`:

- `name`: the feed's name (use this in a webhook's `feeds` list)
- `rssUrl`: the RSS feed address
- `avatarUrl`: the logo shown as the bot's profile picture (PNG or JPG, Discord does not show SVG)
- `defaultImage`: the picture used when an article has no image
- `color`: the embed's side color, as a number (for example `16711680` is red)
- `rssOptions.fields`: where in the RSS item to find the title, link, image and so on

## Commands

| Command | What it does |
|---|---|
| `npm start` | Start the bot |
| `npm run dev` | Start the bot and restart it when you change the code |
| `npm run typecheck` | Check the code for type errors |
