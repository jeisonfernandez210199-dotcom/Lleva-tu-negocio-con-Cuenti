import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import { supabase } from '../supabaseClient'
import './Clientes.css'

type Cliente = {
  id: string
  nombre: string
  telefono?: string | null
  email?: string | null
  direccion?: string | null
  user_id?: string | null
  created_at?: string | null
}

type FormCliente = {
  nombre: string
  telefono: string
  email: string
  direccion: string
}

type ContactPickerAddress = {
  addressLine?: string[]
  city?: string
  region?: string
  postalCode?: string
  country?: string
}

type ContactPickerItem = {
  name?: string[]
  tel?: string[]
  email?: string[]
  address?: ContactPickerAddress[]
}

type NavigatorWithContacts = Navigator & {
  contacts?: {
    getProperties?: () => Promise<string[]>
    select?: (
      properties: string[],
      options?: { multiple?: boolean }
    ) => Promise<ContactPickerItem[]>
  }
}

const STORAGE_VOLVER_A_VENTAS = 'volverAVentas'
const STORAGE_CLIENTE_CREADO_ID = 'ventas_cliente_creado_id'

export default function Clientes() {
  const navigate = useNavigate()

  const [user, setUser] = useState<any>(null)
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [cargando, setCargando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [importandoContacto, setImportandoContacto] = useState(false)
  const [busqueda, setBusqueda] = useState('')

  const [form, setForm] = useState<FormCliente>({
    nombre: '',
    telefono: '',
    email: '',
    direccion: '',
  })

  const contactsApiDisponible =
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    'contacts' in navigator &&
    'ContactsManager' in window

  useEffect(() => {
    supabase.auth.getUser().then(({ data }: any) => {
      setUser(data.user)
    })
  }, [])

  useEffect(() => {
    cargarClientes()
  }, [])

  const cargarClientes = async () => {
    try {
      setCargando(true)

      const { data, error } = await supabase
        .from('clientes')
        .select('*')
        .order('nombre', { ascending: true })

      if (error) throw error

      setClientes((data || []) as Cliente[])
    } catch (error: any) {
      alert(`Error cargando clientes: ${error.message}`)
    } finally {
      setCargando(false)
    }
  }

  const clientesFiltrados = useMemo(() => {
    const texto = busqueda.trim().toLowerCase()

    if (!texto) return clientes

    return clientes.filter((c) => {
      return (
        c.nombre.toLowerCase().includes(texto) ||
        String(c.telefono || '').toLowerCase().includes(texto) ||
        String(c.email || '').toLowerCase().includes(texto) ||
        String(c.direccion || '').toLowerCase().includes(texto)
      )
    })
  }, [clientes, busqueda])

  const limpiarFormulario = () => {
    setForm({
      nombre: '',
      telefono: '',
      email: '',
      direccion: '',
    })
  }

  const construirDireccion = (address?: ContactPickerAddress) => {
    if (!address) return ''

    const partes = [
      ...(address.addressLine || []),
      address.city || '',
      address.region || '',
      address.postalCode || '',
      address.country || '',
    ].filter(Boolean)

    return partes.join(', ')
  }

  const importarDesdeContactos = async () => {
    try {
      setImportandoContacto(true)

      const nav = navigator as NavigatorWithContacts

      if (
        !window.isSecureContext ||
        !nav.contacts ||
        !nav.contacts.getProperties ||
        !nav.contacts.select
      ) {
        alert(
          'Tu navegador/dispositivo no soporta importar contactos desde la web o no está en HTTPS. Puedes llenar los campos manualmente.'
        )
        return
      }

      const propiedadesDisponibles = await nav.contacts.getProperties()

      const propiedadesSolicitadas = ['name', 'tel', 'email', 'address'].filter(
        (prop) => propiedadesDisponibles.includes(prop)
      )

      if (propiedadesSolicitadas.length === 0) {
        alert(
          'Este dispositivo/navegador no expone nombre, teléfono, email o dirección desde el selector de contactos.'
        )
        return
      }

      const contactos = await nav.contacts.select(propiedadesSolicitadas, {
        multiple: false,
      })

      if (!contactos || contactos.length === 0) return

      const contacto = contactos[0]

      const nombre = contacto.name?.[0] || ''
      const telefono = contacto.tel?.[0] || ''
      const email = contacto.email?.[0] || ''
      const direccion = construirDireccion(contacto.address?.[0])

      setForm((prev) => ({
        nombre: nombre || prev.nombre,
        telefono: telefono || prev.telefono,
        email: email || prev.email,
        direccion: direccion || prev.direccion,
      }))
    } catch (error: any) {
      if (error?.name === 'AbortError') return
      alert(
        `No se pudo importar el contacto: ${error?.message || 'Error desconocido'}`
      )
    } finally {
      setImportandoContacto(false)
    }
  }

  const guardarCliente = async () => {
    if (guardando) return

    if (!form.nombre.trim()) {
      alert('El nombre es obligatorio')
      return
    }

    try {
      setGuardando(true)

      const payload = user?.id
        ? {
            nombre: form.nombre.trim(),
            telefono: form.telefono.trim() || null,
            email: form.email.trim() || null,
            direccion: form.direccion.trim() || null,
            user_id: user.id,
          }
        : {
            nombre: form.nombre.trim(),
            telefono: form.telefono.trim() || null,
            email: form.email.trim() || null,
            direccion: form.direccion.trim() || null,
          }

      const { data, error } = await supabase
        .from('clientes')
        .insert([payload])
        .select()
        .single()

      if (error) throw error

      setClientes((prev) => [data as Cliente, ...prev])
      limpiarFormulario()

      const volver = localStorage.getItem(STORAGE_VOLVER_A_VENTAS)

      if (volver === 'true') {
        localStorage.setItem(STORAGE_CLIENTE_CREADO_ID, String(data.id))
        localStorage.removeItem(STORAGE_VOLVER_A_VENTAS)
        navigate('/ventas')
        return
      }

      alert('Cliente guardado correctamente ✅')
    } catch (error: any) {
      alert(`Error guardando cliente: ${error.message}`)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="clientes-page">
      <Header />

      <div className="clientes-wrap">
        <div className="clientes-top">
          <div>
            <h1 className="clientes-title">Clientes</h1>
            <p className="clientes-subtitle">
              Crea clientes nuevos y administra tu lista
            </p>
          </div>

          {localStorage.getItem(STORAGE_VOLVER_A_VENTAS) === 'true' && (
            <button
              type="button"
              className="clientes-secondary-btn"
              onClick={() => {
                localStorage.removeItem(STORAGE_VOLVER_A_VENTAS)
                navigate('/ventas')
              }}
            >
              Volver a ventas
            </button>
          )}
        </div>

        <div className="clientes-grid">
          {/* FORMULARIO */}
          <section className="clientes-card">
            <div className="clientes-card-header">
              <h2>Nuevo Cliente</h2>
            </div>

            <div className="clientes-form">
              <div className="clientes-field">
                <label>Nombre *</label>
                <input
                  type="text"
                  placeholder="Ej: María Pérez"
                  value={form.nombre}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, nombre: e.target.value }))
                  }
                />
              </div>

              <div className="clientes-field">
                <label>Teléfono</label>
                <input
                  type="text"
                  placeholder="Ej: 0412-0000000"
                  value={form.telefono}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, telefono: e.target.value }))
                  }
                />
              </div>

              <div className="clientes-field">
                <label>Email</label>
                <input
                  type="email"
                  placeholder="Ej: cliente@email.com"
                  value={form.email}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                />
              </div>

              <div className="clientes-field">
                <label>Dirección</label>
                <textarea
                  placeholder="Ej: Avenida principal, local 5"
                  value={form.direccion}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, direccion: e.target.value }))
                  }
                />
              </div>

              <div className="clientes-actions">
                <button
                  type="button"
                  className="clientes-primary-btn"
                  onClick={guardarCliente}
                  disabled={guardando}
                >
                  {guardando ? 'GUARDANDO...' : 'Guardar Cliente'}
                </button>

                <button
                  type="button"
                  className="clientes-secondary-btn"
                  onClick={limpiarFormulario}
                >
                  Limpiar
                </button>
              </div>

              <div className="clientes-actions">
                <button
                  type="button"
                  className="clientes-contact-btn"
                  onClick={importarDesdeContactos}
                  disabled={importandoContacto}
                >
                  {importandoContacto
                    ? 'IMPORTANDO CONTACTO...'
                    : 'Importar desde contactos'}
                </button>
              </div>

              {!contactsApiDisponible && (
                <div className="clientes-help">
                  Tu navegador/dispositivo no soporta importar contactos desde la
                  web o no estás en HTTPS. Puedes llenar los campos manualmente.
                </div>
              )}
            </div>
          </section>

          {/* LISTA */}
          <section className="clientes-card">
            <div className="clientes-card-header">
              <h2>Lista de Clientes</h2>
            </div>

            <div className="clientes-field">
              <label>Buscar</label>
              <input
                type="text"
                placeholder="Buscar por nombre, teléfono, email o dirección..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>

            <div className="clientes-list">
              {cargando ? (
                <div className="clientes-empty">Cargando clientes...</div>
              ) : clientesFiltrados.length === 0 ? (
                <div className="clientes-empty">No hay clientes registrados</div>
              ) : (
                clientesFiltrados.map((cliente) => (
                  <div key={String(cliente.id)} className="cliente-row">
                    <div className="cliente-row-main">
                      <strong>{cliente.nombre}</strong>

                      <div className="cliente-row-meta">
                        {cliente.telefono && <span>{cliente.telefono}</span>}
                        {cliente.email && <span>{cliente.email}</span>}
                        {cliente.direccion && <span>{cliente.direccion}</span>}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
