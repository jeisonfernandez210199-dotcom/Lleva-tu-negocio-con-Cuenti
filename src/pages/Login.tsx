import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { useNavigate } from 'react-router-dom'
import bg from '../assets/bg-login.jpg'
import './login.css'

export default function Login() {

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const navigate = useNavigate()

  const login = async () => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    })

    if (error) alert(error.message)
    else navigate('/home')
  }

  const register = async () => {
    const { error } = await supabase.auth.signUp({
      email,
      password
    })

    if (error) alert(error.message)
    else alert('Usuario creado ✅')
  }

  return (
    <div
      className="login-container"
      style={{
        backgroundImage: `url(${bg})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      }}
    >

      {/* 🔥 overlay */}
      <div className="overlay"></div>

      {/* ✅ CONTENIDO */}
      <div className="login-content">

        <p className="subtitle">


          
          Control total de tu negocio
        </p>

        <div className="card">

          <div className="input-box">
            📧
            <input
              placeholder="Correo corporativo"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="input-box">
            🔑
            <input
              type="password"
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button className="btn" onClick={login}>
            ENTRAR
          </button>

          <button className="btn-sec" onClick={register}>
            Crear cuenta
          </button>

        </div>

      </div>

    </div>
  )
}