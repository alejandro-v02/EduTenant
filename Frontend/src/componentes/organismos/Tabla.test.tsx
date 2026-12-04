import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Tabla } from './Tabla';
import type { ColumnaTabla } from './Tabla';

interface Fila {
  id: string;
  nombre: string;
  edad: number;
}

const columnas: ColumnaTabla<Fila>[] = [
  { encabezado: 'Nombre', render: (fila) => fila.nombre },
  { encabezado: 'Edad', render: (fila) => <strong>{fila.edad} años</strong> },
];

const datos: Fila[] = [
  { id: '1', nombre: 'Ana', edad: 15 },
  { id: '2', nombre: 'Luis', edad: 16 },
];

describe('Tabla', () => {
  it('muestra los encabezados y una fila por cada elemento', () => {
    render(<Tabla columnas={columnas} datos={datos} claveFila={(fila) => fila.id} />);

    expect(screen.getAllByRole('columnheader').map((celda) => celda.textContent)).toEqual(['Nombre', 'Edad']);
    expect(screen.getAllByRole('row')).toHaveLength(3); // encabezado + 2 filas
  });

  it('dibuja cada celda con la función render de su columna', () => {
    render(<Tabla columnas={columnas} datos={datos} claveFila={(fila) => fila.id} />);
    const primeraFila = screen.getAllByRole('row')[1];

    expect(within(primeraFila).getByText('Ana')).toBeInTheDocument();
    expect(within(primeraFila).getByText('15 años').tagName).toBe('STRONG');
  });

  it('muestra un mensaje en lugar de la tabla cuando no hay datos', () => {
    render(<Tabla columnas={columnas} datos={[]} claveFila={(fila) => fila.id} />);

    expect(screen.getByText('No hay datos para mostrar.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('permite personalizar el mensaje de tabla vacía', () => {
    render(
      <Tabla columnas={columnas} datos={[]} claveFila={(fila) => fila.id} mensajeVacio="Aún no hay estudiantes." />,
    );

    expect(screen.getByText('Aún no hay estudiantes.')).toBeInTheDocument();
  });
});
