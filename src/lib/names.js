const ADJECTIVES = [
  'Brave', 'Clever', 'Witty', 'Noble', 'Sneaky', 'Lucky', 'Merry', 'Gentle',
  'Cosmic', 'Rusty', 'Zippy', 'Jolly', 'Crafty', 'Dapper', 'Peppy', 'Sunny'
]
const NOUNS = [
  'Pawn', 'Knight', 'Bishop', 'Rook', 'King', 'Queen', 'Castle', 'Gambit',
  'Checkmate', 'Falcon', 'Tiger', 'Otter', 'Wizard', 'Captain', 'Pirate', 'Fox'
]

export function makeGuestName() {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)]
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)]
  const num = Math.floor(10 + Math.random() * 90)
  return `${a}${n}${num}`
}

export function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let out = ''
  for (let i = 0; i < 5; i++) out += chars[Math.floor(Math.random() * chars.length)]
  return out
}
