import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import './Home.css'

type Venta = {
  id: string
  cliente_id?: string | null
  total?: number | string | null
  subtotal?: number | string | null
  impuesto?: number | string | null
  metodo_pago?: string | null
  estado?: string | null
  fecha?: string | null
}

type Cliente = {
  id: string
  nombre: string
}

type Deuda = {
  id: string
  venta_id?: string | null
  saldo_pendiente?: number | string | null
  estado?: string | null
}

type TrendItem = {
  label: string
  value: number
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('es-VE', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(value || 0)
}

function formatDateTime(value?: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return new Intl.DateTimeFormat('es-VE', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function getUserDisplayName(user: any) {
  const meta =
    user?.user_metadata?.nombre ||
    user?.user_metadata?.name ||
    user?.user_metadata?.full_name ||
    user?.email ||
    'Usuario'

  if (typeof meta !== 'string') return 'Usuario'

  if (meta.includes('@')) {
    return meta.split('@')[0]
  }

  return meta
}

function getMonthShortLabel(date: Date) {
  return new Intl.DateTimeFormat('es-VE', { month: 'short' })
    .format(date)
    .replace('.', '')
}

function buildMonthlyTrend(ventas: Venta[]): TrendItem[] {
  const now = new Date()
  const months: { key: string; label: string; total: number }[] = []

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    months.push({
      key,
      label: getMonthShortLabel(d),
      total: 0,
    })
  }

  ventas.forEach((venta) => {
    if (!venta.fecha) return
    const date = new Date(venta.fecha)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    const match = months.find((m) => m.key === key)
    if (match) {
      match.total += Number(venta.total || 0)
    }
  })

  return months.map((m) => ({
    label: m.label,
    value: m.total,
  }))
}

function buildPolylinePoints(values: number[], width: number, height: number) {
  const max = Math.max(...values, 1)
  const step = values.length > 1 ? width / (values.length - 1) : width

  return values
    .map((value, index) => {
      const x = index * step
      const y = height - (value / max) * height
      return `${x},${y}`
    })
    .join(' ')
}

export default function Home() {
  const navigate = useNavigate()

  const [usuarioNombre, setUsuarioNombre] = useState('Usuario')
  const [cargando, setCargando] = useState(true)

  const [ventas, setVentas] = useState<Venta[]>([])
  const [ultimasVentas, setUltimasVentas] = useState<Venta[]>([])
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [deudas, setDeudas] = useState<Deuda[]>([])
  const [clientesCount, setClientesCount] = useState(0)
  const [productosCount, setProductosCount] = useState(0)

  useEffect(() => {
    cargarHome()
  }, [])

  const cargarHome = async () => {
    try {
      setCargando(true)

      const {
        data: { user },
      } = await supabase.auth.getUser()

      setUsuarioNombre(getUserDisplayName(user))

      const [
        ventasResp,
        ventasRecientesResp,
        clientesResp,
        deudasResp,
        clientesCountResp,
        productosCountResp,
      ] = await Promise.all([
        supabase
          .from('ventas')
          .select('id, cliente_id, total, subtotal, impuesto, metodo_pago, estado, fecha')
          .order('fecha', { ascending: false })
          .limit(300),

        supabase
          .from('ventas')
          .select('id, cliente_id, total, subtotal, impuesto, metodo_pago, estado, fecha')
          .order('fecha', { ascending: false })
          .limit(5),

        supabase
          .from('clientes')
          .select('id, nombre')
          .order('nombre', { ascending: true }),

        supabase
          .from('deudas')
          .select('id, venta_id, saldo_pendiente, estado'),

        supabase
          .from('clientes')
          .select('*', { count: 'exact', head: true }),

        supabase
          .from('productos')
          .select('*', { count: 'exact', head: true }),
      ])

      if (ventasResp.error) throw ventasResp.error
      if (ventasRecientesResp.error) throw ventasRecientesResp.error
      if (clientesResp.error) throw clientesResp.error
      if (deudasResp.error) throw deudasResp.error
      if (clientesCountResp.error) throw clientesCountResp.error
      if (productosCountResp.error) throw productosCountResp.error

      setVentas((ventasResp.data || []) as Venta[])
      setUltimasVentas((ventasRecientesResp.data || []) as Venta[])
      setClientes((clientesResp.data || []) as Cliente[])
      setDeudas((deudasResp.data || []) as Deuda[])
      setClientesCount(clientesCountResp.count || 0)
      setProductosCount(productosCountResp.count || 0)
    } catch (error) {
      console.error('Error cargando home:', error)
    } finally {
      setCargando(false)
    }
  }

  const clientesMap = useMemo(() => {
    const map = new Map<string, string>()
    clientes.forEach((c) => map.set(String(c.id), c.nombre))
    return map
  }, [clientes])

  const dashboard = useMemo(() => {
    const now = new Date()
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const startOfWeek = new Date(startOfToday)
    startOfWeek.setDate(startOfWeek.getDate() - 6)

    const ingresosSemanales = ventas.reduce((acc, venta) => {
      if (!venta.fecha) return acc
      const fecha = new Date(venta.fecha)
      if (fecha >= startOfWeek) {
        return acc + Number(venta.total || 0)
      }
      return acc
    }, 0)

    const ventasHoy = ventas.filter((venta) => {
      if (!venta.fecha) return false
      const fecha = new Date(venta.fecha)
      return fecha >= startOfToday
    }).length

    const totalPendiente = deudas.reduce((acc, deuda) => {
      return acc + Number(deuda.saldo_pendiente || 0)
    }, 0)

    const deudasPendientes = deudas.filter(
      (d) => Number(d.saldo_pendiente || 0) > 0
    ).length

    const ventasCredito = ventas.filter(
      (v) => String(v.metodo_pago || '').toLowerCase() === 'credito'
    ).length

    const trend = buildMonthlyTrend(ventas)
    const trendValues = trend.map((item) => item.value)
    const ultimo = trendValues[trendValues.length - 1] || 0
    const penultimo = trendValues[trendValues.length - 2] || 0

    let variacion = 0
    if (penultimo > 0) {
      variacion = ((ultimo - penultimo) / penultimo) * 100
    } else if (ultimo > 0) {
      variacion = 100
    }

    const progresoCobranza = Math.min(
      100,
      ingresosSemanales > 0
        ? (totalPendiente / ingresosSemanales) * 100
        : totalPendiente > 0
        ? 65
        : 0
    )

    const progresoFacturas = Math.min(
      100,
      deudasPendientes > 0 ? deudasPendientes * 12 : 0
    )

    return {
      ingresosSemanales,
      totalPendiente,
      ventasHoy,
      deudasPendientes,
      ventasCredito,
      variacion,
      trend,
      progresoCobranza,
      progresoFacturas,
    }
  }, [ventas, deudas])

  const chartLineValues = useMemo(() => {
    const values = dashboard.trend.map((t) => t.value)
    if (values.every((v) => v === 0)) {
      return [8, 18, 12, 24, 20, 32]
    }
    return values
  }, [dashboard.trend])

  const linePoints = useMemo(() => {
    return buildPolylinePoints(chartLineValues, 280, 120)
  }, [chartLineValues])

  const barMax = useMemo(() => {
    return Math.max(...dashboard.trend.map((t) => t.value), 1)
  }, [dashboard.trend])

  return (
    <div className="home40-layout">
      <div className="home40-shell">
        <section className="home40-hero">
          <div className="home40-hero-copy">
            <div className="home40-hero-kicker">Cuenti</div>
            <h1>Bienvenido, {usuarioNombre}</h1>
            <p>
              {cargando
                ? 'Cargando resumen del negocio...'
                : 'Todo tu negocio en orden: ventas, saldos, crecimiento y actividad reciente.'}
            </p>
          </div>

          <div className="home40-hero-side">
            <div className="home40-mini-pill">
              <span className="home40-mini-dot" />
              <span>Activo</span>
            </div>

            <div className="home40-mini-stat">
              <span>Ventas hoy</span>
              <strong>{dashboard.ventasHoy}</strong>
            </div>
          </div>
        </section>

        <section className="home40-grid">
          <article className="home40-card home40-card-summary">
            <div className="home40-card-head">
              <h3>Resumen de Negocio</h3>
              <span className="home40-badge-variation">
                Variación
                <strong className={dashboard.variacion >= 0 ? 'up' : 'down'}>
                  {dashboard.variacion >= 0 ? '+' : ''}
                  {dashboard.variacion.toFixed(1)}%
                </strong>
              </span>
            </div>

            <div className="home40-summary-chart">
              <div className="home40-summary-bars">
                {chartLineValues.map((value, index) => {
                  const height = Math.max(
                    18,
                    (value / Math.max(...chartLineValues, 1)) * 100
                  )

                  return (
                    <span
                      key={`bar-${index}`}
                      className="home40-summary-bar"
                      style={{ height: `${height}%` }}
                    />
                  )
                })}
              </div>

              <svg
                className="home40-summary-line"
                viewBox="0 0 280 120"
                preserveAspectRatio="none"
              >
                <polyline points={linePoints} />
              </svg>

              <div className="home40-chart-icons">
                <span>€</span>
                <span>$</span>
                <span>¥</span>
              </div>
            </div>

            <div className="home40-summary-footer">
              <div>
                <span>Ingresos Semanales</span>
                <strong>{formatMoney(dashboard.ingresosSemanales)}</strong>
              </div>

              <div>
                <span>Saldo Pendiente</span>
                <strong>{formatMoney(dashboard.totalPendiente)}</strong>
              </div>
            </div>
          </article>

          <article className="home40-card home40-card-status">
            <div className="home40-card-head">
              <h3>Estado General</h3>
            </div>

            <div className="home40-status-circle">
              <div className="home40-status-core">C</div>
            </div>

            <div className="home40-status-main">Cuenti operativo (99.9%)</div>

            <div className="home40-status-list">
              <div>
                <span>Ventas Hoy</span>
                <strong>{dashboard.ventasHoy}</strong>
              </div>
              <div>
                <span>Clientes</span>
                <strong>{clientesCount}</strong>
              </div>
              <div>
                <span>Productos</span>
                <strong>{productosCount}</strong>
              </div>
              <div>
                <span>Créditos</span>
                <strong>{dashboard.ventasCredito}</strong>
              </div>
            </div>
          </article>

          <article className="home40-card home40-card-flow">
            <div className="home40-card-head">
              <h3>Flujo de Efectivo</h3>
            </div>

            <div className="home40-flow-block">
              <div className="home40-flow-label-row">
                <span>Cobranzas Pendientes</span>
                <strong>{formatMoney(dashboard.totalPendiente)}</strong>
              </div>

              <div className="home40-progress">
                <span
                  className="home40-progress-fill"
                  style={{ width: `${dashboard.progresoCobranza}%` }}
                />
              </div>

              <div className="home40-flow-meta">
                <span>Deuda total activa</span>
                <span>{dashboard.deudasPendientes} pendientes</span>
              </div>
            </div>

            <div className="home40-flow-block">
              <div className="home40-flow-label-row">
                <span>Ventas a Crédito</span>
                <strong>{dashboard.ventasCredito}</strong>
              </div>

              <div className="home40-progress">
                <span
                  className="home40-progress-fill soft"
                  style={{ width: `${dashboard.progresoFacturas}%` }}
                />
              </div>

              <div className="home40-flow-meta">
                <span>Control de financiamiento</span>
                <span>Seguimiento activo</span>
              </div>
            </div>

            <button
              type="button"
              className="home40-manage-btn"
              onClick={() => navigate('/deudas')}
            >
              Gestionar
            </button>
          </article>

          <article className="home40-card home40-card-growth">
            <div className="home40-card-head">
              <h3>Tendencias de Crecimiento</h3>
            </div>

            <div className="home40-growth-chart">
              <div className="home40-growth-grid">
                {[0, 1, 2, 3, 4].map((line) => (
                  <span key={`grid-${line}`} />
                ))}
              </div>

              <div className="home40-growth-bars">
                {dashboard.trend.map((item) => {
                  const barHeight = Math.max(10, (item.value / barMax) * 100)

                  return (
                    <div className="home40-growth-item" key={item.label}>
                      <span
                        className="home40-growth-bar"
                        style={{ height: `${barHeight}%` }}
                        title={`${item.label}: ${formatMoney(item.value)}`}
                      />
                      <small>{item.label}</small>
                    </div>
                  )
                })}
              </div>
            </div>
          </article>

          <article className="home40-card home40-card-transactions">
            <div className="home40-card-head">
              <h3>Últimas Transacciones</h3>
            </div>

            <div className="home40-table-wrap">
              <div className="home40-table home40-table-head">
                <span>Timestamp</span>
                <span>Tipo</span>
                <span>Valor</span>
                <span>Cliente</span>
              </div>

              {ultimasVentas.length === 0 ? (
                <div className="home40-table-empty">
                  {cargando ? 'Cargando transacciones...' : 'No hay transacciones recientes'}
                </div>
              ) : (
                ultimasVentas.map((venta) => (
                  <div key={venta.id} className="home40-table home40-table-row">
                    <span>{formatDateTime(venta.fecha)}</span>
                    <span>Venta</span>
                    <span>{formatMoney(Number(venta.total || 0))}</span>
                    <span>
                      {venta.cliente_id
                        ? clientesMap.get(String(venta.cliente_id)) || 'Cliente'
                        : 'Cliente'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </article>

          <div className="home40-side-stack">
            <article className="home40-card home40-side-card">
              <button
                type="button"
                className="home40-side-btn"
                onClick={() => navigate('/ventas')}
              >
                <span className="home40-side-btn-icon">🛟</span>
                <span>Soporte</span>
              </button>
            </article>

            <article className="home40-card home40-side-card">
              <button
                type="button"
                className="home40-side-btn"
                onClick={() => navigate('/balance')}
              >
                <span className="home40-side-btn-icon">⚙️</span>
                <span>Ajustes</span>
              </button>
            </article>

            <article className="home40-card home40-side-note">
              <div className="home40-side-note-pill">Cuenti activo</div>
            </article>
          </div>
        </section>
      </div>
    </div>
  )
}
