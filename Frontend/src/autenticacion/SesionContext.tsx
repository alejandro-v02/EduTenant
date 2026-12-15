import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { EstadoCargando } from '../componentes/moleculas/EstadoCargando';
import { SesionContext } from './contextoSesion';
import type { SesionContextValor } from './contextoSesion';
import { cerrarSesion, iniciarSesion as iniciarSesionApi, renovarSesion } from '../servicios/serviciosAuth';
import { establecerToken, registrarManejadorExpiracion, registrarManejadorRenovacion } from '../servicios/tokenStore';
import type { RespuestaLogin, UsuarioSesion } from '../tipos/tipos';

/**
 * El token de acceso vive sólo en memoria (nunca en localStorage/sessionStorage). Al recargar la
 * página se recupera con la cookie `httpOnly` de renovación, que JavaScript no puede leer.
 */
export function SesionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [restaurando, setRestaurando] = useState(true);

  const aplicarSesion = useCallback((sesion: RespuestaLogin) => {
    setUsuario(sesion.usuario);
    setToken(sesion.tokenAcceso);
    establecerToken(sesion.tokenAcceso);
  }, []);

  const limpiarSesion = useCallback(() => {
    setUsuario(null);
    setToken(null);
    establecerToken(null);
  }, []);

  const logout = useCallback(() => {
    limpiarSesion();
    // Sin conexión la cookie caducará sola: no se bloquea el cierre en este navegador.
    cerrarSesion().catch(() => undefined);
  }, [limpiarSesion]);

  useEffect(() => {
    registrarManejadorExpiracion(limpiarSesion);
    registrarManejadorRenovacion(aplicarSesion);
  }, [limpiarSesion, aplicarSesion]);

  useEffect(() => {
    renovarSesion()
      .then(aplicarSesion)
      .catch(() => undefined)
      .finally(() => setRestaurando(false));
  }, [aplicarSesion]);

  const login = useCallback(
    async (email: string, clave: string) => {
      setCargando(true);
      try {
        const respuesta = await iniciarSesionApi(email, clave);
        aplicarSesion(respuesta);
        return respuesta.usuario;
      } finally {
        setCargando(false);
      }
    },
    [aplicarSesion],
  );

  const actualizarUsuarioSesion = useCallback((cambios: Partial<UsuarioSesion>) => {
    setUsuario((previo) => (previo ? { ...previo, ...cambios } : previo));
  }, []);

  const actualizarToken = useCallback((nuevo: string) => {
    setToken(nuevo);
    establecerToken(nuevo);
  }, []);

  const valor = useMemo<SesionContextValor>(
    () => ({
      usuario,
      rol: usuario?.rol ?? null,
      institucionId: usuario?.institucionId ?? null,
      token,
      cargando,
      login,
      logout,
      actualizarUsuarioSesion,
      actualizarToken,
    }),
    [usuario, token, cargando, login, logout, actualizarUsuarioSesion, actualizarToken],
  );

  // Hasta saber si había una sesión no se pintan las rutas: evitaría mandar al login por error.
  if (restaurando) {
    return <EstadoCargando />;
  }

  return <SesionContext.Provider value={valor}>{children}</SesionContext.Provider>;
}
