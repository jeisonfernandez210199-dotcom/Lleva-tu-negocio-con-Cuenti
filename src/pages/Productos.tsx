import { useEffect, useState } from "react"
import { supabase } from "../supabaseClient"
import "./Productos.css"

type Producto = {
  id: string
  nombre: string
  precio_venta: number
  stock: number
  categoria?: string | null
  imagen_url?: string | null
  codigo_barras?: string | null
  stock_minimo?: number | null
}

export default function Productos() {
  const [productos, setProductos] = useState<Producto[]>([])
  const [buscar, setBuscar] = useState("")

  useEffect(() => {
    cargarProductos()
  }, [])

  const cargarProductos = async () => {
    const { data } = await supabase.from("productos").select("*")
    setProductos(data || [])
  }

  const productosFiltrados = productos.filter((p) =>
    (p.nombre || "").toLowerCase().includes(buscar.toLowerCase())
  )

  function money(n: number) {
    return `$${Number(n || 0).toFixed(2)}`
  }

  function imagenProducto(p: Producto) {
    return p.imagen_url || ""
  }

  return (
    <div className="productos-layout">

      {/* BUSCADOR */}
      <div className="productos-search">
        <input
          placeholder="Buscar producto..."
          value={buscar}
          onChange={(e) => setBuscar(e.target.value)}
        />
      </div>

      {/* LISTA */}
      <div className="productos-grid">

        {productosFiltrados.map((producto) => {
          const imagen = imagenProducto(producto)
          const critico =
            producto.stock_minimo &&
            producto.stock <= producto.stock_minimo

          return (
            <div key={producto.id} className="producto-card">

              {/* IMAGEN */}
              <div className="producto-img">
                {imagen ? (
                  {imagen}
                ) : (
                  <span>📦</span>
                )}
              </div>

              {/* INFO */}
              <div className="producto-info">
                <strong>{producto.nombre}</strong>
                <span>{money(producto.precio_venta)}</span>
                <small>Stock: {producto.stock}</small>
              </div>

              {/* ESTADO */}
              <div className={critico ? "estado-alerta" : "estado-ok"}>
                {critico ? "Alerta" : "Ok"}
              </div>

              {/* ACCIÓN */}
              <button className="btn-editar">
                Editar
              </button>

            </div>
          )
        })}

      </div>
    </div>
  )
}
