import { useNavigate, useLocation } from "react-router-dom"
import { useState, useEffect } from "react"

// ✅ HEROICONS
import {
  HomeIcon,
  ShoppingCartIcon,
  ChartBarIcon,
  CubeIcon,
  UserIcon,
  PlusIcon
} from "@heroicons/react/24/solid"

import "./Navbar.css"

export default function Navbar() {

  const navigate = useNavigate()
  const location = useLocation()

  const [open, setOpen] = useState(false)

  const active = (ruta: string) =>
    location.pathname === ruta ? "nav-active" : ""

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  function opciones() {

    const map: any = {

      "/home": [
        { icon: <CubeIcon />, text: "Producto", action: () => navigate("/productos") },
        { icon: <ShoppingCartIcon />, text: "Venta", action: () => navigate("/ventas") },
        { icon: <UserIcon />, text: "Cliente", action: () => navigate("/clientes") }
      ],

      "/ventas": [
        { icon: <UserIcon />, text: "Cliente", action: () => navigate("/clientes") }
      ],

      "/inventario": [
        { icon: <CubeIcon />, text: "Producto", action: () => navigate("/productos") },
        { icon: <CubeIcon />, text: "Servicio", action: () => navigate("/servicios") }
      ]

    }

    return map[location.pathname] || []
  }

  const acciones = opciones()
  const disabled = acciones.length === 0

  return (
    <>
      {/* OVERLAY */}
      {open && (
        <div
          className="fab-backdrop"
          onClick={() => setOpen(false)}
        />
      )}

      {/* FAB */}
      <div className={`fab-container ${open ? "active" : ""}`}>

        {acciones.map((o: any, i: number) => (
          <button
            key={i}
            className={`fab-item fab-${i}`}
            onClick={() => {
              setOpen(false)
              o.action()
            }}
          >
            <div className="icon">{o.icon}</div>
            <small>{o.text}</small>
          </button>
        ))}

        <button
          className={`fab-main ${open ? "open" : ""} ${disabled ? "disabled" : ""}`}
          onClick={() => {
            if (disabled) return
            setOpen(!open)
          }}
        >
          <PlusIcon />
        </button>

      </div>

      {/* NAVBAR */}
      <div className="navbar-pro">

        <button className={`nav-item ${active('/home')}`} onClick={() => navigate('/home')}>
          <HomeIcon />
          <small>Inicio</small>
        </button>

        <button className={`nav-item ${active('/ventas')}`} onClick={() => navigate('/ventas')}>
          <ShoppingCartIcon />
          <small>Ventas</small>
        </button>

        <div className="middle-space"></div>

        <button className={`nav-item ${active('/balance')}`} onClick={() => navigate('/balance')}>
          <ChartBarIcon />
          <small>Balance</small>
        </button>

        <button className={`nav-item ${active('/inventario')}`} onClick={() => navigate('/inventario')}>
          <CubeIcon />
          <small>Inventario</small>
        </button>

      </div>
    </>
  )
}
