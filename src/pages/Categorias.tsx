import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'

export default function Categorias() {

  const navigate = useNavigate()

  const [user, setUser] = useState<any>(null)
  const [nombre, setNombre] = useState('')
  const [tipo, setTipo] = useState('producto')

  // ✅ USER
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
    })
  }, [])

  // ✅ CREAR
  const crear = async () => {

    if (!nombre) return alert('Nombre requerido')

    const { error } = await supabase.from('categorias').insert([
      {
        user_id: user.id,
        nombre,
        tipo
      }
    ])

    if (error) return alert(error.message)

    alert('Categoría creada ✅')

    navigate('/productos') // 🔥 REGRESA AUTOMÁTICO
  }

  return (
    <div className="container">

      <h2>📂 Nueva Categoría</h2>

      <div className="card">

        <input
          placeholder="Nombre"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />

        <select onChange={(e) => setTipo(e.target.value)}>
          <option value="producto">Producto</option>
          <option value="gasto">Gasto</option>
          <option value="ingreso">Ingreso</option>
        </select>

        <br /><br />

        <button className="btn" onClick={crear}>
          Guardar
        </button>

      </div>

    </div>
  )
}
