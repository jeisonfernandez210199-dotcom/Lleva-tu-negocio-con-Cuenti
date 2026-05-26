import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import './Ventas.css'

type Producto = {
  id: string
  nombre: string
  precio_venta: number | string
  codigo_barras?: string | null
  stock?: number | null
  categoria?: string | null
  imagen_url?: string | null
}

type Cliente = {
  id: string
  nombre: string
  telefono?: string | null
  email?: string | null
  direccion?: string | null
}

type DeudaRegistro = {
  id: string
  cliente_id?: string | null
  venta_id?: string | null
  monto_total?: number | string | null
  saldo_pendiente?: number | string | null
  estado?: string | null
}

type ClienteConDeuda = {
  cliente: Cliente
  totalPendiente: number
  cantidadDeudas: number
  deudas: DeudaRegistro[]
}

type ItemCarrito = {
  id: string
  nombre: string
  precio_venta: number
  cantidad: number
  codigo?: string
}

type VentaBorrador = {
  carrito: ItemCarrito[]
  buscarGlobal: string
  categoriaActiva: string
  tipoPago: string
  observaciones: string
  clienteSeleccionadoId: string | null
}

type VistaVentas = 'venta' | 'deudas'

const STORAGE_VENTA_BORRADOR = 'ventas_borrador'
const STORAGE_VOLVER_A_VENTAS = 'volverAVentas'
const STORAGE_CLIENTE_CREADO_ID = 'ventas_cliente_creado_id'

function formatMoney(value: number) {
  return `$${value.toFixed(2)}`
}

function normalizeWhatsappNumber(phone?: string | null) {
  if (!phone) return ''

  let digits = String(phone).replace(/\D/g, '')

  if (!digits) return ''

  if (digits.startsWith('00')) {
    digits = digits.slice(2)
  }

  // Normalización típica para Venezuela guardado como 04xx...
  if (digits.startsWith('0') && digits.length >= 10 && digits.length <= 11) {
    digits = `58${digits.slice(1)}`
  }

  return digits
}

function buildDebtWhatsappMessage(cliente: Cliente, monto: number) {
  const nombre = cliente.nombre || 'cliente'
  return `Hola ${nombre}, te escribimos de Cuenti para recordarte que actualmente tienes un saldo pendiente de ${formatMoney(
    monto
  )}. Si ya realizaste el pago, por favor omite este mensaje. Gracias.`
}

/**
 * Intenta abrir primero la app nativa de WhatsApp en móvil.
 * Si no se logra abrir, hace fallback a wa.me.
 * En escritorio abre wa.me / WhatsApp Web.
 */
function openWhatsAppPreferred(phone: string, message: string) {
  const encodedMessage = encodeURIComponent(message)
  const waUrl = `https://wa.me/${phone}?text=${encodedMessage}`
  const appUrl = `whatsapp://send?phone=${phone}&text=${encodedMessage}`

  const ua = navigator.userAgent || ''
  const isAndroid = /Android/i.test(ua)
  const isIOS = /iPhone|iPad|iPod/i.test(ua)
  const isMobile = isAndroid || isIOS

  if (!isMobile) {
    window.open(waUrl, '_blank', 'noopener,noreferrer')
    return
  }

  let fallbackTimer: number | null = null

  const clearFallback = () => {
    if (fallbackTimer !== null) {
      window.clearTimeout(fallbackTimer)
      fallbackTimer = null
    }
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pagehide', clearFallback)
    window.removeEventListener('blur', clearFallback)
  }

  const onVisibilityChange = () => {
    if (document.hidden) {
      clearFallback()
    }
  }

  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', clearFallback)
  window.addEventListener('blur', clearFallback)

  fallbackTimer = window.setTimeout(() => {
    clearFallback()
    if (!document.hidden) {
      window.location.href = waUrl
    }
  }, 1200)

  window.location.href = appUrl
}

