import React from 'react';

/**
 * The app's logo: a chrome interlocking-loop mark (public/images/brand-logo.png) on a charcoal square.
 * The image already includes its dark background, so it is shown as a full tile: give it the tile's size.
 */
export function BrandMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/images/brand-logo.png" width={size} height={size} alt="iPlanet CEC Connect logo" className={`block shrink-0 object-cover ${className}`} draggable={false} />;
}

/** Hanging black ribbon flush with the top edge of the header, shared across Navbar and Home page. */
export function BrandRibbon({ interactive = false }: { interactive?: boolean }) {
  return (
    <div className="self-start flex items-start shrink-0">
      <div
        style={{ clipPath: 'polygon(0 0, 100% 0, 100% 78%, 50% 100%, 0 78%)' }}
        className={`w-12 h-[60px] pt-2 pb-3.5 flex items-center justify-center bg-[linear-gradient(180deg,#18181b_0%,#27272a_32%,#18181b_68%,#09090b_100%)] shadow-[inset_0_4px_6px_-2px_rgba(0,0,0,0.45)] drop-shadow-sm ${
          interactive ? 'transition-transform duration-150 origin-top group-hover:scale-105' : ''
        }`}
      >
        <BrandMark size={36} className="rounded-lg" />
      </div>
    </div>
  );
}
