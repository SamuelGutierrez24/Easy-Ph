import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../../services/api'
import { connectSocket, disconnectSocket } from '../../services/socket'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, X, Clock, Zap, PartyPopper, ThumbsUp, ThumbsDown } from 'lucide-react'
import toast from 'react-hot-toast'

export default function VotingRoom() {
  const { token } = useParams()
  const navigate = useNavigate()
  const [attendee, setAttendee] = useState(null)
  const [assembly, setAssembly] = useState(null)
  const [votingProposal, setVotingProposal] = useState(null)
  const [hasVoted, setHasVoted] = useState(false)
  const [myVote, setMyVote] = useState(null)
  const [results, setResults] = useState(null)
  const [finished, setFinished] = useState(false)
  const [finalResults, setFinalResults] = useState([])
  const [voteStats, setVoteStats] = useState(null)
  const [socket, setSocket] = useState(null)

  useEffect(() => {
    // Get attendee from session
    const storedAttendee = sessionStorage.getItem('easyph_attendee')
    const storedAssembly = sessionStorage.getItem('easyph_assembly')
    if (!storedAttendee || !storedAssembly) {
      navigate(`/join/${token}`)
      return
    }
    const att = JSON.parse(storedAttendee)
    const asm = JSON.parse(storedAssembly)
    setAttendee(att)
    setAssembly(asm)

    // Connect socket
    const s = connectSocket()
    setSocket(s)
    s.emit('join-assembly', asm.id)

    s.on('assembly:state', (data) => {
      setAssembly(data.assembly)
      if (data.votingProposal) {
        setVotingProposal(data.votingProposal)
        // Check if we already voted on this
        if (data.voterIds && data.voterIds.includes(att.id)) {
          setHasVoted(true)
        } else {
          setHasVoted(false)
          setMyVote(null)
        }
      }
      if (data.assembly.status === 'finished') {
        setFinished(true)
      }
    })

    s.on('assembly:started', (data) => {
      setAssembly(data)
      toast('¡La asamblea ha comenzado!', { icon: '🎉' })
    })

    s.on('assembly:opened', (data) => {
      setAssembly(data)
    })

    s.on('proposal:activated', (proposal) => {
      setVotingProposal(proposal)
      setHasVoted(false)
      setMyVote(null)
      setResults(null)
      toast('Nueva propuesta para votar', { icon: '🗳️' })
    })

    s.on('proposal:closed', (data) => {
      setResults(data.results)
      setVotingProposal(null)
      setHasVoted(false)
      setMyVote(null)
    })

    s.on('vote:updated', (data) => {
      setVoteStats(data)
    })

    s.on('assembly:finished', (data) => {
      setFinished(true)
      setFinalResults(data.results || [])
      setVotingProposal(null)
    })

    return () => {
      s.off('assembly:state')
      s.off('assembly:started')
      s.off('assembly:opened')
      s.off('proposal:activated')
      s.off('proposal:closed')
      s.off('vote:updated')
      s.off('assembly:finished')
      disconnectSocket()
    }
  }, [token, navigate])

  const handleVote = async (value) => {
    if (!votingProposal || !attendee) return
    try {
      await api.post('/votes', {
        proposalId: votingProposal.id,
        attendeeId: attendee.id,
        voteValue: value,
      })
      setHasVoted(true)
      setMyVote(value)
      socket?.emit('vote:cast', { assemblyId: assembly.id, proposalId: votingProposal.id })
      toast.success(value === 'yes' ? '¡Votaste SÍ!' : 'Votaste NO')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al votar')
    }
  }

  if (!attendee || !assembly) {
    return <div className="center-page"><div className="spinner" /></div>
  }

  // Assembly finished screen
  if (finished) {
    return (
      <div className="center-page">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{ textAlign: 'center', maxWidth: 500, width: '100%' }}
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', delay: 0.3 }}
            style={{ fontSize: '4rem', marginBottom: 20 }}
          >
            🎉
          </motion.div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: 8 }}>¡Asamblea Finalizada!</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', marginBottom: 32 }}>
            Gracias por tu participación, {attendee.full_name}
          </p>

          {finalResults.length > 0 && (
            <div className="card" style={{ textAlign: 'left' }}>
              <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Resultados</h3>
              {finalResults.map((r, i) => {
                const yes = parseInt(r.yesVotes) || 0
                const no = parseInt(r.noVotes) || 0
                const total = parseInt(r.totalVotes) || 0
                const verdict = total === 0 ? 'Sin votos' : yes > no ? 'APROBADA' : yes === no ? 'EMPATE' : 'RECHAZADA'
                return (
                  <div key={r.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--border-color)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600 }}>{i + 1}. {r.title}</span>
                      <span style={{
                        fontWeight: 800, fontSize: '0.8rem',
                        color: verdict === 'APROBADA' ? 'var(--vote-yes)' : verdict === 'RECHAZADA' ? 'var(--vote-no)' : 'var(--status-waiting)'
                      }}>{verdict}</span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
                      Sí: {yes} • No: {no} • Total: {total}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 24 }}>Easy-Ph • Asambleas Digitales</p>
        </motion.div>
      </div>
    )
  }

  // Show result of last closed proposal
  if (results && !votingProposal) {
    const yes = parseInt(results.yes_votes) || 0
    const no = parseInt(results.no_votes) || 0
    const total = parseInt(results.total_votes) || 0
    const verdict = total === 0 ? 'Sin votos' : yes > no ? 'APROBADA' : yes === no ? 'EMPATE' : 'RECHAZADA'

    return (
      <div className="center-page">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ textAlign: 'center', maxWidth: 500, width: '100%' }}
        >
          <div style={{ marginBottom: 32 }}>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 8 }}>Resultado</h2>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{results.title}</h1>
          </div>
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring' }}
            style={{
              fontSize: '2rem', fontWeight: 900, padding: '20px 40px',
              borderRadius: 'var(--radius-xl)',
              background: verdict === 'APROBADA' ? 'rgba(34,197,94,0.15)' : verdict === 'RECHAZADA' ? 'rgba(239,68,68,0.15)' : 'rgba(245,158,11,0.15)',
              color: verdict === 'APROBADA' ? 'var(--vote-yes)' : verdict === 'RECHAZADA' ? 'var(--vote-no)' : 'var(--status-waiting)',
              display: 'inline-block', marginBottom: 24,
              border: `2px solid ${verdict === 'APROBADA' ? 'var(--vote-yes)' : verdict === 'RECHAZADA' ? 'var(--vote-no)' : 'var(--status-waiting)'}`,
            }}
          >
            {verdict}
          </motion.div>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 40, marginBottom: 32 }}>
            <div><div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--vote-yes)' }}>{yes}</div><div style={{ color: 'var(--text-muted)' }}>A favor</div></div>
            <div><div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--vote-no)' }}>{no}</div><div style={{ color: 'var(--text-muted)' }}>En contra</div></div>
          </div>
          <div className="waiting-dots" style={{ marginTop: 20 }}>
            <p style={{ color: 'var(--text-muted)', marginBottom: 8 }}>Esperando siguiente propuesta</p>
            <span>•</span><span>•</span><span>•</span>
          </div>
        </motion.div>
      </div>
    )
  }

  // Waiting room (no active proposal)
  if (!votingProposal) {
    const isWaiting = assembly.status === 'waiting'
    return (
      <div className="center-page">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          style={{ textAlign: 'center', maxWidth: 500, width: '100%' }}
        >
          <motion.div
            animate={{ rotate: [0, 10, -10, 0] }}
            transition={{ repeat: Infinity, duration: 3, ease: 'easeInOut' }}
            style={{ fontSize: '3.5rem', marginBottom: 20 }}
          >
            {isWaiting ? '⏳' : '🗳️'}
          </motion.div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: 8 }}>
            {isWaiting ? 'Esperando inicio...' : 'Esperando propuesta...'}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', marginBottom: 8 }}>
            {isWaiting ? 'La asamblea aún no ha comenzado' : 'El administrador activará la siguiente propuesta'}
          </p>
          <div className="card" style={{ marginTop: 24, display: 'inline-block', padding: '16px 24px' }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Registrado como</p>
            <p style={{ fontWeight: 700, fontSize: '1.1rem' }}>{attendee.full_name}</p>
            <p style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>{attendee.unit_identifier}</p>
          </div>
          <div className="waiting-dots" style={{ marginTop: 32 }}>
            <span>•</span><span>•</span><span>•</span>
          </div>
        </motion.div>
      </div>
    )
  }

  // Already voted - waiting screen
  if (hasVoted) {
    return (
      <div className="center-page">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          style={{ textAlign: 'center', maxWidth: 500, width: '100%' }}
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 200 }}
            style={{
              width: 100, height: 100, borderRadius: '50%',
              background: myVote === 'yes' ? 'var(--gradient-yes)' : 'var(--gradient-no)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 24px',
              boxShadow: myVote === 'yes' ? '0 0 40px var(--vote-yes-glow)' : '0 0 40px var(--vote-no-glow)',
            }}
          >
            {myVote === 'yes' ? <ThumbsUp size={40} color="white" /> : <ThumbsDown size={40} color="white" />}
          </motion.div>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: 8 }}>
            ¡Voto registrado!
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem' }}>
            Votaste <strong style={{ color: myVote === 'yes' ? 'var(--vote-yes)' : 'var(--vote-no)' }}>
              {myVote === 'yes' ? 'SÍ' : 'NO'}
            </strong> en: {votingProposal.title}
          </p>
          <div className="waiting-dots" style={{ marginTop: 32 }}>
            <p style={{ color: 'var(--text-muted)', marginBottom: 8 }}>Esperando demás votos...</p>
            <span>•</span><span>•</span><span>•</span>
          </div>
        </motion.div>
      </div>
    )
  }

  // VOTING SCREEN (Kahoot-style)
  return (
    <div className="center-page" style={{ flexDirection: 'column', gap: 24 }}>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        style={{ textAlign: 'center', maxWidth: 600, width: '100%' }}
      >
        <div style={{
          padding: '4px 14px', borderRadius: 'var(--radius-full)',
          background: 'rgba(99, 102, 241, 0.15)', border: '1px solid var(--accent-primary)',
          display: 'inline-flex', alignItems: 'center', gap: 6,
          color: 'var(--accent-primary)', fontWeight: 700, fontSize: '0.85rem',
          marginBottom: 16,
        }}>
          <span className="pulse-dot" style={{ width: 6, height: 6 }} /> VOTACIÓN EN VIVO
        </div>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, lineHeight: 1.3, marginBottom: 8 }}>
          {votingProposal.title}
        </h1>
        {votingProposal.description && (
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem' }}>
            {votingProposal.description}
          </p>
        )}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="vote-container"
      >
        <motion.button
          className="vote-btn vote-btn-yes"
          onClick={() => handleVote('yes')}
          whileTap={{ scale: 0.95 }}
          id="vote-yes-btn"
        >
          <span className="vote-btn-icon">👍</span>
          <span>SÍ</span>
        </motion.button>
        <motion.button
          className="vote-btn vote-btn-no"
          onClick={() => handleVote('no')}
          whileTap={{ scale: 0.95 }}
          id="vote-no-btn"
        >
          <span className="vote-btn-icon">👎</span>
          <span>NO</span>
        </motion.button>
      </motion.div>

      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.4 }}
        style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center' }}
      >
        {attendee.full_name} • {attendee.unit_identifier}
      </motion.p>
    </div>
  )
}
