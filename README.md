# PawnStar

PawnStar is a lightweight, free multiplayer chess web app with a nostalgic Windows 95 vibe. Create a private room, share the code, and play chess with a friend over live video.

## Features

- Create / join private rooms with a shareable room code
- Guest usernames (no registration)
- Fully functional multiplayer chess (legal moves, check/checkmate/stalemate)
- Live move synchronization via Supabase Realtime
- Peer-to-peer video + audio calling via WebRTC (camera/mic toggles)
- Move history, draw offers, resign, new game
- Responsive layout for desktop and mobile
- Retro 1990s Windows aesthetic (plain CSS, no UI frameworks)

## Tech stack

- **React + Vite** (frontend)
- **Plain CSS** (no Tailwind/UI libs)
- **chess.js** (rules/validation)
- **Supabase Realtime** (room presence + game/signaling messages, free tier)
- **WebRTC** (peer-to-peer video/audio)

## Project structure

```text
PawnStar/
  index.html
  package.json
  vite.config.js
  .env.example
  src/
    main.jsx
    App.jsx
    styles.css
    lib/
      supabase.js      # Supabase client (optional)
      names.js         # guest name / room code helpers
    components/
      Lobby.jsx        # create/join screen
      Room.jsx         # room layout
      Board.jsx        # chessboard UI + move selection
      VideoPanel.jsx   # local/remote video + controls
```

## Setup

### 1) Install dependencies

```bash
npm install
```

### 2) Configure Supabase (for online multiplayer)

1. Create a free project at https://supabase.com
2. In the Supabase dashboard, no database tables are required (this app uses Realtime Broadcast + Presence).
3. Copy your project URL and anon key.
4. Create a `.env` file in the project root:

```bash
cp .env.example .env
```

Then set:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

> If Supabase is not configured, the app runs in **local mode** (single-browser board) so you can still try the UI.

### 3) Run locally

```bash
npm run dev
```

Open the URL shown by Vite (usually `http://localhost:5173`).

## How to play with a friend

1. Player 1 clicks **Create a room**, then shares the room code (or invite link).
2. Player 2 enters the code and clicks **Join room**.
3. Both players click **Start camera** to enable video/audio.
4. Play chess! Moves sync in real time.

Notes:
- The first two people in a room are assigned White/Black. Extra joiners are spectators (can watch the board).
- WebRTC is peer-to-peer; some restrictive networks may block direct connections (a TURN server would be needed for those cases, but TURN services are usually paid).

## Build

```bash
npm run build
npm run preview
```

## Free-tier / no-cost notes

- Supabase Realtime free tier is used for room sync/signaling.
- WebRTC uses public STUN servers (Google/Twilio STUN) for connectivity.
- No paid APIs, no server to host beyond static frontend hosting.

## License

MIT (do whatever, just be kind)
