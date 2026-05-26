import { useNavigate, useLocation } from "react-router-dom"
import { useState, useEffect } from "react"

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
        { icon: <CubeIcon className="icon" />, text: "Producto", action: () => navigate("/productos") },
        { icon: <ShoppingCartIcon className="icon" />, text: "Venta", action: () => navigate("/ventas") },
        { icon: <UserIcon className="icon" />, text: "Cliente", action: () => navigate("/clientes") }
      ]
    }
    return map[location.pathname] || []
  }

  const acciones = opciones()
  const disabled = acciones.length === 0

  return (
    <>
      {open && <div className="fab-backdrop" onClick={() => setOpen(false)} />}

      <div className={`fab-container ${open ? "active" : ""}`}>

        {acciones.map((o: any, i: number) => (
          <button key={i} className={`fab-item fab-${i}`} onClick={() => o.action()}>
            {o.icon}
            <small>{o.text}</small>
          </button>
        ))}

        <button
          className={`fab-main ${open ? "open" : ""} ${disabled ? "disabled" : ""}`}
          onClick={() => !disabled && setOpen(!open)}
        >
          <PlusIcon className="icon-main" />
        </button>

      </div>

      <div className="navbar-pro">

        <button className={`nav-item ${active('/home')}`} onClick={() => navigate('/home')}>
          <HomeIcon className="icon" />
          <small>Inicio</small>
        </button>

        <button className={`nav-item ${active('/ventas')}`} onClick={() => navigate('/ventas')}>
          <ShoppingCartIcon className="icon" />
          <small>Ventas</small>
        </button>

        <div className="middle-space"></div>

        <button className={`nav-item ${active('/balance')}`} onClick={() => navigate('/balance')}>
          <ChartBarIcon className="icon" />
          <small>Balance</small>
        </button>

        <button className={`nav-item ${active('/inventario')}`} onClick={() => navigate('/inventario')}>
          <CubeIcon className="icon" />
          <small>Inventario</small>
        </button>

      </div>
    </>
  )
}