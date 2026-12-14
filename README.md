# PokéPrismm

[Explore the live gallery](https://pokeprismm.vercel.app)

Find a Pokémon by name, Pokédex number, or type. Switch between Hex, Lines, and Cubes without losing your place. Open a card to tilt it, flip it, and save it as a PNG.

[![Charizard Gmax holographic card in the light-theme Pokémon gallery](docs/gallery.png)](https://pokeprismm.vercel.app)

## Run locally

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Built with React, Vite, Three.js, and [PokéAPI](https://pokeapi.co/), with help from [Codex](https://openai.com/codex/).

Unofficial fan project. Pokémon and its artwork belong to their respective owners.


## Sound and credits

Overworld modern loop by F_kaiba / Zuki_desu plays at 12% volume after interaction. The Sound button controls music and effects. Cards lower music to 5%. Preferences are saved locally.

[Track and artist](https://opengameart.org/content/overworld-modern-loop) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Privacy and terms](public/policies.html)

## Manual Vercel setup

Import [PokePrismm-web](https://github.com/erictrilliongame/PokePrismm-web) in [Vercel](https://vercel.com/new). Choose Vite, repository root, Node.js 24, install command `npm ci`, build command `npm run build`, and output directory `dist`. No environment variables are required.

Assign `pokeprismm.vercel.app` in Domains. If it belongs to your older project, move that domain to this project. Git integration can deploy future pushes to `main` automatically.