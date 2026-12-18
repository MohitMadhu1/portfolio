import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

/** Home-screen icon for iPhones (Safari does not use the SVG tab icon): the same orange "M" tile. */
export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', background: '#F2692B' }}>
      <svg width="180" height="180" viewBox="4 4 24 24">
        <path d="M8 23V9h3.2L16 16l4.8-7H24v14h-3.4v-8.2L16 21.2l-4.6-6.4V23z" fill="#FFF8EE" />
      </svg>
    </div>,
    size,
  );
}
