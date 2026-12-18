'use client';

import React from 'react';
import { Wrench } from 'lucide-react';
import { EmbeddedPortal } from '@/components/EmbeddedPortal';

export default function GsxPage() {
  return (
    <EmbeddedPortal
      title="GSX"
      subtitle="gsx2.apple.com · Apple Global Service Exchange"
      url="https://gsx2.apple.com/login"
      icon={<Wrench className="h-4 w-4" />}
      iconTintClass="bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200"
      blockedReason="gsx2.apple.com cannot be embedded inside an iframe because Apple's server sends the security header X-Frame-Options: SAMEORIGIN (and returns HTTP 401 when unauthenticated). Browser security blocks framing cross-origin sites with this header."
    />
  );
}
