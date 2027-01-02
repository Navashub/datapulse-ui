# DataPulse AI: web app

The frontend for [DataPulse AI](https://github.com/Navashub/datapulse-ai). Upload a document, ask about it in plain English, and get a short answer with the exact passages it came from.

**Live:** https://datapulse-ui.netlify.app

![The app answering a question, with its sources alongside](src/assets/app-wide.webp)

*The app with sample documents and a sample answer.*

## What it does

- Landing page at `/` with a scripted example, and the app at `/app`
- Upload `.txt`, `.md` and `.pdf` files up to 10 MB, with live progress
- Answers that stream in, with numbered citations that open the original passage
- Ask one document, several, or the whole library
- Question history and usage insights

Built with React 19, TypeScript, Vite and CSS Modules.

## Run it locally

You need Node.js 22.

```bash
git clone https://github.com/Navashub/datapulse-ui.git
cd datapulse-ui
npm install
cp .env.example .env.local   # points the app at http://localhost:8000
npm run dev
```

Open http://localhost:5173. Start the API first by following the [backend README](https://github.com/Navashub/datapulse-ai#setup).

**Without `.env.local`, the app talks to the production API**, so uploads and questions are real. To switch API for one visit, add `?api=http://localhost:8000` to the page address.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm test` | Run the tests (no API needed) |
| `npm run typecheck` | Check types |
| `npm run build` | Check types and build to `dist/` |
| `npm run preview` | Serve the built site |

## Where things are

```
src/
├── Root.tsx             # Picks the landing page or the app
├── App.tsx              # The app: library, chat and sources
├── api/                 # API client, streaming and response types
├── components/
│   ├── landing/         # Landing page and the lease example
│   ├── chat/            # Questions, answers, citations, sources
│   ├── documents/       # Document library
│   ├── upload/          # Drop zone and progress
│   ├── insights/        # Usage and history
│   ├── layout/          # Sidebar and API status
│   └── ui/              # Logo and notifications
├── hooks/               # Chat, documents, uploads, routing
└── styles/global.css    # Colours and other design tokens
public/og.png            # Image shown when the site is shared
```

## Privacy

There are no accounts. The browser creates a random id, keeps it in `localStorage`, and sends it to the API as `X-Client-Id`. It works like a password for that browser's library, so never log it or put it in a URL. Keeping visitors apart is the API's job, so the deployed API must support it.

## Deployment

Netlify builds with `npm run build` and serves `dist/`, as set in [netlify.toml](netlify.toml). Set `VITE_API_URL` there to use an API other than production.

Deploy API changes before the frontend changes that need them. If the site moves to another domain, update the `og:` addresses in [index.html](index.html).
