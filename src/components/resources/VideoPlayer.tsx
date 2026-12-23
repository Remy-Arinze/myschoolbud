'use client';

/**
 * A YouTube video played inside Schoolbud: the privacy-enhanced player (no tracking cookies until play),
 * no comments, related videos kept to the same channel, and only the part the teacher chose.
 * The player itself is never covered or changed (YouTube's terms).
 */
export function VideoPlayer({ videoId, title, start, end }: { videoId: string; title: string; start?: number | null; end?: number | null }) {
  const params = new URLSearchParams({ rel: '0', modestbranding: '1', playsinline: '1', iv_load_policy: '3' });
  if (start) params.set('start', String(start));
  if (end) params.set('end', String(end));
  return (
    <div className="relative w-full overflow-hidden rounded-xl bg-black" style={{ aspectRatio: '16 / 9' }}>
      <iframe
        className="absolute inset-0 h-full w-full"
        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params}`}
        title={title}
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
    </div>
  );
}

/** 125 -> "2:05" */
export function clock(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/** "2:05", "125", "1:02:05" -> seconds; empty -> undefined; nonsense -> NaN */
export function parseClock(text: string): number | undefined {
  const t = text.trim();
  if (!t) return undefined;
  if (!/^\d+(:\d{1,2}){0,2}$/.test(t)) return NaN;
  return t.split(':').reduce((acc, part) => acc * 60 + Number(part), 0);
}
