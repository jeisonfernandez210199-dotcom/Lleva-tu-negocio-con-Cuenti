import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate
} from 'react-router-dom'
import { useEffect, useState } from 'react'

// ✅ SUPABASE
import { supabase } from './supabaseClient'

// ✅ SPLASH
import Splash from './components/Splash'

// ✅ PÁGINAS
import Login from './pages/Login'
import Home from './pages/Home'
import Clientes from './pages/Clientes'
import Deudas from './pages/Deudas'
import Inventario from './pages/Inventario'
import Ventas from './pages/Ventas'
import Balance from './pages/Balance'
import Productos from './pages/Productos'
import Servicios from './pages/Servicios'
import Categorias from './pages/Categorias'
import Movimientos from './pages/Movimientos'
import ReporteFecha from './pages/ReporteFecha'

// ✅ COMPONENTES
import Navbar from './components/Navbar'

import './styles/app.css'

/* ===== LAYOUT ===== */
function Layout() {

  const location = useLocation()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)

  const ocultarUI = location.pathname === '/'

  /* ✅ INIT */
  useEffect(() => {

    const init = async () => {

      try {
        const { data } = await supabase.auth.getSession()
        const session = data.session

        setUser(session?.user ?? null)

      } catch (error) {
        console.log('error session', error)
      } finally {
        setLoading(false)
      }
    }

    init()

  }, [])

  /* ✅ REDIRECCIÓN SEGURA */
  useEffect(() => {

    if (loading) return

    const path = location.pathname

    if (user && path === '/') {
      navigate('/home', { replace: true })
    }

    if (!user && path !== '/') {
      navigate('/', { replace: true })
    }

  }, [loading, user, location.pathname])

  /* ✅ DEBUG VISUAL (CLAVE) */
  if (loading) {
    return <Splash />
  }

  if (!loading && !user && location.pathname !== '/') {
    return <div style={{ color: 'white' }}>Redirigiendo...</div>
  }

  return (
    <div className="min-h-screen bg-black">

      {/* RUTAS */}
      <div className={ocultarUI ? '' : 'pb-24'}>

        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/home" element={<Home />} />
          <Route path="/clientes" element={<Clientes />} />
          <Route path="/deudas" element={<Deudas />} />
          <Route path="/inventario" element={<Inventario />} />
          <Route path="/ventas" element={<Ventas />} />
          <Route path="/balance" element={<Balance />} />
          <Route path="/movimientos" element={<Movimientos />} />
          <Route path="/reporte-fecha" element={<ReporteFecha />} />
          <Route path="/productos" element={<Productos />} />
          <Route path="/servicios" element={<Servicios />} />
          <Route path="/categorias" element={<Categorias />} />
        </Routes>

      </div>

      {/* NAVBAR */}
      {!ocultarUI && (
        <div className="fixed bottom-0 w-full z-50">
          <Navbar />
        </div>
      )}

    </div>
  )
}

/* ===== APP ===== */
export default function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  )
}