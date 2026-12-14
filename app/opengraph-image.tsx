import { ImageResponse } from 'next/og';
import { CV } from '@/content/cv';

export const alt = `${CV.identity.shortName} · Walk the planet portfolio`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#1C1F4A',
        color: '#F4F1E8',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          width: 240,
          height: 240,
          borderRadius: '50%',
          background: '#7CCF5A',
          border: '8px solid #17161C',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 28,
          boxShadow: '0 12px 0 #17161C',
        }}
      >
        <div
          style={{
            width: 84,
            height: 84,
            borderRadius: 18,
            background: '#FF5A1F',
            border: '6px solid #17161C',
          }}
        />
      </div>
      <div style={{ fontSize: 64, fontWeight: 800, letterSpacing: '0.06em' }}>MOHIT MADHU</div>
      <div
        style={{
          marginTop: 14,
          padding: '10px 24px',
          background: '#F4F1E8',
          color: '#17161C',
          borderRadius: 14,
          border: '4px solid #17161C',
          fontSize: 28,
          fontWeight: 700,
        }}
      >
        {CV.identity.tagline}
      </div>
    </div>,
    { ...size },
  );
}
