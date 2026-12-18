'use client';

import React from 'react';
import { Building2 } from 'lucide-react';
import { EmbeddedPortal } from '@/components/EmbeddedPortal';

export default function CompanyCrmPage() {
  return (
    <EmbeddedPortal
      title="Company CRM"
      subtitle="carecrm.iplanet.one · Sign in with your company CRM credentials"
      url="https://carecrm.iplanet.one/"
      icon={<Building2 className="h-4 w-4" />}
    />
  );
}
