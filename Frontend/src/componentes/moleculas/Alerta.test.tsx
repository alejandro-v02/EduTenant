import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Alerta } from './Alerta';

describe('Alerta', () => {
  it('anuncia el mensaje a los lectores de pantalla', () => {
    render(<Alerta tipo="error" mensaje="No se pudo guardar." />);

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo guardar.');
  });

  it.each(['error', 'exito'] as const)('usa el estilo del tipo %s', (tipo) => {
    render(<Alerta tipo={tipo} mensaje="Mensaje" />);

    expect(screen.getByRole('alert')).toHaveClass('alerta', `alerta--${tipo}`);
  });
});
