'use client';

import React from 'react';
import { Receipt } from 'lucide-react';
import { EmbeddedPortal } from '@/components/EmbeddedPortal';

export default function InvoicesPage() {
  return (
    <EmbeddedPortal
      title="Invoices"
      subtitle="consolidated.eshopaid.com · eShopaid Billing & Invoices"
      url="https://consolidated.eshopaid.com/shopaid/authpages/Login.aspx"
      icon={<Receipt className="h-4 w-4" />}
      iconTintClass="bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400"
      blockedReason="consolidated.eshopaid.com cannot be embedded inside an iframe because the eShopaid server sends the security header X-Frame-Options: SAMEORIGIN. Browser security blocks framing cross-origin sites with this header."
    />
  );
}
