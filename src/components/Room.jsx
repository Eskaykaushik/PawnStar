import React from 'react'
import Board from './Board'
import VideoPanel from './VideoPanel'

function pieceLabel(color) {
  if (color === 'w') return 'White'
  if (color === 'b') return 'Black'
  if (color === 'both') return 'Local (both sides)'
  return 'Spectator'
}

export default function Room(props) {
  const {
    roomCode, name, players, myId, myColor, fen, game, moves, lastMove,
    orientation, setOrientation, onMove, onReset, onResign, onOfferDraw, onLeave,
    copyRoomCode, copyInviteLink, copied, status, result, connected, drawOffer, respondDraw,
    localStream, remoteStream, camOn, micOn, toggleCam, toggleMic, startCall, mediaError, supabaseConfigured
  } = props

  const me = players.find(p => p.id === myId)
  const white = players.find(p => p.color === 'w')
  const black = players.find(p => p.color === 'b')
  const turn = game.turn()
  const turnLabel = turn === 'w' ? "White's turn" : "Black's turn"
  const inCheck = game.inCheck()
  const isOver = game.isGameOver() || !!result

  return (
    <div className="room">
      <div className="room-topbar">
        <div className="room-topbar-left">
          <span className="room-label">Room:</span>
          <span className="room-code">{roomCode}</span>
          <button className="retro-btn small" onClick={copyRoomCode} title="Copy room code">
            {copied ? 'Copied!' : 'Copy code'}
          </button>
          <button className="retro-btn small" onClick={copyInviteLink} title="Copy invite link">
            Copy invite link
          </button>
        </div>
        <div className="room-topbar-right">
          <span className="you-are">You are: <strong>{name}</strong> {myColor ? <span className={`color-pill ${myColor}`}>({pieceLabel(myColor)})</span> : <span className="color-pill spec">(Spectator)</span>}</span>
          <button className="retro-btn small danger" onClick={onLeave}>Leave room</button>
        </div>
      </div>

      <div className="room-main">
        <div className="room-col board-col">
          <div className="panel board-panel">
            <div className="panel-header">
              <span className="panel-header-icon">♟</span> The Board
              <span className="header-right">
                <span className={`turn-badge ${turn === 'w' ? 'tw' : 'tb'}`}>{isOver ? 'Game over' : turnLabel}</span>
                {inCheck && !isOver && <span className="check-badge">CHECK!</span>}
              </span>
            </div>
            <div className="panel-inner board-panel-inner">
              <div className="board-meta">
                <div className="player-tag">
                  <span className="dot black-dot" /> {black ? black.name : 'Waiting for player...'}
                  {black?.id === myId && <span className="you-tag">(you)</span>}
                </div>
                <button className="retro-btn tiny" onClick={() => setOrientation(o => o === 'w' ? 'b' : 'w')} title="Flip board">Flip board</button>
              </div>

              <Board
                fen={fen}
                orientation={orientation}
                onMove={onMove}
                interactive={!isOver && (!!myColor || !supabaseConfigured)}
                myColor={supabaseConfigured ? myColor : null}
                lastMove={lastMove}
                inCheck={inCheck}
                turn={turn}
              />

              <div className="board-meta bottom">
                <div className="player-tag">
                  <span className="dot white-dot" /> {white ? white.name : 'Waiting for player...'}
                  {white?.id === myId && <span className="you-tag">(you)</span>}
                </div>
                <span className="move-count">{moves.length} move{moves.length === 1 ? '' : 's'}</span>
              </div>

              {result && (
                <div className="result-banner">
                  <span className="result-icon">★</span>
                  <span className="result-text">{result}</span>
                  <button className="retro-btn small" onClick={onReset}>New game</button>
                </div>
              )}

              {drawOffer && !result && (
                <div className="draw-offer-banner">
                  <span><strong>{drawOffer.fromName}</strong> offers a draw.</span>
                  <div className="draw-actions">
                    <button className="retro-btn small primary" onClick={() => respondDraw(true)}>Accept</button>
                    <button className="retro-btn small" onClick={() => respondDraw(false)}>Decline</button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="panel actions-panel">
            <div className="panel-header"><span className="panel-header-icon">⚙</span> Game actions</div>
            <div className="panel-inner actions-inner">
              <button className="retro-btn" onClick={onOfferDraw} disabled={isOver || players.length < 2}>Offer draw</button>
              <button className="retro-btn" onClick={onResign} disabled={isOver || !myColor}>Resign</button>
              <button className="retro-btn" onClick={onReset} disabled={players.length < 1}>New game</button>
            </div>
          </div>
        </div>

        <div className="room-col side-col">
          <VideoPanel
            localStream={localStream}
            remoteStream={remoteStream}
            camOn={camOn}
            micOn={micOn}
            toggleCam={toggleCam}
            toggleMic={toggleMic}
            startCall={startCall}
            mediaError={mediaError}
            name={name}
            opponentName={players.find(p => p.id !== myId)?.name}
            connected={connected}
          />

          <div className="panel moves-panel">
            <div className="panel-header"><span className="panel-header-icon">#</span> Move history</div>
            <div className="panel-inner moves-inner">
              {moves.length === 0 ? (
                <p className="empty-moves">No moves yet. Make the first move!</p>
              ) : (
                <ol className="moves-list">
                  {pairMoves(moves).map((row, i) => (
                    <li key={i} className="move-row">
                      <span className="move-num">{i + 1}.</span>
                      <span className="move-san">{row.white || ''}</span>
                      <span className="move-san">{row.black || ''}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <div className="panel players-panel">
            <div className="panel-header"><span className="panel-header-icon">☺</span> People in room</div>
            <div className="panel-inner">
              <ul className="people-list">
                {players.map(p => (
                  <li key={p.id} className="person">
                    <span className={`person-dot ${p.color === 'w' ? 'white-dot' : p.color === 'b' ? 'black-dot' : 'spec-dot'}`} />
                    <span className="person-name">{p.name}{p.id === myId ? ' (you)' : ''}</span>
                    <span className="person-role">{pieceLabel(p.color)}</span>
                  </li>
                ))}
                {players.length === 0 && <li className="person muted">Nobody here yet...</li>}
              </ul>
              {supabaseConfigured && players.length < 2 && (
                <p className="field-hint" style={{marginTop:'8px'}}>Share the room code to invite a friend. The first two people play; others can watch.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function pairMoves(moves) {
  const rows = []
  for (let i = 0; i < moves.length; i += 2) {
    rows.push({ white: moves[i]?.san, black: moves[i + 1]?.san })
  }
  return rows
}
