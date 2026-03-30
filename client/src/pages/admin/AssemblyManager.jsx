import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../../services/api'
import { connectSocket, disconnectSocket } from '../../services/socket'
import { motion, AnimatePresence } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowLeft, Play, Square, Share2, Copy, Users, Plus, Trash2,
  Edit3, ChevronRight, CheckCircle, XCircle, Zap, Download,
  FileSpreadsheet, FileText, Lock, Unlock, SkipForward, Link2
} from 'lucide-react'
import toast from 'react-hot-toast'

const statusLabels = { draft: 'Borrador', waiting: 'En Espera', active: 'En Curso', finished: 'Finalizada' }
const statusBadge = { draft: 'badge-draft', waiting: 'badge-waiting', active: 'badge-active', finished: 'badge-finished' }

export default function AssemblyManager() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [assembly, setAssembly] = useState(null)
  const [stats, setStats] = useState(null)
  const [proposals, setProposals] = useState([])
  const [attendees, setAttendees] = useState([])
  const [votingProposal, setVotingProposal] = useState(null)
  const [voteStats, setVoteStats] = useState(null)
  const [voterIds, setVoterIds] = useState([])
  const [allVoted, setAllVoted] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [showProposalForm, setShowProposalForm] = useState(false)
  const [editingProposal, setEditingProposal] = useState(null)
  const [proposalForm, setProposalForm] = useState({ title: '', description: '' })
  const [loading, setLoading] = useState(true)
  const [socket, setSocket] = useState(null)

  const loadAssembly = useCallback(async () => {
    try {
      const res = await api.get(`/assemblies/${id}`)
      setAssembly(res.data)
      setStats(res.data.stats)
      const propRes = await api.get(`/proposals/assembly/${id}`)
      setProposals(propRes.data)
      const attRes = await api.get(`/attendees/assembly/${id}`)
      setAttendees(attRes.data)
    } catch (err) {
      toast.error('Error cargando asamblea')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    loadAssembly()
    const s = connectSocket()
    setSocket(s)
    s.emit('join-assembly', id)

    s.on('assembly:state', (data) => {
      setAssembly(data.assembly)
      setStats(data.stats)
      setProposals(data.proposals)
      setAttendees(data.attendees)
      setVotingProposal(data.votingProposal)
      setVoteStats(data.voteStats)
      setVoterIds(data.voterIds || [])
      setLoading(false)
    })

    s.on('attendee:list-updated', (data) => {
      setAttendees(data.attendees)
      setStats(data.stats)
    })

    s.on('assembly:started', (data) => {
      setAssembly(data)
      toast.success('¡Asamblea iniciada!')
    })

    s.on('assembly:finished', (data) => {
      setAssembly(data.assembly)
      setVotingProposal(null)
      toast.success('Asamblea finalizada')
    })

    s.on('proposal:activated', (proposal) => {
      setVotingProposal(proposal)
      setVoteStats({ totalVotes: 0, yesVotes: 0, noVotes: 0 })
      setVoterIds([])
      setAllVoted(false)
      toast('Votación abierta: ' + proposal.title, { icon: '🗳️' })
    })

    s.on('proposal:closed', (data) => {
      setVotingProposal(null)
      setProposals(data.proposals)
      setVoteStats(null)
      toast.success('Propuesta cerrada')
    })

    s.on('vote:updated', (data) => {
      setVoteStats(data.stats)
      setVoterIds(data.voterIds)
      setAllVoted(data.allVoted)
    })

    s.on('assembly:opened', (data) => {
      setAssembly(data)
    })

    return () => {
      s.off('assembly:state')
      s.off('attendee:list-updated')
      s.off('assembly:started')
      s.off('assembly:finished')
      s.off('proposal:activated')
      s.off('proposal:closed')
      s.off('vote:updated')
      s.off('assembly:opened')
      disconnectSocket()
    }
  }, [id, loadAssembly])

  const handleOpenForRegistration = async () => {
    try {
      await api.post(`/assemblies/${id}/open`)
      setAssembly(prev => ({ ...prev, status: 'waiting' }))
      socket?.emit('assembly:opened', id)
      toast.success('Asamblea abierta para registro')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error')
    }
  }

  const handleStart = async () => {
    try {
      await api.post(`/assemblies/${id}/start`)
      socket?.emit('assembly:start', id)
      loadAssembly()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al iniciar')
    }
  }

  const handleFinish = async () => {
    if (!window.confirm('¿Seguro que deseas finalizar la asamblea?')) return
    try {
      await api.post(`/assemblies/${id}/finish`)
      socket?.emit('assembly:finish', id)
      loadAssembly()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error')
    }
  }

  const handleCreateProposal = async (e) => {
    e.preventDefault()
    if (!proposalForm.title) return toast.error('Título requerido')
    try {
      if (editingProposal) {
        await api.put(`/proposals/${editingProposal.id}`, proposalForm)
        toast.success('Propuesta actualizada')
      } else {
        await api.post('/proposals', { assemblyId: id, ...proposalForm, orderIndex: proposals.length })
        toast.success('Propuesta creada')
      }
      setShowProposalForm(false)
      setEditingProposal(null)
      setProposalForm({ title: '', description: '' })
      loadAssembly()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error')
    }
  }

  const handleDeleteProposal = async (proposalId) => {
    if (!window.confirm('¿Eliminar esta propuesta?')) return
    try {
      await api.delete(`/proposals/${proposalId}`)
      loadAssembly()
      toast.success('Propuesta eliminada')
    } catch (err) {
      toast.error('Error eliminando')
    }
  }

  const handleActivateProposal = async (proposalId) => {
    try {
      await api.post(`/proposals/${proposalId}/activate`)
      socket?.emit('proposal:activate', { assemblyId: id, proposalId })
      loadAssembly()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error')
    }
  }

  const handleCloseProposal = async (proposalId) => {
    try {
      await api.post(`/proposals/${proposalId}/close`)
      socket?.emit('proposal:close', { assemblyId: id, proposalId })
      loadAssembly()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error')
    }
  }

  const handleUnlockAttendee = async (attendeeId) => {
    if (!window.confirm('¿Desbloquear este asistente? Se eliminará su registro.')) return
    try {
      await api.delete(`/attendees/${attendeeId}/unlock`)
      socket?.emit('attendee:unlocked', id)
      loadAssembly()
      toast.success('Asistente desbloqueado')
    } catch (err) {
      toast.error('Error desbloqueando')
    }
  }

  const shareLink = assembly ? `${window.location.origin}/join/${assembly.access_token}` : ''

  const quorumPercent = stats ? Math.min(100, Math.round((stats.attendeeCount / stats.quorumNeeded) * 100)) : 0
  const circumference = 2 * Math.PI * 65

  if (loading) {
    return <div className="center-page"><div className="spinner" /></div>
  }

  if (!assembly) {
    return <div className="center-page"><p>Asamblea no encontrada</p></div>
  }

  return (
    <div className="page">
      <nav className="navbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-ghost btn-icon" onClick={() => navigate('/admin')} id="back-btn">
            <ArrowLeft size={18} />
          </button>
          <div className="navbar-brand"><Zap size={20} /> Easy-Ph</div>
        </div>
        <div className="navbar-actions">
          {assembly.status !== 'finished' && (
            <button className="btn btn-ghost btn-sm" onClick={() => setShowShare(true)} id="share-btn">
              <Share2 size={14} /> Compartir
            </button>
          )}
          {assembly.status === 'active' && (
            <button className="btn btn-danger btn-sm" onClick={handleFinish} id="finish-btn">
              <Square size={14} /> Finalizar
            </button>
          )}
        </div>
      </nav>

      <main className="container" style={{ padding: '24px', flex: 1 }}>
        {/* Assembly Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <h1 style={{ fontSize: '1.6rem', fontWeight: 800 }}>{assembly.title}</h1>
              <p style={{ color: 'var(--text-muted)', marginTop: 4 }}>
                {new Date(assembly.scheduled_at).toLocaleString('es-CO')} • {assembly.total_units} viviendas
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className={`badge ${statusBadge[assembly.status]}`}>
                {assembly.status === 'active' && <span className="pulse-dot" style={{ width: 6, height: 6 }} />}
                {statusLabels[assembly.status]}
              </span>
              {assembly.status === 'draft' && (
                <button className="btn btn-primary btn-sm" onClick={handleOpenForRegistration}>
                  <Link2 size={14} /> Abrir Registro
                </button>
              )}
              {assembly.status === 'waiting' && stats?.quorumReached && (
                <button className="btn btn-success btn-sm" onClick={handleStart} id="start-btn">
                  <Play size={14} /> Iniciar Asamblea
                </button>
              )}
            </div>
          </div>
        </motion.div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, alignItems: 'start' }}>
          {/* Left Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Quorum Card */}
            <div className="card">
              <div className="card-header">
                <span className="card-title">Quórum</span>
                <span style={{ color: stats?.quorumReached ? 'var(--vote-yes)' : 'var(--vote-no)', fontWeight: 700, fontSize: '0.85rem' }}>
                  {stats?.quorumReached ? '✓ Alcanzado' : '✗ Pendiente'}
                </span>
              </div>
              <div className="quorum-gauge">
                <div className="quorum-circle">
                  <svg width="160" height="160" viewBox="0 0 160 160">
                    <circle className="quorum-circle-bg" cx="80" cy="80" r="65" />
                    <circle
                      className="quorum-circle-fill"
                      cx="80" cy="80" r="65"
                      stroke={stats?.quorumReached ? 'var(--vote-yes)' : 'var(--accent-primary)'}
                      strokeDasharray={circumference}
                      strokeDashoffset={circumference - (circumference * quorumPercent) / 100}
                    />
                  </svg>
                  <div className="quorum-text">
                    <div className="quorum-percentage" style={{ color: stats?.quorumReached ? 'var(--vote-yes)' : 'var(--accent-primary)' }}>
                      {stats?.attendeeCount || 0}/{stats?.quorumNeeded || 0}
                    </div>
                    <div className="quorum-label">{Math.round((stats?.attendeeCount || 0) / (stats?.totalUnits || 1) * 100)}%</div>
                  </div>
                </div>
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                  {stats?.attendeeCount || 0} asistentes de {stats?.totalUnits || 0} viviendas
                </div>
              </div>
            </div>

            {/* Attendees Card */}
            <div className="card">
              <div className="card-header">
                <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Users size={18} /> Asistentes ({attendees.length})
                </span>
              </div>
              {attendees.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 20 }}>Sin registros aún</p>
              ) : (
                <div style={{ maxHeight: 300, overflowY: 'auto' }}>
                  {attendees.map(a => (
                    <div key={a.id} style={{
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      padding: '10px 0', borderBottom: '1px solid var(--border-color)',
                    }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{a.full_name}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{a.unit_identifier}</div>
                      </div>
                      {assembly.status !== 'finished' && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleUnlockAttendee(a.id)}
                          title="Desbloquear"
                          style={{ padding: 6 }}
                        >
                          <Unlock size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Download Reports (for finished assemblies) */}
            {assembly.status === 'finished' && (
              <div className="card">
                <div className="card-header">
                  <span className="card-title">Descargar Actas</span>
                </div>
                <div style={{ display: 'flex', gap: 12 }}>
                  <a href={`/api/reports/${id}/pdf`} className="btn btn-primary" style={{ flex: 1, textDecoration: 'none' }}
                    onClick={(e) => {
                      e.preventDefault()
                      const token = localStorage.getItem('easyph_token')
                      fetch(`/api/reports/${id}/pdf`, { headers: { Authorization: `Bearer ${token}` } })
                        .then(r => r.blob())
                        .then(blob => {
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = `Acta_${assembly.title}.pdf`
                          a.click()
                        })
                    }}>
                    <FileText size={16} /> PDF
                  </a>
                  <a href={`/api/reports/${id}/excel`} className="btn btn-success" style={{ flex: 1, textDecoration: 'none' }}
                    onClick={(e) => {
                      e.preventDefault()
                      const token = localStorage.getItem('easyph_token')
                      fetch(`/api/reports/${id}/excel`, { headers: { Authorization: `Bearer ${token}` } })
                        .then(r => r.blob())
                        .then(blob => {
                          const url = URL.createObjectURL(blob)
                          const a = document.createElement('a')
                          a.href = url
                          a.download = `Acta_${assembly.title}.xlsx`
                          a.click()
                        })
                    }}>
                    <FileSpreadsheet size={16} /> Excel
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Right Column - Proposals */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Active Vote Card */}
            {votingProposal && (
              <motion.div
                className="card"
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                style={{ border: '1px solid var(--accent-primary)', boxShadow: 'var(--shadow-glow)' }}
              >
                <div className="card-header">
                  <span className="card-title" style={{ color: 'var(--accent-primary)' }}>
                    🗳️ Votación en curso
                  </span>
                  {allVoted && (
                    <button className="btn btn-primary btn-sm" onClick={() => handleCloseProposal(votingProposal.id)}>
                      <SkipForward size={14} /> Cerrar Votación
                    </button>
                  )}
                </div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 16 }}>{votingProposal.title}</h3>
                {voteStats && (
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ color: 'var(--vote-yes)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <CheckCircle size={16} /> Sí: {voteStats.yesVotes}
                      </span>
                      <span style={{ color: 'var(--vote-no)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <XCircle size={16} /> No: {voteStats.noVotes}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 4, marginBottom: 12 }}>
                      <div className="progress-bar" style={{ flex: 1 }}>
                        <div className="progress-fill progress-fill-yes" style={{ width: voteStats.totalVotes > 0 ? `${(voteStats.yesVotes / voteStats.totalVotes) * 100}%` : '0%' }} />
                      </div>
                      <div className="progress-bar" style={{ flex: 1 }}>
                        <div className="progress-fill progress-fill-no" style={{ width: voteStats.totalVotes > 0 ? `${(voteStats.noVotes / voteStats.totalVotes) * 100}%` : '0%' }} />
                      </div>
                    </div>
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      {voteStats.totalVotes} de {attendees.length} han votado
                      {allVoted && <span style={{ color: 'var(--vote-yes)', marginLeft: 8 }}>✓ Todos votaron</span>}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* Proposals List */}
            <div className="card">
              <div className="card-header">
                <span className="card-title">Propuestas ({proposals.length})</span>
                {assembly.status !== 'finished' && (
                  <button className="btn btn-ghost btn-sm" onClick={() => { setEditingProposal(null); setProposalForm({ title: '', description: '' }); setShowProposalForm(true) }}>
                    <Plus size={14} /> Agregar
                  </button>
                )}
              </div>
              {proposals.length === 0 ? (
                <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: 20 }}>Agrega propuestas para votar</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {proposals.map((p, i) => (
                    <motion.div
                      key={p.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      style={{
                        padding: 14,
                        background: p.status === 'voting' ? 'rgba(99, 102, 241, 0.1)' : 'var(--bg-glass)',
                        borderRadius: 'var(--radius-md)',
                        border: p.status === 'voting' ? '1px solid var(--accent-primary)' : '1px solid transparent',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      }}
                    >
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{i + 1}.</span>
                          {p.title}
                          {p.status === 'closed' && (
                            <span className="badge badge-finished" style={{ fontSize: '0.65rem' }}>Cerrada</span>
                          )}
                          {p.status === 'voting' && (
                            <span className="badge badge-active" style={{ fontSize: '0.65rem' }}>
                              <span className="pulse-dot" style={{ width: 5, height: 5 }} /> Votando
                            </span>
                          )}
                        </div>
                        {p.description && <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: 4 }}>{p.description}</p>}
                      </div>
                      {assembly.status !== 'finished' && (
                        <div style={{ display: 'flex', gap: 4, marginLeft: 12 }}>
                          {assembly.status === 'active' && p.status === 'pending' && (
                            <button className="btn btn-success btn-sm" onClick={() => handleActivateProposal(p.id)} style={{ padding: '6px 10px' }}>
                              <Play size={12} />
                            </button>
                          )}
                          {assembly.status === 'active' && p.status === 'voting' && (
                            <button className="btn btn-danger btn-sm" onClick={() => handleCloseProposal(p.id)} style={{ padding: '6px 10px' }}>
                              <Square size={12} />
                            </button>
                          )}
                          {p.status === 'pending' && (
                            <>
                              <button className="btn btn-ghost btn-sm" onClick={() => { setEditingProposal(p); setProposalForm({ title: p.title, description: p.description || '' }); setShowProposalForm(true) }} style={{ padding: '6px 10px' }}>
                                <Edit3 size={12} />
                              </button>
                              <button className="btn btn-ghost btn-sm" onClick={() => handleDeleteProposal(p.id)} style={{ padding: '6px 10px', color: 'var(--vote-no)' }}>
                                <Trash2 size={12} />
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {/* Results for finished proposals */}
            {proposals.filter(p => p.status === 'closed').length > 0 && (
              <div className="card">
                <div className="card-header">
                  <span className="card-title">Resultados</span>
                </div>
                {proposals.filter(p => p.status === 'closed').map(p => (
                  <ProposalResult key={p.id} proposal={p} />
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Share Modal */}
      <AnimatePresence>
        {showShare && (
          <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowShare(false)}>
            <motion.div className="modal" initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} onClick={e => e.stopPropagation()} style={{ textAlign: 'center' }}>
              <h2 className="modal-title">Compartir Asamblea</h2>
              <div style={{
                padding: 20, borderRadius: 16, background: 'white',
                display: 'inline-block', marginBottom: 20
              }}>
                <QRCodeSVG value={shareLink} size={200} />
              </div>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                background: 'var(--bg-glass)', padding: '10px 14px',
                borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)',
              }}>
                <input
                  readOnly value={shareLink}
                  style={{ flex: 1, border: 'none', background: 'transparent', color: 'var(--text-primary)', fontFamily: 'var(--font-family)', fontSize: '0.85rem', outline: 'none' }}
                />
                <button className="btn btn-primary btn-sm" onClick={() => { navigator.clipboard.writeText(shareLink); toast.success('¡Link copiado!') }}>
                  <Copy size={14} /> Copiar
                </button>
              </div>
              <div className="modal-actions" style={{ justifyContent: 'center' }}>
                <button className="btn btn-ghost" onClick={() => setShowShare(false)}>Cerrar</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Proposal Form Modal */}
      <AnimatePresence>
        {showProposalForm && (
          <motion.div className="modal-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowProposalForm(false)}>
            <motion.div className="modal" initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }} onClick={e => e.stopPropagation()}>
              <h2 className="modal-title">{editingProposal ? 'Editar Propuesta' : 'Nueva Propuesta'}</h2>
              <form onSubmit={handleCreateProposal}>
                <div className="input-group">
                  <label className="input-label">Título</label>
                  <input className="input" placeholder="Ej: Aprobación de presupuesto 2026" value={proposalForm.title} onChange={e => setProposalForm({ ...proposalForm, title: e.target.value })} />
                </div>
                <div className="input-group">
                  <label className="input-label">Descripción (opcional)</label>
                  <textarea className="input" rows="3" placeholder="Descripción detallada..." value={proposalForm.description} onChange={e => setProposalForm({ ...proposalForm, description: e.target.value })} style={{ resize: 'vertical' }} />
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setShowProposalForm(false)}>Cancelar</button>
                  <button type="submit" className="btn btn-primary">{editingProposal ? 'Guardar' : 'Crear'}</button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// Sub-component for proposal results
function ProposalResult({ proposal }) {
  const [results, setResults] = useState(null)

  useEffect(() => {
    api.get(`/proposals/${proposal.id}/results`).then(res => setResults(res.data))
  }, [proposal.id])

  if (!results) return null

  const total = parseInt(results.total_votes) || 0
  const yes = parseInt(results.yes_votes) || 0
  const no = parseInt(results.no_votes) || 0
  const verdict = total === 0 ? 'Sin votos' : yes > no ? 'APROBADA' : yes === no ? 'EMPATE' : 'RECHAZADA'
  const verdictColor = verdict === 'APROBADA' ? 'var(--vote-yes)' : verdict === 'RECHAZADA' ? 'var(--vote-no)' : 'var(--status-waiting)'

  return (
    <div style={{ padding: '12px 0', borderBottom: '1px solid var(--border-color)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontWeight: 600 }}>{proposal.title}</span>
        <span style={{ color: verdictColor, fontWeight: 800, fontSize: '0.85rem' }}>{verdict}</span>
      </div>
      <div style={{ display: 'flex', gap: 4 }}>
        <div className="progress-bar" style={{ flex: yes }}>
          <div className="progress-fill progress-fill-yes" style={{ width: '100%' }} />
        </div>
        <div className="progress-bar" style={{ flex: no || 0.01 }}>
          <div className="progress-fill progress-fill-no" style={{ width: '100%' }} />
        </div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
        <span>Sí: {yes}</span>
        <span>No: {no}</span>
        <span>Total: {total}</span>
      </div>
    </div>
  )
}
