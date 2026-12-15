export interface Sesion {
  id: string;
  usuarioId: string;
  /** Versión de sesión del usuario cuando se abrió; un cambio de contraseña la deja atrás. */
  version: number;
  expiraEn: Date;
  /** Momento en que se cambió por una nueva al renovarse. */
  reemplazadaEn: Date | null;
  /** Momento en que se cerró a propósito. */
  revocadaEn: Date | null;
}

export interface DatosNuevaSesion {
  usuarioId: string;
  version: number;
  tokenHash: string;
  expiraEn: Date;
}

/** Puerto de las sesiones renovables. Del token sólo se guarda su hash. */
export abstract class SesionRepositorio {
  abstract crear(datos: DatosNuevaSesion): Promise<void>;
  abstract buscarPorHash(tokenHash: string): Promise<Sesion | null>;
  abstract marcarReemplazada(id: string, cuando: Date): Promise<void>;
  abstract revocar(id: string, cuando: Date): Promise<void>;
  abstract revocarTodas(usuarioId: string, cuando: Date): Promise<void>;
  abstract eliminarVencidas(usuarioId: string, ahora: Date): Promise<void>;
}
