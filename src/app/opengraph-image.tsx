import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const alt = 'Schoolbud: run your whole school from one place';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const ROWS: [string, string, string][] = [
  ['English Language', '86', 'A'],
  ['Mathematics', '91', 'A'],
  ['Basic Science', '79', 'A'],
  ['Business Studies', '68', 'B'],
];

export default async function Image() {
  const logo = await readFile(join(process.cwd(), 'public/assets/logos/agora_main.png'));
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`;
  const fontDir = join(process.cwd(), 'public/assets/fonts');
  const [regular, bold] = await Promise.all([
    readFile(join(fontDir, 'Acumin-RPro.otf')),
    readFile(join(fontDir, 'Acumin-BdPro.otf')),
  ]);

  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: '#ffffff', color: '#0B1B3A', fontFamily: 'Acumin' }}>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '72px 56px 72px 80px', width: 660 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoSrc} width={44} height={40} alt="" />
            <span style={{ fontSize: 30, fontWeight: 700 }}>Schoolbud</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 70, fontWeight: 700, lineHeight: 1.0, letterSpacing: -2 }}>Run your whole school from one place</span>
            <span style={{ fontSize: 28, color: '#3A4A66', marginTop: 24, lineHeight: 1.35 }}>
              Results, school fees, timetables and admissions for Nigerian schools.
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', flex: 1, alignItems: 'center', justifyContent: 'center', background: '#F6F8FB' }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              width: 400,
              padding: 32,
              background: '#ffffff',
              borderRadius: 8,
              boxShadow: '0 24px 48px -20px rgba(11,27,58,0.35)',
              border: '1px solid #DDE4EE',
              transform: 'rotate(-2deg)',
            }}
          >
            <span style={{ fontSize: 20, fontWeight: 700 }}>Greenfield Model College</span>
            <span style={{ fontSize: 15, color: '#6B7A93', marginTop: 4, paddingBottom: 14, borderBottom: '3px solid #0B1B3A' }}>
              First term report, JSS 2B
            </span>
            {ROWS.map(([s, t, g]) => (
              <div key={s} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18, padding: '10px 0', borderBottom: '1px solid #DDE4EE' }}>
                <span>{s}</span>
                <span style={{ display: 'flex', gap: 24 }}>
                  <span style={{ fontWeight: 700 }}>{t}</span>
                  <span style={{ fontWeight: 700, color: '#007FFF', width: 18 }}>{g}</span>
                </span>
              </div>
            ))}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 18, fontSize: 18 }}>
              <span style={{ color: '#6B7A93' }}>Position</span>
              <span style={{ fontWeight: 700, color: '#C98A00' }}>3rd of 41</span>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: 'Acumin', data: regular, weight: 400, style: 'normal' },
        { name: 'Acumin', data: bold, weight: 700, style: 'normal' },
      ],
    },
  );
}
