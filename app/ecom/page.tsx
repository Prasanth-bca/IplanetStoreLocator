'use client';

import React from 'react';
import { ShoppingBag } from 'lucide-react';
import { EmbeddedPortal } from '@/components/EmbeddedPortal';

export default function EcomPage() {
  return (
    <EmbeddedPortal
      title="ECOM"
      subtitle="admin.shopify.com · iPlanet.One Shopify Orders"
      url="https://admin.shopify.com/store/iplanet-one/orders/19601808785717"
      icon={<ShoppingBag className="h-4 w-4" />}
      iconTintClass="bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
      blockedReason="admin.shopify.com cannot be embedded inside an iframe because Shopify sends the security header X-Frame-Options: SAMEORIGIN. Browser security blocks framing cross-origin sites with this header."
    />
  );
}
