import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { PRODUCTION_CREW_ROLE_SUGGESTIONS } from '../../constants/editionConstants';
import type { ProductionCrewMember } from '../../types';

interface ProductionCrewEditorProps {
  members: ProductionCrewMember[];
  onChange: (next: ProductionCrewMember[]) => void;
  idPrefix: string;
  maxMembers?: number;
}

const QUICK_ROLES = ['طراح صحنه', 'طراح لباس', 'طراح نور', 'آهنگساز', 'دراماتورژ'];

const inputClass =
  'w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 border border-border-strong rounded-lg text-xs sm:text-sm bg-surface dark:bg-canvas/65 text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20 transition-colors';

export default function ProductionCrewEditor({
  members,
  onChange,
  idPrefix,
  maxMembers = 50,
}: ProductionCrewEditorProps) {
  const listId = `${idPrefix}-crew-roles`;
  const canAdd = members.length < maxMembers;

  const addMember = (presetRole = '') => {
    if (!canAdd) return;
    onChange([...members, { role: presetRole, name: '' }]);
  };

  const updateMember = (idx: number, field: keyof ProductionCrewMember, value: string) => {
    onChange(members.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
  };

  const removeMember = (idx: number) => {
    onChange(members.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="block text-xs font-semibold text-ink">
          عوامل اجرایی (اختیاری)
        </span>
        <button
          type="button"
          disabled={!canAdd}
          onClick={() => addMember()}
          className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg bg-surface dark:bg-elevated hover:bg-accent-soft border border-border-strong hover:border-accent/40 text-xs font-semibold text-accent disabled:opacity-50 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
          <span>افزودن عامل</span>
        </button>
      </div>

      <datalist id={listId}>
        {PRODUCTION_CREW_ROLE_SUGGESTIONS.map((role) => (
          <option key={role} value={role}>{role}</option>
        ))}
      </datalist>

      {members.length === 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-ink-muted">افزودن سریع:</span>
          {QUICK_ROLES.map((role) => (
            <button
              key={role}
              type="button"
              onClick={() => addMember(role)}
              className="min-h-[40px] sm:min-h-[32px] px-2.5 py-1 rounded-lg border border-border bg-surface dark:bg-elevated hover:border-accent/50 hover:text-accent text-xs text-ink-muted transition-colors cursor-pointer"
            >
              + {role}
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-2">
          {members.map((member, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto] gap-2 items-center">
              <input
                type="text"
                list={listId}
                aria-label={`سمت عضو عوامل شماره ${idx + 1}`}
                value={member.role}
                onChange={(e) => updateMember(idx, 'role', e.target.value)}
                className={inputClass}
                placeholder="سمت (مثلاً طراح صحنه، آهنگساز)"
              />
              <input
                type="text"
                aria-label={`نام عضو عوامل شماره ${idx + 1}`}
                value={member.name}
                onChange={(e) => updateMember(idx, 'name', e.target.value)}
                className={inputClass}
                placeholder="نام و نام خانوادگی"
              />
              <button
                type="button"
                onClick={() => removeMember(idx)}
                aria-label={`حذف عضو عوامل شماره ${idx + 1}`}
                title="حذف"
                className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] inline-flex items-center justify-center rounded-lg border border-border bg-surface dark:bg-elevated text-ink-muted hover:text-danger hover:border-danger/40 hover:bg-danger-soft transition-colors cursor-pointer justify-self-end sm:justify-self-auto"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
