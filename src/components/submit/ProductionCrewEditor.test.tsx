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

    fireEvent.click(screen.getByRole('button', { name: '+ طراح صحنه' }));

    const roleInput = screen.getByLabelText('سمت عضو عوامل شماره 1') as HTMLInputElement;
    const nameInput = screen.getByLabelText('نام عضو عوامل شماره 1') as HTMLInputElement;
    expect(roleInput.value).toBe('طراح صحنه');

    fireEvent.change(nameInput, { target: { value: 'منوچهر شجاع' } });
    expect(JSON.parse(screen.getByTestId('crew-json').textContent || '[]')).toEqual([
      { role: 'طراح صحنه', name: 'منوچهر شجاع' },
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'حذف عضو عوامل شماره 1' }));
    expect(JSON.parse(screen.getByTestId('crew-json').textContent || '[]')).toEqual([]);
  });
});
