import React, { useState } from 'react'

export default function Lobby({ name, setName, roomCode, setRoomCode, onCreate, onJoin, error, supabaseConfigured }) {
  const [joinCode, setJoinCode] = useState(roomCode || '')

  return (
    <div className="lobby">
      <div className="lobby-left">
        <div className="hero-panel panel">
          <div className="panel-inner hero-inner">
            <div className="hero-art" aria-hidden="true">
              <pre className="ascii-art">{`
    .::.
  _::_::_
 (_'_'_'_)
   /   \\
  /_____\\      P A W N S T A R
  | o_o |      ~~~~~~~~~~~~~~~
  |  ^  |    "a little chess club
  | '-' |     on your computer"
 /|=====|\\
/ |     | \\
  '-----'
   |   |
  _|   |_
              `}</pre>
              <div className="clipart-row">
                <span className="clip-piece">♔</span>
                <span className="clip-piece dark">♛</span>
                <span className="clip-piece">♞</span>
                <span className="clip-piece dark">♜</span>
                <span className="clip-piece">♟</span>
              </div>
            </div>
            <div className="hero-copy">
              <p className="eyebrow">Welcome to</p>
              <h1 className="hero-title">PawnStar</h1>
              <p className="hero-tag">Chess, like it's 1995. <br/>Now with friends on the internet.</p>
              <ul className="feature-list">
                <li><span className="bullet">♟</span> make a private room</li>
                <li><span className="bullet">☎</span> video call your opponent</li>
                <li><span className="bullet">⌨</span> no sign-up, just a name</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="panel note-panel">
          <div className="panel-header"><span className="panel-header-icon">ℹ</span> A friendly note</div>
          <div className="panel-inner note-inner">
            {supabaseConfigured ? (
              <p>You're in <strong>online mode</strong>. Rooms are live &amp; shareable. Grab a friend and a room code.</p>
            ) : (
              <p><strong>Local mode:</strong> Supabase keys aren't set up yet, so online rooms won't sync.
              You can still try the board locally. See <code>README.md</code> to enable multiplayer.</p>
            )}
          </div>
        </div>
      </div>

      <div className="lobby-right">
        <div className="panel">
          <div className="panel-header"><span className="panel-header-icon">★</span> Who are you?</div>
          <div className="panel-inner">
            <label className="field-label" htmlFor="name">Your guest name</label>
            <input
              id="name"
              className="retro-input"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={24}
              placeholder="e.g. BraveKnight42"
            />
            <p className="field-hint">This is what your friend will see. No account needed.</p>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header"><span className="panel-header-icon">♞</span> Start a new game</div>
          <div className="panel-inner">
            <p className="panel-text">Create a fresh room and get a code to share.</p>
            <button className="retro-btn primary" onClick={() => onCreate(name)}>
              <span className="btn-icon">✦</span> Create a room
            </button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header"><span className="panel-header-icon">→</span> Join a friend's room</div>
          <div className="panel-inner">
            <label className="field-label" htmlFor="code">Room code</label>
            <div className="join-row">
              <input
                id="code"
                className="retro-input code-input"
                value={joinCode}
                onChange={e => setJoinCode(e.target.value.toUpperCase())}
                maxLength={8}
                placeholder="ABCDE"
                onKeyDown={e => { if (e.key === 'Enter') onJoin(joinCode, name) }}
              />
              <button className="retro-btn" onClick={() => onJoin(joinCode, name)}>
                Join room
              </button>
            </div>
            <p className="field-hint">Ask your friend for the 5-letter code.</p>
          </div>
        </div>

        {error && <div className="error-banner" role="alert"><span className="error-x">✕</span> {error}</div>}
      </div>
    </div>
  )
}
