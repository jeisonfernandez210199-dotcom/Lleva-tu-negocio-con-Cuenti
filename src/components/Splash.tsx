import { useEffect, useState } from "react"
import "./Splash.css"

export default function Splash() {

  const [hide, setHide] = useState(false)

    useEffect(() => {
        const t = setTimeout(() => {
              setHide(true)
                  }, 1500) // animación final

                      return () => clearTimeout(t)
                        }, [])

                          return (
                              <div className={`splash-container ${hide ? "fade-out" : ""}`}>
                                    
                                          <div className="splash-glow"></div>

                                                <div className="splash-content">
                                                        <h1 className="logo">CUENTI</h1>
                                                                <div className="loader"></div>
                                                                      </div>

                                                                          </div>
                                                                            )
                                                                            }
                                                                            