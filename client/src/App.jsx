import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import AdminLogin from './pages/admin/AdminLogin'
import AdminDashboard from './pages/admin/AdminDashboard'
import AssemblyManager from './pages/admin/AssemblyManager'
import VoterJoin from './pages/voter/VoterJoin'
import VotingRoom from './pages/voter/VotingRoom'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="center-page"><div className="spinner" /></div>
  return user ? children : <Navigate to="/admin/login" />
}

export default function App() {
  return (
    <Routes>
      {/* Admin routes */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
      <Route path="/admin/assembly/:id" element={<ProtectedRoute><AssemblyManager /></ProtectedRoute>} />
      
      {/* Voter routes */}
      <Route path="/join/:token" element={<VoterJoin />} />
      <Route path="/vote/:token" element={<VotingRoom />} />
      
      {/* Redirect root to admin login */}
      <Route path="/" element={<Navigate to="/admin/login" />} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}
