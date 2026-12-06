import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import { supabase, supabaseConfigured } from './lib/supabase'
import { makeGuestName, makeRoomCode } from './lib/names'
import Lobby from './components/Lobby'
import Room from './components/Room'

const INITIAL_FEN = new Chess().fen()

function parseHash() {
  const raw = window.location.hash.replace(/^#/, '')
  const params = new URLSearchParams(raw)
  return {
    room: (params.get('room') || '').toUpperCase().trim(),
    name: params.get('name') || '',
  }
}

function setHashRoom(room, name) {
  const p = new URLSearchParams()
  if (room) p.set('room', room)
  if (name) p.set('name', name)
  const next = p.toString()
  window.location.hash = next
}

function randomId() {
  return Math.random().toString(36).slice(2, 10)
}

export default function App() {
  const initial = parseHash()
  const [screen, setScreen] = useState(initial.room ? 'room' : 'lobby')
  const [roomCode, setRoomCode] = useState(initial.room)
  const [name, setName] = useState(initial.name || makeGuestName())
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const [players, setPlayers] = useState([]) // {id,name,color}
  const [myId] = useState(() => randomId())
  const [game, setGame] = useState(() => new Chess())
  const [fen, setFen] = useState(INITIAL_FEN)
  const [moves, setMoves] = useState([])
  const [lastMove, setLastMove] = useState(null)
  const [orientation, setOrientation] = useState('w')
  const [drawOffer, setDrawOffer] = useState(null) // {fromName}
  const [result, setResult] = useState('')
  const [copied, setCopied] = useState(false)

  // media
  const [localStream, setLocalStream] = useState(null)
  const [remoteStream, setRemoteStream] = useState(null)
  const [camOn, setCamOn] = useState(true)
  const [micOn, setMicOn] = useState(true)
  const [mediaError, setMediaError] = useState('')

  const channelRef = useRef(null)
  const pcRef = useRef(null)
  const localStreamRef = useRef(null)
  const playersRef = useRef([])
  const pendingCandidatesRef = useRef([])
  const roomRef = useRef(roomCode)
  const nameRef = useRef(name)

  useEffect(() => { roomRef.current = roomCode }, [roomCode])
  useEffect(() => { nameRef.current = name }, [name])
  useEffect(() => { playersRef.current = players }, [players])

  const myPlayer = useMemo(() => players.find(p => p.id === myId) || null, [players, myId])
  const myColor = supabaseConfigured ? (myPlayer?.color || null) : 'both'
  const opponent = useMemo(() => players.find(p => p.id !== myId) || null, [players, myId])

  const syncHash = useCallback((room, nm) => {
    setHashRoom(room, nm)
  }, [])

  const cleanupMedia = useCallback(() => {
    if (pcRef.current) {
      try { pcRef.current.ontrack = null; pcRef.current.onicecandidate = null; pcRef.current.close() } catch {}
      pcRef.current = null
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop())
      localStreamRef.current = null
    }
    setLocalStream(null)
    setRemoteStream(null)
    setCamOn(true)
    setMicOn(true)
    pendingCandidatesRef.current = []
  }, [])

  const cleanupChannel = useCallback(async () => {
    const ch = channelRef.current
    channelRef.current = null
    if (ch) {
      try { await ch.untrack() } catch {}
      try { await supabase?.removeChannel(ch) } catch {}
    }
    setConnected(false)
  }, [])

  const leaveRoom = useCallback(async () => {
    await cleanupChannel()
    cleanupMedia()
    setPlayers([])
    setGame(new Chess())
    setFen(INITIAL_FEN)
    setMoves([])
    setLastMove(null)
    setResult('')
    setDrawOffer(null)
    setError('')
    setStatus('')
    setScreen('lobby')
    setRoomCode('')
    setOrientation('w')
    window.location.hash = ''
  }, [cleanupChannel, cleanupMedia])

  const computePlayersFromState = useCallback((state) => {
    // state is map of key -> array of presences
    const entries = []
    for (const key of Object.keys(state || {})) {
      const arr = state[key] || []
      arr.forEach(p => entries.push(p))
    }
    // unique by id, stable by joinedAt
    const byId = new Map()
    entries.forEach(p => { if (p && p.id) byId.set(p.id, p) })
    const list = Array.from(byId.values()).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0))
    // assign colors by join order
    return list.map((p, i) => ({
      id: p.id,
      name: p.name || 'Guest',
      joinedAt: p.joinedAt || 0,
      color: i === 0 ? 'w' : i === 1 ? 'b' : null,
    }))
  }, [])

  const ensurePeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current
    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:global.stun.twilio.com:3478' },
      ],
    })
    pc.onicecandidate = (e) => {
      if (e.candidate && channelRef.current) {
        channelRef.current.send({
          type: 'broadcast',
          event: 'signal',
          payload: { kind: 'ice', from: myId, candidate: e.candidate },
        })
      }
    }
    pc.ontrack = (e) => {
      const [stream] = e.streams
      if (stream) setRemoteStream(stream)
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        // keep it simple; remote stream may freeze
      }
    }
    pcRef.current = pc
    // attach local tracks if ready
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current)
      })
    }
    return pc
  }, [myId])

  const startLocalMedia = useCallback(async () => {
    if (localStreamRef.current) return localStreamRef.current
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      localStreamRef.current = stream
      setLocalStream(stream)
      setMediaError('')
      // if pc exists, add tracks
      if (pcRef.current) {
        const senders = pcRef.current.getSenders()
        stream.getTracks().forEach(track => {
          const already = senders.some(s => s.track && s.track.kind === track.kind)
          if (!already) pcRef.current.addTrack(track, stream)
        })
      }
      return stream
    } catch (e) {
      setMediaError('Camera/mic unavailable. You can still play.')
      return null
    }
  }, [])

  const makeOffer = useCallback(async () => {
    const ch = channelRef.current
    if (!ch) return
    const pc = ensurePeerConnection()
    await startLocalMedia()
    // make sure tracks attached
    if (localStreamRef.current) {
      const senders = pc.getSenders()
      localStreamRef.current.getTracks().forEach(track => {
        const already = senders.some(s => s.track && s.track.kind === track.kind)
        if (!already) pc.addTrack(track, localStreamRef.current)
      })
    }
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    ch.send({ type: 'broadcast', event: 'signal', payload: { kind: 'offer', from: myId, sdp: offer } })
  }, [ensurePeerConnection, myId, startLocalMedia])

  const handleSignal = useCallback(async (payload) => {
    if (!payload || payload.from === myId) return
    const pc = ensurePeerConnection()
    if (payload.kind === 'offer') {
      await startLocalMedia()
      if (localStreamRef.current) {
        const senders = pc.getSenders()
        localStreamRef.current.getTracks().forEach(track => {
          const already = senders.some(s => s.track && s.track.kind === track.kind)
          if (!already) pc.addTrack(track, localStreamRef.current)
        })
      }
      await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp))
      // flush queued candidates
      for (const c of pendingCandidatesRef.current) {
        try { await pc.addIceCandidate(new RTCIceCandidate(c)) } catch {}
      }
      pendingCandidatesRef.current = []
      const answer = await pc.createAnswer()
      await pc.setLocalDescription(answer)
      channelRef.current?.send({ type: 'broadcast', event: 'signal', payload: { kind: 'answer', from: myId, sdp: answer } })
    } else if (payload.kind === 'answer') {
      if (!pc.currentRemoteDescription) {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp))
        for (const c of pendingCandidatesRef.current) {
          try { await pc.addIceCandidate(new RTCIceCandidate(c)) } catch {}
        }
        pendingCandidatesRef.current = []
      }
    } else if (payload.kind === 'ice' && payload.candidate) {
      try {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(payload.candidate))
        } else {
          pendingCandidatesRef.current.push(payload.candidate)
        }
      } catch {}
    } else if (payload.kind === 'need-offer') {
      // peer is asking for an offer; only the "lower" id offers to avoid glare
      if (myId < payload.from) {
        await makeOffer()
      }
    }
  }, [ensurePeerConnection, makeOffer, myId, startLocalMedia])

  // Join/create room
  const joinRoom = useCallback(async (code, nm, { announce = true } = {}) => {
    const room = (code || '').toUpperCase().trim()
    const displayName = (nm || '').trim() || makeGuestName()
    if (!room || room.length < 4) {
      setError('Enter a room code (at least 4 characters).')
      return
    }
    setError('')
    setResult('')
    setDrawOffer(null)
    setName(displayName)
    setRoomCode(room)
    roomRef.current = room
    nameRef.current = displayName
    syncHash(room, displayName)
    setScreen('room')

    // local fallback (no supabase) - single-browser playable sandbox
    if (!supabaseConfigured) {
      setConnected(true)
      setPlayers([{ id: myId, name: displayName, color: 'w', joinedAt: Date.now() }])
      setOrientation('w')
      setStatus('Local mode (no Supabase configured). Add Supabase keys for online play.')
      return
    }

    await cleanupChannel()
    setStatus('Connecting to room...')

    const channel = supabase.channel(`pawnstar-room-${room}`, {
      config: { presence: { key: myId } },
    })
    channelRef.current = channel

    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState()
      const list = computePlayersFromState(state)
      setPlayers(list)
      const me = list.find(p => p.id === myId)
      if (me?.color) setOrientation(me.color)
      // if exactly 2 players, trigger negotiation
      if (list.length === 2) {
        const other = list.find(p => p.id !== myId)
        if (other) {
          // deterministic initiator: lower id sends offer
          if (myId < other.id) {
            // slight delay to let both sides settle
            setTimeout(() => { makeOffer().catch(() => {}) }, 600)
          } else {
            // ask other side to offer if needed
            setTimeout(() => {
              channel.send({ type: 'broadcast', event: 'signal', payload: { kind: 'need-offer', from: myId } })
            }, 800)
          }
        }
      }
    })

    channel.on('broadcast', { event: 'game-state' }, ({ payload }) => {
      if (!payload) return
      if (payload.fen) {
        try {
          const g = new Chess()
          g.load(payload.fen)
          setGame(g)
          setFen(payload.fen)
          setMoves(payload.moves || [])
          setLastMove(payload.lastMove || null)
          setResult(payload.result || '')
        } catch {}
      }
    })

    channel.on('broadcast', { event: 'move' }, ({ payload }) => {
      if (!payload || payload.fromId === myId) return
      // idempotent: ignore if we've already seen this position
      if (payload.fen && payload.fen === window.__pawnstarFen) return
      const currentFen = window.__pawnstarFen || INITIAL_FEN
      const g = new Chess(currentFen)
      try {
        const m = g.move({ from: payload.from, to: payload.to, promotion: payload.promotion || 'q' })
        if (m) {
          const newFen = g.fen()
          setGame(g)
          setFen(newFen)
          setMoves(ms => {
            if (ms.length && ms[ms.length - 1].fen === newFen) return ms
            return [...ms, { san: m.san, fen: newFen, color: m.color, from: m.from, to: m.to }]
          })
          setLastMove({ from: m.from, to: m.to })
          if (g.isGameOver()) {
            setResult(describeResult(g))
          }
        }
      } catch {}
    })

    channel.on('broadcast', { event: 'reset' }, ({ payload }) => {
      if (!payload || payload.fromId === myId) return
      const g = new Chess()
      setGame(g)
      setFen(g.fen())
      setMoves([])
      setLastMove(null)
      setResult('')
      setDrawOffer(null)
    })

    channel.on('broadcast', { event: 'resign' }, ({ payload }) => {
      if (!payload) return
      setResult(payload.message || 'A player resigned.')
      setDrawOffer(null)
    })

    channel.on('broadcast', { event: 'draw-offer' }, ({ payload }) => {
      if (!payload || payload.fromId === myId) return
      setDrawOffer({ fromName: payload.fromName || 'Opponent' })
    })

    channel.on('broadcast', { event: 'draw-response' }, ({ payload }) => {
      if (!payload) return
      if (payload.accepted) {
        setResult('Draw agreed. Nobody wins, everybody vibes.')
        setDrawOffer(null)
      } else {
        setDrawOffer(null)
        setStatus(payload.message || 'Draw declined.')
        setTimeout(() => setStatus(''), 2500)
      }
    })

    channel.on('broadcast', { event: 'signal' }, ({ payload }) => {
      handleSignal(payload).catch(() => {})
    })

    channel.on('broadcast', { event: 'request-state' }, ({ payload }) => {
      if (!payload || payload.fromId === myId) return
      // only the "host" (first player / white) answers to avoid duplicates
      const me = playersRef.current.find(p => p.id === myId)
      if (me?.color !== 'w') return
      const g = game // capture latest via ref-like state read below
      // use ref-safe read
      channel.send({
        type: 'broadcast',
        event: 'game-state',
        payload: {
          fen: window.__pawnstarFen || INITIAL_FEN,
          moves: window.__pawnstarMoves || [],
          lastMove: window.__pawnstarLastMove || null,
          result: window.__pawnstarResult || '',
        },
      })
    })

    channel.subscribe(async (subStatus) => {
      if (subStatus === 'SUBSCRIBED') {
        setConnected(true)
        setStatus('Connected. Share the room code with a friend.')
        await channel.track({ id: myId, name: displayName, joinedAt: Date.now() })
        // ask for state in case a game is in progress
        setTimeout(() => {
          channel.send({ type: 'broadcast', event: 'request-state', payload: { fromId: myId } })
        }, 400)
      } else if (subStatus === 'CHANNEL_ERROR' || subStatus === 'TIMED_OUT') {
        setStatus('Connection trouble. Check your Supabase keys or network.')
      }
    })
  }, [cleanupChannel, computePlayersFromState, handleSignal, makeOffer, myId, syncHash])

  // keep window refs for state request replies (avoid stale closures)
  useEffect(() => { window.__pawnstarFen = fen }, [fen])
  useEffect(() => { window.__pawnstarMoves = moves }, [moves])
  useEffect(() => { window.__pawnstarLastMove = lastMove }, [lastMove])
  useEffect(() => { window.__pawnstarResult = result }, [result])

  // auto-join from hash
  useEffect(() => {
    const h = parseHash()
    if (h.room) {
      joinRoom(h.room, h.name || name, { announce: false })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleCreate = async (nm) => {
    const code = makeRoomCode()
    await joinRoom(code, nm || name)
  }

  const handleJoin = async (code, nm) => {
    await joinRoom(code, nm || name)
  }

  function describeResult(g) {
    if (g.isCheckmate()) return g.turn() === 'w' ? 'Checkmate! Black wins.' : 'Checkmate! White wins.'
    if (g.isStalemate()) return 'Stalemate. It\'s a draw.'
    if (g.isThreefoldRepetition()) return 'Draw by repetition.'
    if (g.isInsufficientMaterial()) return 'Draw by insufficient material.'
    if (g.isDraw()) return 'Draw.'
    return ''
  }

  const onMove = useCallback((from, to) => {
    if (result) return false
    const g = new Chess(game.fen())
    // turn enforcement in multiplayer
    if (supabaseConfigured) {
      const me = playersRef.current.find(p => p.id === myId)
      if (!me || !me.color) return false // spectator / not seated
      if (g.turn() !== me.color) return false
    }
    let move = null
    try {
      move = g.move({ from, to, promotion: 'q' })
    } catch {
      move = null
    }
    if (!move) return false

    const newFen = g.fen()
    const moveRecord = { san: move.san, fen: newFen, color: move.color, from: move.from, to: move.to }
    const nextMoves = [...moves, moveRecord]
    const newResult = g.isGameOver() ? describeResult(g) : ''

    setGame(g)
    setFen(newFen)
    setMoves(nextMoves)
    setLastMove({ from: move.from, to: move.to })
    setResult(newResult)

    if (channelRef.current) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'move',
        payload: { fromId: myId, from, to, promotion: 'q', san: move.san, fen: newFen },
      })
    }
    return true
  }, [game, moves, myId, result])

  const resetGame = useCallback((broadcast = true) => {
    const g = new Chess()
    setGame(g)
    setFen(g.fen())
    setMoves([])
    setLastMove(null)
    setResult('')
    setDrawOffer(null)
    if (broadcast && channelRef.current) {
      channelRef.current.send({ type: 'broadcast', event: 'reset', payload: { fromId: myId } })
    }
  }, [myId])

  const resign = useCallback(() => {
    if (result) return
    const me = playersRef.current.find(p => p.id === myId)
    const who = me?.name || 'A player'
    const msg = `${who} resigned. ${me?.color === 'w' ? 'Black' : me?.color === 'b' ? 'White' : 'Opponent'} wins.`
    setResult(msg)
    setDrawOffer(null)
    if (channelRef.current) {
      channelRef.current.send({ type: 'broadcast', event: 'resign', payload: { fromId: myId, message: msg } })
    }
  }, [myId, result])

  const offerDraw = useCallback(() => {
    if (result) return
    const me = playersRef.current.find(p => p.id === myId)
    if (channelRef.current) {
      channelRef.current.send({ type: 'broadcast', event: 'draw-offer', payload: { fromId: myId, fromName: me?.name || 'Opponent' } })
      setStatus('Draw offer sent.')
      setTimeout(() => setStatus(''), 2000)
    } else {
      setResult('Draw agreed. Nobody wins, everybody vibes.')
    }
  }, [myId, result])

  const respondDraw = useCallback((accepted) => {
    if (accepted) {
      setResult('Draw agreed. Nobody wins, everybody vibes.')
    }
    setDrawOffer(null)
    if (channelRef.current) {
      channelRef.current.send({ type: 'broadcast', event: 'draw-response', payload: { fromId: myId, accepted, message: 'Draw declined.' } })
    }
  }, [myId])

  const copyRoomCode = useCallback(async () => {
    const text = roomRef.current
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, [])

  const copyInviteLink = useCallback(async () => {
    const url = `${window.location.origin}${window.location.pathname}#room=${encodeURIComponent(roomRef.current)}`
    try { await navigator.clipboard.writeText(url) } catch {
      const ta = document.createElement('textarea')
      ta.value = url; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta)
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, [])

  const toggleCam = useCallback(() => {
    const s = localStreamRef.current
    if (!s) return
    const track = s.getVideoTracks()[0]
    if (track) { track.enabled = !track.enabled; setCamOn(track.enabled) }
  }, [])

  const toggleMic = useCallback(() => {
    const s = localStreamRef.current
    if (!s) return
    const track = s.getAudioTracks()[0]
    if (track) { track.enabled = !track.enabled; setMicOn(track.enabled) }
  }, [])

  const startCall = useCallback(async () => {
    await startLocalMedia()
    // if there is another player, negotiation will be handled by presence; but we can nudge
    const other = playersRef.current.find(p => p.id !== myId)
    if (other && channelRef.current) {
      if (myId < other.id) await makeOffer()
      else channelRef.current.send({ type: 'broadcast', event: 'signal', payload: { kind: 'need-offer', from: myId } })
    }
  }, [makeOffer, myId, startLocalMedia])

  return (
    <div className="app">
      <div className="desktop-bg">
        <div className="window chrome">
          <div className="title-bar">
            <div className="title-left">
              <span className="title-icon" aria-hidden="true">♞</span>
              <span className="title-text">PawnStar.exe - Chess With Friends</span>
            </div>
            <div className="title-buttons" aria-hidden="true">
              <span className="tb-btn">_</span>
              <span className="tb-btn">□</span>
              <span className="tb-btn">×</span>
            </div>
          </div>
          <div className="menu-bar">
            <span>File</span><span>Game</span><span>Friends</span><span>Help</span>
            <span className="menu-right">{supabaseConfigured ? '● online mode' : '● local mode'}</span>
          </div>

          {screen === 'lobby' ? (
            <Lobby
              name={name}
              setName={setName}
              roomCode={roomCode}
              setRoomCode={setRoomCode}
              onCreate={handleCreate}
              onJoin={handleJoin}
              error={error}
              supabaseConfigured={supabaseConfigured}
            />
          ) : (
            <Room
              roomCode={roomCode}
              name={name}
              players={players}
              myId={myId}
              myColor={myColor}
              fen={fen}
              game={game}
              moves={moves}
              lastMove={lastMove}
              orientation={orientation}
              setOrientation={setOrientation}
              onMove={onMove}
              onReset={() => resetGame(true)}
              onResign={resign}
              onOfferDraw={offerDraw}
              onLeave={leaveRoom}
              copyRoomCode={copyRoomCode}
              copyInviteLink={copyInviteLink}
              copied={copied}
              status={status}
              result={result}
              connected={connected}
              drawOffer={drawOffer}
              respondDraw={respondDraw}
              localStream={localStream}
              remoteStream={remoteStream}
              camOn={camOn}
              micOn={micOn}
              toggleCam={toggleCam}
              toggleMic={toggleMic}
              startCall={startCall}
              mediaError={mediaError}
              supabaseConfigured={supabaseConfigured}
            />
          )}

          <div className="status-bar">
            <span className="status-cell">{connected ? 'Ready' : 'Not connected'}</span>
            <span className="status-cell status-cell-wide">{result || status || 'Welcome to PawnStar. Be nice. Play chess.'}</span>
            <span className="status-cell">v1.0</span>
          </div>
        </div>
        <p className="footer-note">made with ♥ for friendly games · no sign-up, no nonsense</p>
      </div>
    </div>
  )
}
