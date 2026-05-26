import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

export default function ReporteFecha() {

  const [user, setUser] = useState<any>(null)

  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')

  const [movimientos, setMovimientos] = useState<any[]>([])

  const [ingresos, setIngresos] = useState(0)
  const [gastos, setGastos] = useState(0)

  // ✅ USER
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
    })
  }, [])

  // ✅ CONSULTAR
  const consultar = async () => {

    if (!desde || !hasta) {
      alert('Selecciona rango de fechas')
      return
    }

    const { data, error } = await supabase
      .from('movimientos')
      .select('*')
      .gte('fecha', desde)
      .lte('fecha', hasta)
      .order('fecha', { ascending: false })

    if (error) {
      alert(error.message)
      return
    }

    setMovimientos(data || [])

    // ✅ CALCULAR
    const totalIngresos = data
      ?.filter(m => m.tipo === 'ingreso')
      .reduce((a, b) => a + Number(b.monto), 0)

    const totalGastos = data
      ?.filter(m => m.tipo === 'gasto')
      .reduce((a, b) => a + Number(b.monto), 0)

    setIngresos(totalIngresos || 0)
    setGastos(totalGastos || 0)
  }

  const balance = ingresos - gastos

  return (
    <div className="container">

      <h2>📊 Reporte por Fecha</h2>

      {/* ✅ FILTROS */}
      <div className="card">

        <input
          type="date"
          value={desde}
          onChange={(e) => setDesde(e.target.value)}
        />

        <input
          type="date"
          value={hasta}
          onChange={(e) => setHasta(e.target.value)}
        />

        <button className="btn" onClick={consultar}>
          Consultar
        </button>

      </div>

      {/* ✅ RESUMEN */}
      <div className="card">

        <strong>✅ Ingresos:</strong> ${ingresos} <br />
        <strong>❌ Gastos:</strong> ${gastos} <br />
        <strong>💰 Balance:</strong> ${balance}

      </div>

      {/* ✅ LISTA */}
      {movimientos.map(m => (
        <div key={m.id} className="card">

          <strong>{m.tipo}</strong> <br />
          💰 ${m.monto} <br />
          📅 {m.fecha}

        </div>
      ))}

    </div>
  )
}
