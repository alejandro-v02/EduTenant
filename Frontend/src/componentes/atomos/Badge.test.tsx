import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  it.each(['exito', 'advertencia', 'peligro', 'neutro'] as const)('aplica el tono %s', (tono) => {
    render(<Badge tono={tono}>Estado</Badge>);

    expect(screen.getByText('Estado')).toHaveClass('badge', `badge--${tono}`);
  });
});
