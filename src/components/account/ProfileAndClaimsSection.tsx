import React from 'react';
import ProfessionalProfilePanel, { type ProfilePanelUser } from './ProfessionalProfilePanel';
import PersonClaimsPanel from './PersonClaimsPanel';
import type { PersonProfileClaim, PersonRole, UserAccountProfile } from '../../types';

interface ProfileAndClaimsSectionProps {
  user: ProfilePanelUser;
  profile: UserAccountProfile | null;
  claims: PersonProfileClaim[];
  initialClaimPerson?: string;
  initialClaimRole?: PersonRole;
}

export default function ProfileAndClaimsSection({
  user,
  profile,
  claims,
  initialClaimPerson = '',
  initialClaimRole = 'playwright',
}: ProfileAndClaimsSectionProps) {
  return (
    <div className="space-y-6">
      <ProfessionalProfilePanel user={user} profile={profile} />
      <PersonClaimsPanel
        userId={user.id}
        claims={claims}
        initialClaimPerson={initialClaimPerson}
        initialClaimRole={initialClaimRole}
      />
    </div>
  );
}
