import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

type Tipo = 'ingreso' | 'gasto' | 'deuda'

export default function Movimientos() {

  const [user, setUser] = useState<any>(null)

  const [clientes, setClientes] = useState<any[]>([])
  const [categorias, setCategorias] = useState<any[]>([])
  const [movimientos, setMovimientos] = useState<any[]>([])

  const [tipo, setTipo] = useState<Tipo>('ingreso')
  const [monto, setMonto] = useState('')
  const [fecha, setFecha] = useState('')
  const [moneda, setMoneda] = useState('USD')
  const [clienteId, setClienteId] = useState('')
  const [categoriaId, setCategoriaId] = useState('')

  // ✅ USER
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
    })
  }, [])

  // ✅ CARGAR CLIENTES
  const cargarClientes = async () => {
    const { data } = await supabase.from('clientes').select('*')
    if (data) setClientes(data)
  }

  // ✅ CARGAR CATEGORÍAS
  const cargarCategorias = async () => {
    const { data } = await supabase.from('categorias').select('*')
    if (data) setCategorias(data)
  }

  // ✅ CARGAR MOVIMIENTOS
  const cargarMovimientos = async () => {
    const { data } = await supabase
      .from('movimientos')
      .select('*')
      .order('created_at', { ascending: false })

    if (data) setMovimientos(data)
  }

  useEffect(() => {
    if (user) {
      cargarClientes()
      cargarCategorias()
      cargarMovimientos()
    }
  }, [user])

  // ✅ FILTRAR CATEGORÍAS SEGÚN TIPO
  const categoriasFiltradas = categorias.filter(c => c.tipo === tipo)

  // ✅ GUARDAR
  const guardar = async () => {
    if (!monto) return alert('Monto requerido')

    const montoNum = Number(monto)

    const { error } = await supabase.from('movimientos').insert([
      {
        user_id: user.id,
        tipo,
        monto: montoNum,
        moneda,
        fecha,
        cliente_id: clienteId || null,
        categoria_id: categoriaId || null
      }
    ])

    if (error) return alert(error.message)

    // ✅ CREAR DEUDA AUTOMÁTICA
    if (tipo === 'deuda') {
      const cliente = clientes.find(c => c.id === clienteId)

      await supabase.from('deudas').insert([
        {
          user_id: user.id,
          cliente_id: clienteId,
          nombre: cliente?.nombre,
          telefono: cliente?.telefono,
          monto: montoNum,
          saldo: montoNum,
          estado: 'pendiente',
          tipo: 'cobrar'
        }
      ])
    }

    alert('Guardado ✅')

    setMonto('')
    setFecha('')
    setCategoriaId('')
    setClienteId('')

    cargarMovimientos()
  }

  return (
    <div className="container">

      <h2>📄 Movimientos</h2>

      {/* ✅ FORM */}
      <div className="card">

        <select onChange={(e) => setTipo(e.target.value as Tipo)}>
          <option value="ingreso">Ingreso</option>
          <option value="gasto">Gasto</option>
          <option value="deuda">Deuda</option>
        </select>

        <input
          placeholder="Monto"
          value={monto}
          onChange={(e) => setMonto(e.target.value)}
        />

        <input
          placeholder="Fecha"
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
        />

        <select onChange={(e) => setMoneda(e.target.value)}>
          <option value="USD">USD</option>
          <option value="VES">VES</option>
        </select>

        {/* ✅ CATEGORÍAS */}
        {(tipo === 'ingreso' || tipo === 'gasto') && (
          <select onChange={(e) => setCategoriaId(e.target.value)}>
            <option value="">Categoría</option>

            {categoriasFiltradas.map(c => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        )}

        {/* ✅ CLIENTE (SOLO DEUDA) */}
        {tipo === 'deuda' && (
          <select onChange={(e) => setClienteId(e.target.value)}>
            <option value="">Cliente</option>

            {clientes.map(c => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        )}

        <button className="btn" onClick={guardar}>
          Guardar
        </button>

      </div>

      {/* ✅ LISTA */}
      {movimientos.map(m => (
        <div key={m.id} className="card">
          {m.tipo} → ${m.monto}
        </div>
      ))}

    </div>
  )
}