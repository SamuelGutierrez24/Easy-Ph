import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '../../services/api'
import { motion } from 'framer-motion'
import { UserPlus, Home, Zap, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'

export default function VoterJoin() {
  const { token } = useParams()
  const navigate = useNavigate()
  const [assembly, setAssembly] = useState(null)
  const [registeredUnits, setRegisteredUnits] = useState([])
  const [fullName, setFullName] = useState('')
  const [unitIdentifier, setUnitIdentifier] = useState('')
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    loadInfo()
  }, [token])

  const loadInfo = async () => {
    try {
      const res = await api.get(`/join/${token}/info`)
      setAssembly(res.data.assembly)
      setRegisteredUnits(res.data.registeredUnits)
    } catch (err) {
      setError(err.response?.data?.error || 'Link inválido o asamblea no encontrada')
    } finally {
      setLoading(false)
    }
  }

  const handleJoin = async (e) => {
    e.preventDefault()
    if (!fullName.trim()) return toast.error('Ingresa tu nombre completo')
    if (!unitIdentifier.trim()) return toast.error('Ingresa tu vivienda')

    if (registeredUnits.includes(unitIdentifier.trim())) {
      return toast.error('Esta vivienda ya está registrada')
    }

    setJoining(true)
    try {
      const res = await api.post(`/join/${token}`, {
        fullName: fullName.trim(),
        unitIdentifier: unitIdentifier.trim(),
      })
      // Store attendee info in session
      sessionStorage.setItem('easyph_attendee', JSON.stringify(res.data.attendee))
      sessionStorage.setItem('easyph_assembly', JSON.stringify(res.data.assembly))
      toast.success('¡Registro exitoso!')
      navigate(`/vote/${token}`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Error al registrarse')
    } finally {
      setJoining(false)
    }
  }

  if (loading) {
    return <div className="center-page"><div className="spinner" /></div>
  }

  if (error) {
    return (
      <div className="center-page">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} style={{ textAlign: 'center' }}>
          <AlertCircle size={64} style={{ color: 'var(--vote-no)', marginBottom: 16 }} />
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: 8 }}>Enlace Inválido</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem' }}>{error}</p>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="center-page">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        style={{ width: '100%', maxWidth: 440 }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', delay: 0.2 }}
            style={{
              width: 72, height: 72, borderRadius: 18,
              background: 'var(--gradient-accent)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 16px',
              boxShadow: '0 0 40px var(--accent-glow)',
            }}
          >
            <Zap size={36} color="white" />
          </motion.div>
          <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: 4 }}>
            {assembly.tenant_name}
          </h1>
          <p style={{ color: 'var(--accent-primary)', fontWeight: 600, fontSize: '1.1rem' }}>
            {assembly.title}
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: 8 }}>
            {new Date(assembly.scheduled_at).toLocaleString('es-CO')}
          </p>
        </div>

        {assembly.status === 'draft' ? (
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <AlertCircle size={40} style={{ color: 'var(--status-waiting)', marginBottom: 12 }} />
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Registro no disponible</h2>
            <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>
              La asamblea aún no ha sido abierta para registro. Espera a que el administrador la active.
            </p>
          </div>
        ) : assembly.status === 'finished' ? (
          <div className="card" style={{ textAlign: 'center', padding: 40 }}>
            <AlertCircle size={40} style={{ color: 'var(--text-muted)', marginBottom: 12 }} />
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Asamblea Finalizada</h2>
            <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>
              Esta asamblea ya ha concluido.
            </p>
          </div>
        ) : (
          <div className="card">
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700, marginBottom: 20, textAlign: 'center' }}>
              <UserPlus size={22} style={{ verticalAlign: 'middle', marginRight: 8 }} />
              Regístrate para votar
            </h2>
            <form onSubmit={handleJoin}>
              <div className="input-group">
                <label className="input-label" htmlFor="voter-name">Nombre completo</label>
                <input
                  id="voter-name"
                  className="input"
                  placeholder="Juan Carlos Pérez"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  style={{ fontSize: '1.1rem', padding: '14px 16px' }}
                  autoComplete="name"
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="voter-unit">
                  <Home size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Tu vivienda / apartamento
                </label>
                <input
                  id="voter-unit"
                  className="input"
                  placeholder="Ej: Apto 101, Casa 5..."
                  value={unitIdentifier}
                  onChange={e => setUnitIdentifier(e.target.value)}
                  style={{ fontSize: '1.1rem', padding: '14px 16px' }}
                />
                {registeredUnits.length > 0 && (
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Ya registrados: {registeredUnits.join(', ')}
                  </p>
                )}
              </div>
              <button
                type="submit"
                className="btn btn-primary btn-lg"
                disabled={joining}
                style={{ width: '100%', marginTop: 8, fontSize: '1.1rem' }}
                id="join-btn"
              >
                {joining ? <div className="spinner" style={{ width: 22, height: 22, borderWidth: 2 }} /> : <><UserPlus size={20} /> Registrarme</>}
              </button>
            </form>
          </div>
        )}

        <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.75rem', marginTop: 24 }}>
          Powered by Easy-Ph • Asambleas Digitales
        </p>
      </motion.div>
    </div>
  )
}
