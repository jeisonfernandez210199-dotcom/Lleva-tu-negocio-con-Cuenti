import { useEffect, useState } from 'react'
import { supabase } from '../supabaseClient'

export default function Deudas() {

  const [user, setUser] = useState<any>(null)
  const [deudas, setDeudas] = useState<any[]>([])
  const [vista, setVista] = useState<'cobrar' | 'pagar'>('cobrar')

  useEffect(() => {
    supabase.auth.getUser().then(({ data }: any) => {
      setUser(data.user)
    })
  }, [])

  // ✅ CONSULTA CON CLIENTE 🔥
  const cargarDeudas = async () => {
    const { data } = await supabase
      .from('deudas')
      .select(`
        *,
        cliente:cliente_id (
          nombre,
          telefono
        )
      `)

    if (data) setDeudas(data)
  }

  useEffect(() => {
    if (user) cargarDeudas()
  }, [user])

  // ✅ WHATSAPP
  const enviarWhatsApp = (telefono: string, nombre: string, saldo: number) => {

    if (!telefono) {
      alert('Cliente sin teléfono ❌')
      return
    }

    let numero = telefono.replace(/\D/g, '')

    if (numero.startsWith('0')) {
      numero = '58' + numero.substring(1)
    }

    const mensaje = `Hola ${nombre} 👋

Te escribo de *Cuarenta App* 📱

Tienes un saldo pendiente de:

💰 $${saldo.toFixed(2)}

Por favor realizar el pago 🙏

Gracias ✅`

    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`)
  }

  // ✅ FILTRO REAL
  const filtradas = deudas.filter(d => 
    vista === 'cobrar'
      ? Number(d.saldo) > 0
      : d.tipo === 'pagar'
  )

  return (
    <div className="container">

      <h2>💰 Deudas</h2>

      {/* ✅ CINTILLO */}
      <div style={{
        display: 'flex',
        background: '#eee',
        borderRadius: 10,
        padding: 5,
        marginBottom: 15
      }}>

        <button
          onClick={() => setVista('cobrar')}
          style={{
            flex: 1,
            padding: 10,
            borderRadius: 8,
            border: 'none',
            background: vista === 'cobrar' ? '#0b1f33' : 'transparent',
            color: vista === 'cobrar' ? 'white' : '#333'
          }}
        >
          Por cobrar
        </button>

        <button
          onClick={() => setVista('pagar')}
          style={{
            flex: 1,
            padding: 10,
            borderRadius: 8,
            border: 'none',
            background: vista === 'pagar' ? '#0b1f33' : 'transparent',
            color: vista === 'pagar' ? 'white' : '#333'
          }}
        >
          Por pagar
        </button>

      </div>

      {/* ✅ LISTA */}
      {filtradas.map((d) => (

        <div key={d.id} className="card">

          <strong>
            {d.cliente?.nombre || 'Cliente'}
          </strong><br />

          📅 {d.created_at?.slice(0, 10)} <br />
          💵 Monto: ${d.monto} <br />
          💰 Saldo: ${d.saldo} <br />

          <br />

          {vista === 'cobrar' && (
            <button
              className="btn"
              style={{ background: '#25D366' }}
              onClick={() =>
                enviarWhatsApp(
                  d.cliente?.telefono,
                  d.cliente?.nombre,
                  d.saldo
                )
              }
            >
              WhatsApp
            </button>
          )}

        </div>
      ))}

      {filtradas.length === 0 && (
        <p>No hay clientes con deuda</p>
      )}

    </div>
  )
}