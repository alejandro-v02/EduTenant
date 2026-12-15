import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { Rol, UsuarioSesion } from '../tipos/tipos';
import { SesionContext } from './contextoSesion';
import { RolGuard } from './RolGuard';

function sesionDe(rol: Rol | null) {
  const usuario: UsuarioSesion | null = rol && {
    id: 'usuario-1',
    nombre: 'Ana',
    apellido: null,
    email: 'ana@prueba.test',
    rol,
    institucionId: rol === 'superadministrador' ? null : 'institucion-1',
    perfilCompleto: true,
  };
  return {
    usuario,
    rol,
    institucionId: usuario?.institucionId ?? null,
    token: usuario ? 'token' : null,
    cargando: false,
    login: vi.fn(),
    logout: vi.fn(),
    actualizarUsuarioSesion: vi.fn(),
    actualizarToken: vi.fn(),
  };
}

function renderizarEn(ruta: string, rol: Rol | null, rolesPermitidos: Rol[]) {
  return render(
    <SesionContext.Provider value={sesionDe(rol)}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route element={<RolGuard rolesPermitidos={rolesPermitidos} />}>
            <Route path="/profesor" element={<p>Zona del profesor</p>} />
          </Route>
          <Route path="/login" element={<p>Pantalla de ingreso</p>} />
          <Route path="/estudiante" element={<p>Zona del estudiante</p>} />
          <Route path="/coordinador" element={<p>Zona del coordinador</p>} />
        </Routes>
      </MemoryRouter>
    </SesionContext.Provider>,
  );
}

describe('RolGuard', () => {
  it('deja ver la ruta a un usuario con el rol permitido', () => {
    renderizarEn('/profesor', 'profesor', ['profesor']);

    expect(screen.getByText('Zona del profesor')).toBeInTheDocument();
  });

  it('envía al ingreso a quien no ha iniciado sesión', () => {
    renderizarEn('/profesor', null, ['profesor']);

    expect(screen.getByText('Pantalla de ingreso')).toBeInTheDocument();
    expect(screen.queryByText('Zona del profesor')).not.toBeInTheDocument();
  });

  it.each([
    ['estudiante', 'Zona del estudiante'],
    ['coordinador', 'Zona del coordinador'],
  ] as const)('devuelve a un %s a su propio panel', (rol, panel) => {
    renderizarEn('/profesor', rol, ['profesor']);

    expect(screen.getByText(panel)).toBeInTheDocument();
    expect(screen.queryByText('Zona del profesor')).not.toBeInTheDocument();
  });

  it('acepta cualquiera de los roles permitidos', () => {
    renderizarEn('/profesor', 'coordinador', ['profesor', 'coordinador']);

    expect(screen.getByText('Zona del profesor')).toBeInTheDocument();
  });
});
