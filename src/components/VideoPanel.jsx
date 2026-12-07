import React, { useEffect, useRef } from 'react'

function VideoBox({ stream, muted, label, placeholder, mirror }) {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream || null
    }
  }, [stream])
  return (
    <div className="video-box">
      <div className="video-label">{label}</div>
      <div className="video-frame">
        {stream ? (
          <video ref={ref} autoPlay playsInline muted={muted} className={`video-el ${mirror ? 'mirror' : ''}`} />
        ) : (
          <div className="video-placeholder">
            <div className="video-placeholder-art" aria-hidden="true">
              <div className="tv-icon">📺</div>
              <div className="tv-face">:)</div>
            </div>
            <p>{placeholder}</p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function VideoPanel({
  localStream, remoteStream, camOn, micOn, toggleCam, toggleMic, startCall,
  mediaError, name, opponentName, connected
}) {
  return (
    <div className="panel video-panel">
      <div className="panel-header"><span className="panel-header-icon">☎</span> Video call</div>
      <div className="panel-inner video-inner">
        <div className="video-grid">
          <VideoBox
            stream={remoteStream}
            muted={false}
            label={opponentName ? `Friend: ${opponentName}` : 'Friend (waiting...)'}
            placeholder={opponentName ? "Waiting for friend's video..." : 'Invite a friend to join the room.'}
            mirror={false}
          />
          <VideoBox
            stream={localStream}
            muted={true}
            label={`You: ${name || 'Guest'}`}
            placeholder="Your camera is off. Click 'Start camera' to begin."
            mirror={true}
          />
        </div>

        {mediaError && <div className="media-error">{mediaError}</div>}

        <div className="video-controls">
          <button className="retro-btn small" onClick={startCall}>
            {localStream ? 'Camera on' : 'Start camera'}
          </button>
          <button className="retro-btn small" onClick={toggleCam} disabled={!localStream}>
            {camOn ? 'Hide cam' : 'Show cam'}
          </button>
          <button className="retro-btn small" onClick={toggleMic} disabled={!localStream}>
            {micOn ? 'Mute mic' : 'Unmute'}
          </button>
        </div>
        <p className="field-hint video-hint">
          Peer-to-peer via WebRTC. For best results, both players click "Start camera".
        </p>
      </div>
    </div>
  )
}
