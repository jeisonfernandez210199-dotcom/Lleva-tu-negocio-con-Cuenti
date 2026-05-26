import { useEffect, useMemo, useState } from "react"
import { supabase } from "../supabaseClient"
import "./Inventario.css"

type Producto = {
  id: string
  nombre: string
  precio_venta: number
  stock: number
  categoria?: string | null
  stock_minimo?: number | null
}

export default function Inventario() {

  const [productos, setProductos] = useState<Producto[]>([])

  useEffect(() => {
    cargar()
  }, [])

  async function cargar() {
    const { data } = await supabase.from("productos").select("*")
    setProductos(data || [])
  }

  function emoji() {
    return "📦"
  }

  const criticos = productos.filter(p =>
    p.stock_minimo ? p.stock <= p.stock_minimo : p.stock <= 0
  )

  const categorias = useMemo(() => {
    const map: Record<string, number> = {}

    productos.forEach(p => {
      const c = p.categoria || "General"
      map[c] = (map[c] || 0) + 1
    })

    return Object.entries(map)
  }, [productos])

  return (
    <div className="dash">

      {/* ===== TOP ===== */}
      <div className="dash-top">

        <div className="card">
          <h3>Estado de Stock General</h3>
          <p>Total SKUs: {productos.length}</p>
          <p>Stock total reducido</p>
          <p className="danger">Críticos: {criticos.length}</p>

          <div className="bars">
            {[30,50,70,40,80].map((h,i)=>(
              <span key={i} style={{height:h}} />
            ))}
          </div>
        </div>

        <div className="card">
          <h3>Categorías Principales</h3>

          {categorias.map(([cat,num])=>(
            <div key={cat}>{cat}: {num}</div>
          ))}

          <div className="donut"></div>
        </div>

      </div>

      {/* ===== PANEL (EL BUENO ✅) ===== */}
      <div className="card panel">
        <h3>Panel de Stock y Reabastecimiento</h3>

        {productos.map(p => {

          const critico =
            p.stock_minimo ? p.stock <= p.stock_minimo : p.stock <= 0

          return (
            <div key={p.id} className="row">

              <div className="img">{emoji()}</div>

              <div className="name">
                {p.nombre}
              </div>

              <span className="stock">x {p.stock}</span>

              <span className={critico ? "alert" : "ok"}>
                {critico ? "Alerta" : "Ok"}
              </span>

              <button className="btn">
                Reabastecer
              </button>

            </div>
          )
        })}

      </div>

      {/* ===== BOTTOM ===== */}
      <div className="dash-bottom">

        <div className="card">
          <h3>Alertas Recientes</h3>

          {criticos.length === 0 && (
            <p>No hay alertas</p>
          )}

          {criticos.map(p => (
            <p key={p.id}>{p.nombre} bajo stock</p>
          ))}
        </div>

        <div className="card">
          <h3>Escanear / Buscar</h3>

          <div className="mini">
            {productos.slice(0,6).map(p => (
              <div key={p.id}>📦</div>
            ))}
          </div>

        </div>

      </div>

      {/* ===== NAVBAR ===== */}
      <div className="dock">
        <span>Inicio</span>
        <span>Ventas</span>
        <span className="fab">+</span>
        <span>Balances</span>
        <span className="active">Inventario</span>
      </div>

    </div>
  )
}
