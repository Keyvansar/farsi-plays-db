import React, { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import ProductionCrewEditor from './ProductionCrewEditor';
import type { ProductionCrewMember } from '../../types';

function ControlledWrapper({ initial = [] }: { initial?: ProductionCrewMember[] }) {
  const [members, setMembers] = useState<ProductionCrewMember[]>(initial);
  return (
    <div>
      <ProductionCrewEditor idPrefix="test" members={members} onChange={setMembers} />
      <output data-testid="crew-json">{JSON.stringify(members)}</output>
    </div>
  );
}

describe('ProductionCrewEditor', () => {
  it('supports quick-adding a crew role, editing name, and removing rows', () => {
    render(<ControlledWrapper />);

    const addButton = screen.getByRole('button', { name: 'افزودن عامل' });
    expect(addButton.className).toContain('min-h-[44px]');
    expect(addButton.className).toContain('dark:bg-elevated');

    fireEvent.click(screen.getByRole('button', { name: '+ طراح صحنه' }));

    const roleInput = screen.getByLabelText('سمت عضو عوامل شماره 1') as HTMLInputElement;
    const nameInput = screen.getByLabelText('نام عضو عوامل شماره 1') as HTMLInputElement;
    expect(roleInput.value).toBe('طراح صحنه');
    expect(roleInput.className).toContain('min-h-[44px]');
    expect(roleInput.className).toContain('dark:bg-canvas/65');

    fireEvent.change(nameInput, { target: { value: 'منوچهر شجاع' } });
    expect(JSON.parse(screen.getByTestId('crew-json').textContent || '[]')).toEqual([
      { role: 'طراح صحنه', name: 'منوچهر شجاع' },
    ]);

    const deleteButton = screen.getByRole('button', { name: 'حذف عضو عوامل شماره 1' });
    expect(deleteButton.className).toContain('min-h-[44px]');
    expect(deleteButton.className).toContain('dark:bg-elevated');

    fireEvent.click(deleteButton);
    expect(JSON.parse(screen.getByTestId('crew-json').textContent || '[]')).toEqual([]);
  });
});