export default function Ventas() {
  const navigate = useNavigate()

  const [productos, setProductos] = useState<Producto[]>([])
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [deudas, setDeudas] = useState<DeudaRegistro[]>([])
  const [carrito, setCarrito] = useState<ItemCarrito[]>([])

  const [vistaActiva, setVistaActiva] = useState<VistaVentas>('venta')

  const [buscarGlobal, setBuscarGlobal] = useState('')
  const [categoriaActiva, setCategoriaActiva] = useState('Todas')

  const [busquedaCliente, setBusquedaCliente] = useState('')
  const [clienteSeleccionado, setClienteSeleccionado] = useState<Cliente | null>(null)
  const [sugerencias, setSugerencias] = useState<Cliente[]>([])
  const [mostrarClientes, setMostrarClientes] = useState(false)

  const [tipoPago, setTipoPago] = useState('efectivo')
  const [observaciones, setObservaciones] = useState('')

  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const [ticketRef] = useState(() => String(Date.now()).slice(-6))

  const [detalleClienteDeuda, setDetalleClienteDeuda] = useState<ClienteConDeuda | null>(null)

  // Cola de envío masivo secuencial
  const [mostrarMasivoSecuencial, setMostrarMasivoSecuencial] = useState(false)
  const [colaMasiva, setColaMasiva] = useState<ClienteConDeuda[]>([])
  const [indiceMasivo, setIndiceMasivo] = useState(0)

  const borradorRestaurado = useRef(false)
  const [clientePendienteId, setClientePendienteId] = useState<string | null>(null)

  useEffect(() => {
    cargar()
  }, [])

  useEffect(() => {
    if (mostrarClientes) {
      setSugerencias(clientes)
    }
  }, [mostrarClientes, clientes])

  useEffect(() => {
    if (borradorRestaurado.current) return

    const borradorRaw = localStorage.getItem(STORAGE_VENTA_BORRADOR)

    if (borradorRaw) {
      try {
        const borrador: VentaBorrador = JSON.parse(borradorRaw)

        setCarrito(Array.isArray(borrador.carrito) ? borrador.carrito : [])
        setBuscarGlobal(borrador.buscarGlobal || '')
        setCategoriaActiva(borrador.categoriaActiva || 'Todas')
        setTipoPago(borrador.tipoPago || 'efectivo')
        setObservaciones(borrador.observaciones || '')

        if (borrador.clienteSeleccionadoId) {
          setClientePendienteId(String(borrador.clienteSeleccionadoId))
        }
      } catch (error) {
        console.error('Error restaurando borrador de venta:', error)
      }
    }

    const nuevoClienteId = localStorage.getItem(STORAGE_CLIENTE_CREADO_ID)
    if (nuevoClienteId) {
      setClientePendienteId(nuevoClienteId)
    }

    borradorRestaurado.current = true
  }, [])

  useEffect(() => {
    if (!clientePendienteId || clientes.length === 0) return

    const encontrado = clientes.find(
      (c) => String(c.id) === String(clientePendienteId)
    )

    if (encontrado) {
      setClienteSeleccionado(encontrado)
      localStorage.removeItem(STORAGE_CLIENTE_CREADO_ID)
      setClientePendienteId(null)
    }
  }, [clientes, clientePendienteId])

  const cargar = async () => {
    try {
      setCargando(true)

      const { data: prod, error: prodError } = await supabase
        .from('productos')
        .select('*')
        .order('nombre', { ascending: true })

      const { data: cli, error: cliError } = await supabase
        .from('clientes')
        .select('*')
        .order('nombre', { ascending: true })

      const { data: deu, error: deuError } = await supabase
        .from('deudas')
        .select('id, cliente_id, venta_id, monto_total, saldo_pendiente, estado')

      if (prodError) throw prodError
      if (cliError) throw cliError
      if (deuError) throw deuError

      setProductos((prod || []) as Producto[])
      setClientes((cli || []) as Cliente[])
      setDeudas((deu || []) as DeudaRegistro[])
    } catch (error: any) {
      alert(`Error cargando datos: ${error.message}`)
    } finally {
      setCargando(false)
    }
  }

  const categoriasRapidas = useMemo(() => {
    const base = productos
      .map((p) => (p.categoria || 'General').trim())
      .filter(Boolean)

    const unicas = Array.from(new Set(base))
    return ['Todas', ...unicas].slice(0, 8)
  }, [productos])

  const productosFiltrados = useMemo(() => {
    return productos.filter((p) => {
      const textoBusqueda = buscarGlobal.trim().toLowerCase()

      const coincideBusqueda =
        !textoBusqueda ||
        p.nombre.toLowerCase().includes(textoBusqueda) ||
        String(p.codigo_barras || '').toLowerCase().includes(textoBusqueda)

      const coincideCategoria =
        categoriaActiva === 'Todas' ||
        (p.categoria || 'General').toLowerCase() === categoriaActiva.toLowerCase()

      return coincideBusqueda && coincideCategoria
    })
  }, [productos, buscarGlobal, categoriaActiva])

  const clientesConDeuda = useMemo(() => {
    const agrupado = new Map<string, DeudaRegistro[]>()

    deudas.forEach((deuda) => {
      const clienteId = deuda.cliente_id ? String(deuda.cliente_id) : ''
      const saldo = Number(deuda.saldo_pendiente || 0)

      if (!clienteId || saldo <= 0) return

      const lista = agrupado.get(clienteId) || []
      lista.push(deuda)
      agrupado.set(clienteId, lista)
    })

    const resultado = Array.from(agrupado.entries())
      .map(([clienteId, listaDeudas]) => {
        const cliente = clientes.find((c) => String(c.id) === clienteId)
        if (!cliente) return null

        const totalPendiente = listaDeudas.reduce(
          (acc, deuda) => acc + Number(deuda.saldo_pendiente || 0),
          0
        )

        return {
          cliente,
          totalPendiente,
          cantidadDeudas: listaDeudas.length,
          deudas: listaDeudas.sort(
            (a, b) => Number(b.saldo_pendiente || 0) - Number(a.saldo_pendiente || 0)
          ),
        } as ClienteConDeuda
      })
      .filter(Boolean)
      .sort(
        (a, b) => (b as ClienteConDeuda).totalPendiente - (a as ClienteConDeuda).totalPendiente
      ) as ClienteConDeuda[]

    return resultado
  }, [deudas, clientes])

  const clientesConDeudaFiltrados = useMemo(() => {
    const texto = buscarGlobal.trim().toLowerCase()

    if (!texto) return clientesConDeuda

    return clientesConDeuda.filter(({ cliente }) => {
      return (
        cliente.nombre.toLowerCase().includes(texto) ||
        String(cliente.telefono || '').toLowerCase().includes(texto) ||
        String(cliente.email || '').toLowerCase().includes(texto)
      )
    })
  }, [clientesConDeuda, buscarGlobal])

  const resumenDeudas = useMemo(() => {
    const totalPendiente = clientesConDeuda.reduce(
      (acc, item) => acc + item.totalPendiente,
      0
    )

    const totalRegistros = clientesConDeuda.reduce(
      (acc, item) => acc + item.cantidadDeudas,
      0
    )

    const clientesConTelefono = clientesConDeuda.filter((item) =>
      Boolean(normalizeWhatsappNumber(item.cliente.telefono))
    ).length

    return {
      clientes: clientesConDeuda.length,
      deudas: totalRegistros,
      saldoPendiente: totalPendiente,
      clientesConTelefono,
    }
  }, [clientesConDeuda])

  const clienteActualMasivo =
    mostrarMasivoSecuencial && indiceMasivo < colaMasiva.length
      ? colaMasiva[indiceMasivo]
      : null

  const progresoMasivo = colaMasiva.length
    ? Math.round((Math.min(indiceMasivo, colaMasiva.length) / colaMasiva.length) * 100)
    : 0

  const agregar = (p: Producto) => {
    const existe = carrito.find((i) => String(i.id) === String(p.id))
    const precio = Number(p.precio_venta || 0)

    if (existe) {
      setCarrito((prev) =>
        prev.map((i) =>
          String(i.id) === String(p.id) ? { ...i, cantidad: i.cantidad + 1 } : i
        )
      )
    } else {
      setCarrito((prev) => [
        ...prev,
        {
          id: p.id,
          nombre: p.nombre,
          precio_venta: precio,
          cantidad: 1,
          codigo: p.codigo_barras || `P${String(p.id).slice(0, 6).toUpperCase()}`,
        },
      ])
    }
  }

  const modificarCantidad = (id: string, tipo: 'sumar' | 'restar') => {
    setCarrito((prev) => {
      if (tipo === 'sumar') {
        return prev.map((i) =>
          String(i.id) === String(id) ? { ...i, cantidad: i.cantidad + 1 } : i
        )
      }

      return prev
        .map((i) => {
          if (String(i.id) !== String(id)) return i
          if (i.cantidad <= 1) return null
          return { ...i, cantidad: i.cantidad - 1 }
        })
        .filter(Boolean) as ItemCarrito[]
    })
  }

  const subtotal = carrito.reduce(
    (acum, item) => acum + item.precio_venta * item.cantidad,
    0
  )

  const impuesto = subtotal * 0.15
  const descuento = 0
  const total = subtotal + impuesto - descuento

  const buscarCliente = (valor: string) => {
    setBusquedaCliente(valor)

    if (!valor.trim()) {
      setSugerencias(clientes)
      return
    }

    const resultado = clientes.filter((c) =>
      c.nombre.toLowerCase().includes(valor.toLowerCase())
    )

    setSugerencias(resultado)
  }

  const resetBusquedaCliente = () => {
    setBusquedaCliente('')
    setSugerencias(clientes)
  }

  const guardarBorradorVenta = () => {
    const borrador: VentaBorrador = {
      carrito,
      buscarGlobal,
      categoriaActiva,
      tipoPago,
      observaciones,
      clienteSeleccionadoId: clienteSeleccionado ? String(clienteSeleccionado.id) : null,
    }

    localStorage.setItem(STORAGE_VENTA_BORRADOR, JSON.stringify(borrador))
  }

  const limpiarVenta = () => {
    setCarrito([])
    setBuscarGlobal('')
    setCategoriaActiva('Todas')
    setClienteSeleccionado(null)
    setTipoPago('efectivo')
    setObservaciones('')
    resetBusquedaCliente()

    localStorage.removeItem(STORAGE_VENTA_BORRADOR)
    localStorage.removeItem(STORAGE_CLIENTE_CREADO_ID)
  }

  const irACrearCliente = () => {
    guardarBorradorVenta()
    localStorage.setItem(STORAGE_VOLVER_A_VENTAS, 'true')
    navigate('/clientes')
  }

  const usarClienteConDeuda = (cliente: Cliente) => {
    setClienteSeleccionado(cliente)
    setVistaActiva('venta')
  }

  const abrirWhatsAppCliente = (item: ClienteConDeuda) => {
    const phone = normalizeWhatsappNumber(item.cliente.telefono)

    if (!phone) {
      alert('Este cliente no tiene teléfono válido para WhatsApp')
      return
    }

    const mensaje = buildDebtWhatsappMessage(item.cliente, item.totalPendiente)
    openWhatsAppPreferred(phone, mensaje)
  }

  const iniciarEnvioMasivoSecuencial = () => {
    const clientesConTelefono = clientesConDeudaFiltrados.filter((item) =>
      Boolean(normalizeWhatsappNumber(item.cliente.telefono))
    )

    if (clientesConTelefono.length === 0) {
      alert('No hay clientes con teléfono válido para WhatsApp')
      return
    }

    setColaMasiva(clientesConTelefono)
    setIndiceMasivo(0)
    setMostrarMasivoSecuencial(true)
  }

  const abrirSiguienteWhatsappMasivo = () => {
    if (!clienteActualMasivo) return

    const phone = normalizeWhatsappNumber(clienteActualMasivo.cliente.telefono)
    if (!phone) {
      setIndiceMasivo((prev) => prev + 1)
      return
    }

    const mensaje = buildDebtWhatsappMessage(
      clienteActualMasivo.cliente,
      clienteActualMasivo.totalPendiente
    )

    openWhatsAppPreferred(phone, mensaje)
    setIndiceMasivo((prev) => prev + 1)
  }

  const cerrarMasivoSecuencial = () => {
    setMostrarMasivoSecuencial(false)
    setColaMasiva([])
    setIndiceMasivo(0)
  }

  const guardarVenta = async () => {
    if (guardando) return

    if (!clienteSeleccionado) {
      alert('Selecciona un cliente')
      return
    }

    if (carrito.length === 0) {
      alert('Agrega productos al carrito')
      return
    }

    try {
      setGuardando(true)

      const {
        data: { user },
      } = await supabase.auth.getUser()

      const { data: ventaCreada, error: errorVenta } = await supabase
        .from('ventas')
        .insert([
          {
            cliente_id: clienteSeleccionado.id,
            subtotal,
            impuesto,
            total,
            metodo_pago: tipoPago,
            estado: tipoPago === 'credito' ? 'pendiente' : 'pagado',
            observaciones: observaciones || null,
            user_id: user?.id,
          },
        ])
        .select()
        .single()

      if (errorVenta) throw errorVenta

      const detalles = carrito.map((item) => ({
        venta_id: ventaCreada.id,
        producto_id: item.id,
        cantidad: item.cantidad,
        precio_unitario: item.precio_venta,
        subtotal: item.precio_venta * item.cantidad,
      }))

      const { error: errorDetalles } = await supabase
        .from('venta_detalles')
        .insert(detalles)

      if (errorDetalles) throw errorDetalles

      if (tipoPago === 'credito') {
        const { error: errorDeuda } = await supabase
          .from('deudas')
          .insert([
            {
              cliente_id: clienteSeleccionado.id,
              venta_id: ventaCreada.id,
              monto_total: total,
              saldo_pendiente: total,
              estado: 'pendiente',
            },
          ])

        if (errorDeuda) throw errorDeuda
      }

      alert('Venta registrada correctamente ✅')
      limpiarVenta()
      await cargar()
    } catch (error: any) {
      alert(`Error al registrar la venta: ${error.message}`)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="ventas-ref-layout">
      <div className="ventas-ref-mode">
        {vistaActiva === 'venta' ? 'Modo Venta' : 'Clientes con Deudas'}
      </div>

      <div className="ventas-ref-switcher">
        <button
          type="button"
          className={vistaActiva === 'venta' ? 'ventas-ref-switch active' : 'ventas-ref-switch'}
          onClick={() => setVistaActiva('venta')}
        >
          Modo Venta
        </button>

        <button
          type="button"
          className={vistaActiva === 'deudas' ? 'ventas-ref-switch active' : 'ventas-ref-switch'}
          onClick={() => setVistaActiva('deudas')}
        >
          Clientes con Deudas
        </button>
      </div>

      <div className="ventas-ref-search">
        <span className="ventas-ref-search-icon">🔎</span>
        <input
          type="text"
          placeholder={
            vistaActiva === 'venta'
              ? 'Búsqueda Global de Productos / Clientes'
              : 'Buscar cliente con deuda...'
          }
          value={buscarGlobal}
          onChange={(e) => setBuscarGlobal(e.target.value)}
        />
      </div>

      {vistaActiva === 'venta' ? (
        <>
          <div className="ventas-ref-top">
            <section className="vr-card vr-ticket-card">
              <div className="vr-ticket-topbar">
                <h3>Venta Actual (Ticket #{ticketRef})</h3>
              </div>

              <div className="vr-ticket-head">
                <span className="vr-col-producto">Prod.</span>
                <span className="vr-col-precio">P/U</span>
                <span className="vr-col-cantidad">Cant.</span>
                <span className="vr-col-total">Tot.</span>
                <span className="vr-head-actions"></span>
              </div>

              <div className="vr-ticket-body">
                {carrito.length === 0 ? (
                  <div className="vr-empty-ticket">Sin productos agregados</div>
                ) : (
                  <>
                    {carrito.map((item) => (
                      <div key={String(item.id)} className="vr-ticket-row">
                        <div className="vr-producto">
                          <span className="vr-producto-nombre">{item.nombre}</span>
                        </div>

                        <div className="vr-precio">
                          ${item.precio_venta.toFixed(2)}
                        </div>

                        <div className="vr-cantidad-texto">
                          x {item.cantidad}
                        </div>

                        <div className="vr-total">
                          ${(item.precio_venta * item.cantidad).toFixed(2)}
                        </div>

                        <div className="vr-action-stack">
                          <button
                            type="button"
                            className="vr-qty-btn"
                            onClick={() => modificarCantidad(String(item.id), 'sumar')}
                          >
                            +
                          </button>

                          <button
                            type="button"
                            className="vr-qty-btn"
                            onClick={() => modificarCantidad(String(item.id), 'restar')}
                          >
                            −
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="vr-ticket-filler" />
                  </>
                )}
              </div>
            </section>

            <aside className="vr-right-stack">
              <section className="vr-card vr-summary-card">
                <h3>Ticket</h3>

                <div className="vr-summary-line">
                  <span>Subtotal</span>
                  <strong>${subtotal.toFixed(2)}</strong>
                </div>

                <div className="vr-summary-line">
                  <span>Impuesto (15%)</span>
                  <strong>${impuesto.toFixed(2)}</strong>
                </div>

                <div className="vr-summary-line">
                  <span>Descuento</span>
                  <strong>${descuento.toFixed(2)}</strong>
                </div>

                <div className="vr-big-total">
                  <span>Total</span>
                  <strong>${total.toFixed(2)}</strong>
                </div>
              </section>

              <section className="vr-card vr-payment-card">
                <h3>Método de Pago</h3>

                <div className="vr-payment-grid">
                  <button
                    type="button"
                    className={tipoPago === 'efectivo' ? 'vr-pay-btn active' : 'vr-pay-btn'}
                    onClick={() => setTipoPago('efectivo')}
                  >
                    <span>💵</span>
                    <small>Efectivo</small>
                  </button>

                  <button
                    type="button"
                    className={tipoPago === 'tarjeta' ? 'vr-pay-btn active' : 'vr-pay-btn'}
                    onClick={() => setTipoPago('tarjeta')}
                  >
                    <span>💳</span>
                    <small>Tarjeta</small>
                  </button>

                  <button
                    type="button"
                    className={tipoPago === 'transferencia' ? 'vr-pay-btn active' : 'vr-pay-btn'}
                    onClick={() => setTipoPago('transferencia')}
                  >
                    <span>🏦</span>
                    <small>Transfer.</small>
                  </button>

                  <button
                    type="button"
                    className={tipoPago === 'credito' ? 'vr-pay-btn active' : 'vr-pay-btn'}
                    onClick={() => setTipoPago('credito')}
                  >
                    <span>📄</span>
                    <small>Crédito</small>
                  </button>
                </div>

                <button
                  type="button"
                  className="vr-main-pay-btn"
                  onClick={guardarVenta}
                  disabled={guardando}
                >
                  {guardando ? 'GUARDANDO...' : 'PAGAR Y CERRAR'}
                </button>
              </section>

              <section className="vr-card vr-client-card">
                <button
                  type="button"
                  className="vr-client-action"
                  onClick={() => {
                    setMostrarClientes(true)
                    resetBusquedaCliente()
                  }}
                >
                  {clienteSeleccionado
                    ? `Cliente: ${clienteSeleccionado.nombre}`
                    : 'Añadir Cliente'}
                </button>
              </section>

              <section className="vr-card vr-notes-card">
                <h3>Observaciones</h3>

                <textarea
                  className="vr-notes-input"
                  placeholder="Escribe una observación..."
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                />
              </section>
            </aside>
          </div>

          <div className="ventas-ref-bottom">
            <section className="vr-card vr-products-card">
              <div className="vr-card-header">
                <h3>Escanear / Buscar Producto</h3>
                <span className="vr-scan-tag">⌁</span>
              </div>

              <div className="vr-products-grid">
                {cargando ? (
                  <div className="vr-products-empty">Cargando productos...</div>
                ) : productosFiltrados.length === 0 ? (
                  <div className="vr-products-empty">No se encontraron productos</div>
                ) : (
                  productosFiltrados.slice(0, 10).map((p) => (
                    <button
                      type="button"
                      key={String(p.id)}
                      className="vr-product-tile"
                      onClick={() => agregar(p)}
                    >
                      <div className="vr-product-thumb">
                        {p.imagen_url ? (
                          <img src={p.imagen_url} alt={p.nombre} />
                        ) : (
                          <span>📦</span>
                        )}
                      </div>

                      <div className="vr-product-info">
                        <strong>{p.nombre}</strong>
                        <small>${Number(p.precio_venta).toFixed(2)}</small>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </section>

            <section className="vr-card vr-categories-card">
              <h3>Categorías Rápidas</h3>

              <div className="vr-categories-grid">
                {categoriasRapidas.map((cat) => (
                  <button
                    type="button"
                    key={cat}
                    className={categoriaActiva === cat ? 'vr-category-btn active' : 'vr-category-btn'}
                    onClick={() => setCategoriaActiva(cat)}
                    title={cat}
                  >
                    <span>▦</span>
                    <small>{cat.length > 9 ? `${cat.slice(0, 9)}…` : cat}</small>
                  </button>
                ))}
              </div>
            </section>
          </div>

          <div className="vr-mode-pill">MODO VENTA</div>
        </>
      ) : (
        <>
          <div className="ventas-ref-deudas-grid">
            <section className="vr-card vr-debts-card">
              <div className="vr-card-header">
                <h3>Clientes con Deudas Pendientes</h3>
                <span className="vr-scan-tag">{clientesConDeudaFiltrados.length}</span>
              </div>

              <div className="vr-debts-toolbar">
                <div className="vr-debts-toolbar-info">
                  <span>Filtrados</span>
                  <strong>{clientesConDeudaFiltrados.length}</strong>
                </div>

                <button
                  type="button"
                  className="vr-mass-wa-btn"
                  onClick={iniciarEnvioMasivoSecuencial}
                >
                  Enviar WhatsApp masivo
                </button>
              </div>

              <div className="vr-debts-list">
                {cargando ? (
                  <div className="vr-debts-empty">Cargando clientes con deudas...</div>
                ) : clientesConDeudaFiltrados.length === 0 ? (
                  <div className="vr-debts-empty">No hay clientes con deudas pendientes</div>
                ) : (
                  clientesConDeudaFiltrados.map((item) => {
                    const tieneWhatsapp = Boolean(normalizeWhatsappNumber(item.cliente.telefono))

                    return (
                      <article key={String(item.cliente.id)} className="vr-debt-item">
                        <div className="vr-debt-main">
                          <div className="vr-debt-name">{item.cliente.nombre}</div>

                          {(item.cliente.telefono || item.cliente.email) && (
                            <div className="vr-debt-meta">
                              {[item.cliente.telefono, item.cliente.email]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </div>

                        <div className="vr-debt-side">
                          <span className="vr-debt-count">
                            {item.cantidadDeudas} deuda{item.cantidadDeudas === 1 ? '' : 's'}
                          </span>
                          <strong className="vr-debt-total">
                            {formatMoney(item.totalPendiente)}
                          </strong>
                        </div>

                        <div className="vr-debt-actions">
                          <button
                            type="button"
                            className="vr-debt-btn"
                            onClick={() => setDetalleClienteDeuda(item)}
                          >
                            Ver detalle
                          </button>

                          <button
                            type="button"
                            className="vr-debt-btn ghost"
                            onClick={() => usarClienteConDeuda(item.cliente)}
                          >
                            Usar en venta
                          </button>

                          <button
                            type="button"
                            className={tieneWhatsapp ? 'vr-debt-btn wa' : 'vr-debt-btn wa disabled'}
                            onClick={() => abrirWhatsAppCliente(item)}
                            disabled={!tieneWhatsapp}
                          >
                            WhatsApp
                          </button>
                        </div>
                      </article>
                    )
                  })
                )}
              </div>
            </section>

            <aside className="vr-right-stack">
              <section className="vr-card vr-debts-summary-card">
                <h3>Resumen de Cobranza</h3>

                <div className="vr-summary-line">
                  <span>Clientes con deuda</span>
                  <strong>{resumenDeudas.clientes}</strong>
                </div>

                <div className="vr-summary-line">
                  <span>Deudas activas</span>
                  <strong>{resumenDeudas.deudas}</strong>
                </div>

                <div className="vr-summary-line">
                  <span>Con WhatsApp</span>
                  <strong>{resumenDeudas.clientesConTelefono}</strong>
                </div>

                <div className="vr-big-total">
                  <span>Saldo Pendiente Total</span>
                  <strong>{formatMoney(resumenDeudas.saldoPendiente)}</strong>
                </div>
              </section>

              <section className="vr-card vr-debt-help-card">
                <h3>Acciones</h3>

                <button
                  type="button"
                  className="vr-main-pay-btn"
                  onClick={() => navigate('/deudas')}
                >
                  ABRIR MÓDULO DE DEUDAS
                </button>
              </section>
            </aside>
          </div>

          <div className="vr-mode-pill">CLIENTES CON DEUDAS</div>
        </>
      )}

      {mostrarClientes && (
        <div className="modal-overlay" onClick={() => setMostrarClientes(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3>Seleccionar Cliente</h3>

            <input
              className="modal-input"
              placeholder="Buscar cliente..."
              value={busquedaCliente}
              onChange={(e) => buscarCliente(e.target.value)}
            />

            <div className="modal-list">
              {sugerencias.length === 0 ? (
                <div className="modal-item muted">No se encontraron clientes</div>
              ) : (
                sugerencias.map((c) => (
                  <button
                    type="button"
                    key={String(c.id)}
                    className="modal-item"
                    onClick={() => {
                      setClienteSeleccionado(c)
                      setMostrarClientes(false)
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{c.nombre}</div>
                    {(c.telefono || c.email) && (
                      <div style={{ fontSize: '0.85rem', opacity: 0.8 }}>
                        {[c.telefono, c.email].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>

            <button
              type="button"
              className="modal-close-btn"
              onClick={irACrearCliente}
            >
              Crear nuevo cliente
            </button>

            <button
              type="button"
              className="modal-close-btn"
              onClick={() => setMostrarClientes(false)}
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {detalleClienteDeuda && (
        <div className="modal-overlay" onClick={() => setDetalleClienteDeuda(null)}>
          <div className="modal-card vr-debt-detail-modal" onClick={(e) => e.stopPropagation()}>
            <div className="vr-debt-detail-header">
              <div>
                <h3>{detalleClienteDeuda.cliente.nombre}</h3>
                {(detalleClienteDeuda.cliente.telefono || detalleClienteDeuda.cliente.email) && (
                  <div className="vr-debt-detail-meta">
                    {[detalleClienteDeuda.cliente.telefono, detalleClienteDeuda.cliente.email]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                )}
              </div>

              <div className="vr-debt-detail-total">
                {formatMoney(detalleClienteDeuda.totalPendiente)}
              </div>
            </div>

            <div className="vr-debt-detail-list">
              {detalleClienteDeuda.deudas.map((deuda, index) => (
                <div key={String(deuda.id)} className="vr-debt-detail-row">
                  <div className="vr-debt-detail-row-left">
                    <strong>Deuda #{index + 1}</strong>
                    <small>
                      Venta: {deuda.venta_id ? String(deuda.venta_id).slice(0, 8) : '—'} · Estado:{' '}
                      {deuda.estado || 'pendiente'}
                    </small>
                  </div>

                  <div className="vr-debt-detail-row-right">
                    <span>Saldo</span>
                    <strong>{formatMoney(Number(deuda.saldo_pendiente || 0))}</strong>
                  </div>
                </div>
              ))}
            </div>

            <div className="vr-debt-detail-actions">
              <button
                type="button"
                className="vr-debt-btn wa"
                onClick={() => abrirWhatsAppCliente(detalleClienteDeuda)}
              >
                Enviar WhatsApp
              </button>

              <button
                type="button"
                className="vr-debt-btn ghost"
                onClick={() => {
                  usarClienteConDeuda(detalleClienteDeuda.cliente)
                  setDetalleClienteDeuda(null)
                }}
              >
                Usar en venta
              </button>

              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDetalleClienteDeuda(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {mostrarMasivoSecuencial && (
        <div className="modal-overlay" onClick={cerrarMasivoSecuencial}>
          <div className="modal-card vr-mass-modal" onClick={(e) => e.stopPropagation()}>
            <h3>Envío masivo por WhatsApp</h3>

            <div className="vr-mass-progress-wrap">
              <div className="vr-mass-progress-labels">
                <span>Progreso</span>
                <strong>
                  {Math.min(indiceMasivo, colaMasiva.length)} / {colaMasiva.length}
                </strong>
              </div>

              <div className="vr-mass-progress">
                <span
                  className="vr-mass-progress-fill"
                  style={{ width: `${progresoMasivo}%` }}
                />
              </div>
            </div>

            {clienteActualMasivo ? (
              <div className="vr-mass-current">
                <span className="vr-mass-current-tag">Siguiente cliente</span>
                <strong>{clienteActualMasivo.cliente.nombre}</strong>

                {(clienteActualMasivo.cliente.telefono || clienteActualMasivo.cliente.email) && (
                  <small>
                    {[clienteActualMasivo.cliente.telefono, clienteActualMasivo.cliente.email]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                )}

                <div className="vr-mass-current-total">
                  Monto pendiente: {formatMoney(clienteActualMasivo.totalPendiente)}
                </div>
              </div>
            ) : (
              <div className="vr-mass-finished">
                Envío secuencial listo. Ya recorriste todos los clientes de la cola.
              </div>
            )}

            <div className="vr-mass-actions">
              {clienteActualMasivo && (
                <button
                  type="button"
                  className="vr-debt-btn wa"
                  onClick={abrirSiguienteWhatsappMasivo}
                >
                  Abrir siguiente en WhatsApp
                </button>
              )}

              {clienteActualMasivo && (
                <button
                  type="button"
                  className="vr-debt-btn ghost"
                  onClick={() => setIndiceMasivo((prev) => prev + 1)}
                >
                  Omitir cliente
                </button>
              )}

              <button
                type="button"
                className="modal-close-btn"
                onClick={cerrarMasivoSecuencial}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
