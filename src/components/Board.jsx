import React, { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'

const PIECES = {
  wp: { sym: '♙', name: 'white pawn' },
  wn: { sym: '♘', name: 'white knight' },
  wb: { sym: '♗', name: 'white bishop' },
  wr: { sym: '♖', name: 'white rook' },
  wq: { sym: '♕', name: 'white queen' },
  wk: { sym: '♔', name: 'white king' },
  bp: { sym: '♟', name: 'black pawn' },
  bn: { sym: '♞', name: 'black knight' },
  bb: { sym: '♝', name: 'black bishop' },
  br: { sym: '♜', name: 'black rook' },
  bq: { sym: '♛', name: 'black queen' },
  bk: { sym: '♚', name: 'black king' },
}

const FILES = ['a','b','c','d','e','f','g','h']
const RANKS = ['8','7','6','5','4','3','2','1']

function sqName(fileIdx, rankIdx, orientation) {
  // fileIdx 0..7 left->right on screen, rankIdx 0..7 top->bottom on screen
  const file = orientation === 'w' ? FILES[fileIdx] : FILES[7 - fileIdx]
  const rank = orientation === 'w' ? RANKS[rankIdx] : RANKS[7 - rankIdx]
  return file + rank
}

export default function Board({ fen, orientation, onMove, interactive, myColor, lastMove, inCheck, turn }) {
  const [selected, setSelected] = useState(null)
  const [legalTargets, setLegalTargets] = useState([])

  // reset selection when board changes externally
  useEffect(() => { setSelected(null); setLegalTargets([]) }, [fen, orientation])

  const board = useMemo(() => {
    const g = new Chess(fen)
    return g.board() // 8x8 array, row 0 is rank 8
  }, [fen])

  const getPieceAt = (square) => {
    const g = new Chess(fen)
    return g.get(square)
  }

  const handleSquareClick = (square) => {
    if (!interactive) return
    const g = new Chess(fen)
    const piece = g.get(square)

    // if selecting a target
    if (selected) {
      if (selected === square) {
        setSelected(null); setLegalTargets([]); return
      }
      // if clicking own piece, reselect
      const selPiece = g.get(selected)
      const myTurn = !myColor || g.turn() === myColor
      if (piece && selPiece && piece.color === selPiece.color && myTurn) {
        selectSquare(square)
        return
      }
      // attempt move
      const moved = onMove(selected, square)
      if (moved) {
        setSelected(null); setLegalTargets([])
      } else {
        // maybe illegal; clear selection if clicked empty/enemy illegal
        if (!piece || (selPiece && piece.color !== selPiece.color)) {
          setSelected(null); setLegalTargets([])
        }
      }
      return
    }

    // nothing selected: select if it's a piece and it's that side's turn (or local mode)
    if (piece) {
      if ((myColor === 'w' || myColor === 'b') && piece.color !== myColor) return
      selectSquare(square)
    }
  }

  const selectSquare = (square) => {
    const g = new Chess(fen)
    const piece = g.get(square)
    if (!piece) return
    // Only allow selecting pieces that can move now in online mode
    if (myColor === 'w' || myColor === 'b') {
      if (piece.color !== myColor) return
    }
    setSelected(square)
    const moves = g.moves({ square, verbose: true })
    setLegalTargets(moves.map(m => m.to))
  }

  // determine king square in check
  const kingInCheckSquare = useMemo(() => {
    if (!inCheck) return null
    const g = new Chess(fen)
    const b = g.board()
    for (let r = 0; r < 8; r++) {
      for (let f = 0; f < 8; f++) {
        const p = b[r][f]
        if (p && p.type === 'k' && p.color === turn) {
          const file = FILES[f]
          const rank = RANKS[r]
          return file + rank
        }
      }
    }
    return null
  }, [fen, inCheck, turn])

  const rows = []
  for (let r = 0; r < 8; r++) {
    const cells = []
    for (let f = 0; f < 8; f++) {
      const square = sqName(f, r, orientation)
      // map square to board array index (board is rank8->rank1, file a->h)
      const fileChar = square[0]
      const rankChar = square[1]
      const boardRow = RANKS.indexOf(rankChar) // 0 -> rank8
      const boardCol = FILES.indexOf(fileChar)
      const piece = board[boardRow][boardCol]
      const isDark = (FILES.indexOf(fileChar) + parseInt(rankChar, 10)) % 2 === 0
      const isSelected = selected === square
      const isTarget = legalTargets.includes(square)
      const isLast = lastMove && (lastMove.from === square || lastMove.to === square)
      const isCheck = kingInCheckSquare === square
      const key = piece ? piece.color + piece.type : null
      const pieceInfo = key ? PIECES[key] : null

      const classes = [
        'sq',
        isDark ? 'dark' : 'light',
        isSelected ? 'selected' : '',
        isTarget ? 'target' : '',
        isLast ? 'last-move' : '',
        isCheck ? 'in-check' : '',
        (isTarget && piece) ? 'capture-target' : '',
      ].filter(Boolean).join(' ')

      // coordinate labels on edges
      const showRank = f === 0
      const showFile = r === 7
      const rankLabel = orientation === 'w' ? RANKS[r] : RANKS[7 - r]
      const fileLabel = orientation === 'w' ? FILES[f] : FILES[7 - f]

      cells.push(
        <button
          key={square}
          className={classes}
          onClick={() => handleSquareClick(square)}
          aria-label={`${square}${piece ? ' ' + pieceInfo.name : ' empty'}`}
          type="button"
        >
          {showRank && <span className="coord rank">{rankLabel}</span>}
          {showFile && <span className="coord file">{fileLabel}</span>}
          {pieceInfo && (
            <span className={`piece ${piece.color === 'w' ? 'p-white' : 'p-black'}`}>
              {pieceInfo.sym}
            </span>
          )}
          {isTarget && !piece && <span className="target-dot" />}
        </button>
      )
    }
    rows.push(<div className="board-row" key={r}>{cells}</div>)
  }

  return (
    <div className="board-wrap">
      <div className="board" role="grid" aria-label="Chess board">
        {rows}
      </div>
    </div>
  )
}
