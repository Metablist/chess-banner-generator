# Chess Banner Generator

A free, client-side Chess.com banner creator. Built with vanilla HTML, CSS and JavaScript for GitHub Pages.

## Features

- Eight distinct Canvas-rendered design templates
- Chess.com PubAPI profile, rating and game-record lookup
- YouTube, Discord, X, Twitch and custom dimensions
- Live customization and full-resolution PNG downloads
- Local browser caching; no account, backend, API key or paid service

## Development

This is a static HTML/CSS/JavaScript project. GitHub Pages deploys the repository root using the workflow in `.github/workflows/pages.yml`.

Chess.com statistics are public data and may be absent for players who have not played a given time control. The PubAPI refreshes its cached data periodically and may rate-limit parallel requests; this app makes requests sequentially and caches results locally.

The project is independent and is not affiliated with Chess.com.

## Credits

- Project owner and maintainer: [@Metablist](https://github.com/Metablist)
- AI-assisted implementation and code contributions: ChatGPT by OpenAI
