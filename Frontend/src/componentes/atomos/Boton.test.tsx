import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Boton } from './Boton';

describe('Boton', () => {
  it('muestra su contenido y responde al clic', async () => {
    const alHacerClic = vi.fn();
    render(<Boton onClick={alHacerClic}>Guardar</Boton>);

    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(alHacerClic).toHaveBeenCalledTimes(1);
  });

  it('usa la variante primaria y el ancho automático por defecto', () => {
    render(<Boton>Guardar</Boton>);

    expect(screen.getByRole('button')).toHaveClass('boton', 'boton--primario', 'boton--auto');
  });

  it('aplica la variante y el ancho indicados', () => {
    render(
      <Boton variante="secundario" ancho="completo">
        Cancelar
      </Boton>,
    );

    expect(screen.getByRole('button')).toHaveClass('boton--secundario', 'boton--completo');
  });

  it('mientras carga queda bloqueado, avisa que está ocupado y oculta el texto', async () => {
    const alHacerClic = vi.fn();
    render(
      <Boton cargando onClick={alHacerClic}>
        Guardar
      </Boton>,
    );
    const boton = screen.getByRole('button');

    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText('Guardar')).not.toBeInTheDocument();

    await userEvent.click(boton);
    expect(alHacerClic).not.toHaveBeenCalled();
  });

  it('no está ocupado cuando no carga', () => {
    render(<Boton>Guardar</Boton>);

    expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByRole('button')).toBeEnabled();
  });

  it('respeta el atributo disabled', () => {
    render(<Boton disabled>Guardar</Boton>);

    expect(screen.getByRole('button')).toBeDisabled();
  });
});
