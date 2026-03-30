import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import api from '../../services/api'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, LogOut, Calendar, Users, Zap, ChevronRight, FileText, Clock, History } from 'lucide-react'
import toast from 'react-hot-toast'

const statusLabels = { draft: 'Borrador', waiting: 'En Espera', active: 'En Curso', finished: 'Finalizada' }
const statusBadge = { draft: 'badge-draft', waiting: 'badge-waiting', active: 'badge-active', finished: 'badge-finished' }

export default function AdminDashboard() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [assemblies, setAssemblies] = useState([])
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ title: '', scheduledAt: '', totalUnits: '' })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadAssemblies()
  }, [])

  const loadAssemblies = async () => {
    try {
      const res = await api.get('/assemblies')
      setAssemblies(res.data)
    } catch (err) {
      toast.error('Error cargando asambleas')
    } finally {
      setLoading(false)
    }
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!form.title || !form.scheduledAt) return toast.error('Título y fecha requeridos')
    try {
      const res = await api.post('/assemblies', {
        title: form.title,
        scheduledAt: form.scheduledAt,
        totalUnits: parseInt(form.totalUnits) || user.totalUnits || 20,
      })
      toast.success('¡Asamblea creada!')
      setShowCreate(false)
      setForm({ title: '', scheduledAt: '', totalUnits: '' })
      loadAssemblies()
      navigate(`/admin/assembly/${res.data.id}`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error creando asamblea')
    }
  }

  const activeAssemblies = assemblies.filter(a => ['draft', 'waiting', 'active'].includes(a.status))
  const pastAssemblies = assemblies.filter(a => a.status === 'finished')

  return (
    <div className="page">
      <nav className="navbar">
        <div className="navbar-brand">
          <Zap size={24} /> Easy-Ph
        </div>
        <div className="navbar-actions">
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            {user?.tenantName}
          </span>
          <button className="btn btn-ghost btn-sm" onClick={logout} id="logout-btn">
            <LogOut size={16} /> Salir
          </button>
        </div>
      </nav>

      <main className="container" style={{ padding: '32px 24px', flex: 1 }}>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
            <div>
              <h1 style={{ fontSize: '1.8rem', fontWeight: 800 }}>Panel de Administración</h1>
              <p style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
                Gestiona las asambleas de {user?.tenantName}
              </p>
            </div>
            <button className="btn btn-primary" onClick={() => setShowCreate(true)} id="create-assembly-btn">
              <Plus size={18} /> Nueva Asamblea
            </button>
          </div>

          {/* Stats */}
          <div className="grid-3" style={{ marginBottom: 32 }}>
            <div className="stat-card">
              <div className="stat-value">{assemblies.length}</div>
              <div className="stat-label">Total Asambleas</div>
            </div>
            <div className="stat-card">
              <div className="stat-value" style={{ background: 'var(--gradient-yes)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                {activeAssemblies.length}
              </div>
              <div className="stat-label">Activas</div>
            </div>
            <div className="stat-card">
              <div className="stat-value">{pastAssemblies.length}</div>
              <div className="stat-label">Finalizadas</div>
            </div>
          </div>

          {/* Active Assemblies */}
          {activeAssemblies.length > 0 && (
            <div style={{ marginBottom: 32 }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Calendar size={20} /> Asambleas Activas
              </h2>
              <div style={{ display: 'grid', gap: 12 }}>
                {activeAssemblies.map((assembly, i) => (
                  <motion.div
                    key={assembly.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="card"
                    onClick={() => navigate(`/admin/assembly/${assembly.id}`)}
                    style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div style={{
                        width: 48, height: 48, borderRadius: 12,
                        background: 'var(--gradient-card)', border: '1px solid var(--border-color)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        <FileText size={22} style={{ color: 'var(--accent-primary)' }} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>{assembly.title}</div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', display: 'flex', gap: 12, marginTop: 4 }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={13} /> {new Date(assembly.scheduled_at).toLocaleDateString('es-CO')}
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Users size={13} /> {assembly.total_units} viviendas
                          </span>
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span className={`badge ${statusBadge[assembly.status]}`}>
                        {assembly.status === 'active' && <span className="pulse-dot" style={{ width: 6, height: 6 }} />}
                        {statusLabels[assembly.status]}
                      </span>
                      <ChevronRight size={18} style={{ color: 'var(--text-muted)' }} />
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Past Assemblies */}
          {pastAssemblies.length > 0 && (
            <div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                <History size={20} /> Histórico
              </h2>
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Asamblea</th>
                      <th>Fecha</th>
                      <th>Viviendas</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pastAssemblies.map(a => (
                      <tr key={a.id}>
                        <td style={{ fontWeight: 600 }}>{a.title}</td>
                        <td>{new Date(a.scheduled_at).toLocaleDateString('es-CO')}</td>
                        <td>{a.total_units}</td>
                        <td><span className="badge badge-finished">Finalizada</span></td>
                        <td>
                          <button className="btn btn-ghost btn-sm" onClick={() => navigate(`/admin/assembly/${a.id}`)}>
                            Ver detalles
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {loading && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
              <div className="spinner" />
            </div>
          )}

          {!loading && assemblies.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              style={{ textAlign: 'center', padding: 60 }}
            >
              <Calendar size={48} style={{ color: 'var(--text-muted)', marginBottom: 16 }} />
              <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem' }}>Aún no hay asambleas</p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: 24 }}>Crea tu primera asamblea para comenzar</p>
              <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
                <Plus size={18} /> Crear Asamblea
              </button>
            </motion.div>
          )}
        </motion.div>
      </main>

      {/* Create Modal */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCreate(false)}
          >
            <motion.div
              className="modal"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
            >
              <h2 className="modal-title">Nueva Asamblea</h2>
              <form onSubmit={handleCreate}>
                <div className="input-group">
                  <label className="input-label" htmlFor="assembly-title">Título</label>
                  <input
                    id="assembly-title"
                    className="input"
                    placeholder="Asamblea Ordinaria 2026"
                    value={form.title}
                    onChange={e => setForm({ ...form, title: e.target.value })}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="assembly-date">Fecha y hora</label>
                  <input
                    id="assembly-date"
                    type="datetime-local"
                    className="input"
                    value={form.scheduledAt}
                    onChange={e => setForm({ ...form, scheduledAt: e.target.value })}
                  />
                </div>
                <div className="input-group">
                  <label className="input-label" htmlFor="assembly-units">Número de viviendas</label>
                  <input
                    id="assembly-units"
                    type="number"
                    className="input"
                    placeholder={`${user?.totalUnits || 20}`}
                    value={form.totalUnits}
                    onChange={e => setForm({ ...form, totalUnits: e.target.value })}
                    min="1"
                  />
                </div>
                <div className="modal-actions">
                  <button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancelar</button>
                  <button type="submit" className="btn btn-primary" id="submit-assembly-btn">
                    <Plus size={16} /> Crear Asamblea
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
