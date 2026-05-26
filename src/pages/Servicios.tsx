import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

export default function Servicios() {
  const [user, setUser] = useState<any>(null)
  const [servicios, setServicios] = useState<any[]>([])

  const [nombre, setNombre] = useState('')
  const [precio, setPrecio] = useState('')

  useEffect(() => {
    supabase.auth.getUser().then(({ data }: any) => {
      setUser(data.user)
    })
  }, [])

  const cargar = async () => {
    const { data } = await supabase.from('productos').select('*')
    if (data) {
      setServicios(data.filter(p => p.tipo === 'servicio'))
    }
  }

  useEffect(() => {
    if (user) cargar()
  }, [user])

  const guardar = async () => {
    await supabase.from('productos').insert([{
      nombre,
      precio_venta: Number(precio),
      stock: 0,
      tipo: 'servicio',
      user_id: user.id
    }])

    setNombre('')
    setPrecio('')

    cargar()
  }

  return (
    <div className="container">

      <h2>🧾 Servicios</h2>

      <div className="card">
        <input
          placeholder="Nombre del servicio"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
        />
        <input
          type="number"
          placeholder="Precio"
          value={precio}
          onChange={(e) => setPrecio(e.target.value)}
        />

        <button className="btn" onClick={guardar}>
          Guardar Servicio
        </button>
      </div>

      {servicios.map(s => (
        <div key={s.id} className="card">
          <strong>{s.nombre}</strong> <br />
          💰 {s.precio_venta}
        </div>
      ))}

    </div>
  )
}
