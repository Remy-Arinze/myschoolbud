import Image from 'next/image';

/**
 * Schools that agreed to appear on the website (GET /public/schools).
 * Everything here renders nothing when the list is empty, so the page looks
 * finished today and fills in as schools join.
 */

export type ShowcaseSchool = {
  id: string;
  name: string;
  logo: string | null;
  city: string | null;
  state: string | null;
  quote: string | null;
  quoteBy: string | null;
};

export async function getShowcaseSchools(): Promise<ShowcaseSchool[]> {
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
  try {
    const res = await fetch(`${base}/public/schools`, {
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json?.data) ? json.data : [];
  } catch {
    // A slow or offline API must never hold up or break the marketing page
    return [];
  }
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !/^(of|the|and)$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

const CLOUDINARY = /^https:\/\/res\.cloudinary\.com\//;

/** A school's crest: its logo, or initials in the same ring style the report card uses. */
export function SchoolCrest({ school, size = 36, onInk = false }: { school: ShowcaseSchool; size?: number; onInk?: boolean }) {
  const ring = onInk ? 'ring-mk-ink' : 'ring-white';
  if (school.logo && CLOUDINARY.test(school.logo)) {
    return (
      <span className={`relative inline-block shrink-0 overflow-hidden rounded-full bg-white ring-2 ${ring}`} style={{ width: size, height: size }}>
        <Image src={school.logo} alt="" fill sizes={`${size}px`} className="object-contain p-0.5" />
      </span>
    );
  }
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full border-2 border-mk-blue bg-white font-extrabold text-mk-blue ring-2 ${ring}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }}
    >
      {initials(school.name)}
    </span>
  );
}

const place = (s: ShowcaseSchool) => [s.city, s.state].filter(Boolean)[0];

/** One line under the hero buttons: crests plus who uses Schoolbud. */
export function HeroSchoolsLine({ schools }: { schools: ShowcaseSchool[] }) {
  if (!schools.length) return null;
  const [first] = schools;
  const others = schools.length - 1;
  const where = place(first);

  return (
    <div className="mt-8 flex items-center gap-4 border-t border-mk-rule pt-6">
      <div className="flex -space-x-2.5" aria-hidden>
        {schools.slice(0, 5).map((s) => (
          <SchoolCrest key={s.id} school={s} size={36} />
        ))}
      </div>
      <p className="text-[0.95rem] leading-snug text-mk-body">
        In use at <span className="font-semibold text-mk-ink">{first.name}</span>
        {where && others === 0 ? `, ${where}` : ''}
        {others > 0 ? (
          <>
            {' '}and <span className="font-semibold text-mk-ink">{others} other {others === 1 ? 'school' : 'schools'}</span>
          </>
        ) : null}
        .
      </p>
    </div>
  );
}

/** Testimonials in the schools' own words. One quote gets the full width; two or three share it. */
export function SchoolQuotes({ schools }: { schools: ShowcaseSchool[] }) {
  const quoted = schools.filter((s) => s.quote).slice(0, 3);
  if (!quoted.length) return null;
  const single = quoted.length === 1;

  return (
    <section aria-labelledby="quotes-title" className="border-t border-mk-rule py-24 md:py-32">
      <div className={`mk-wrap ${single ? 'grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16' : ''}`}>
        <h2 id="quotes-title" className="max-w-2xl text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.75rem]">
          What schools say
        </h2>
        <div className={single ? '' : `mt-14 grid gap-x-12 gap-y-14 ${quoted.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'}`}>
          {quoted.map((s) => (
            <figure key={s.id}>
              <blockquote
                className={`font-semibold leading-[1.3] tracking-[-0.015em] text-mk-ink ${single ? 'text-[1.6rem] md:text-[2.1rem]' : 'text-[1.25rem] md:text-[1.4rem]'}`}
              >
                <span aria-hidden className="text-mk-blue">“</span>
                {s.quote}
                <span aria-hidden className="text-mk-blue">”</span>
              </blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                <SchoolCrest school={s} size={44} />
                <span className="text-[0.95rem] leading-snug">
                  {s.quoteBy && <span className="block font-semibold text-mk-ink">{s.quoteBy}</span>}
                  <span className="block text-mk-muted">
                    {s.name}
                    {place(s) ? `, ${place(s)}` : ''}
                  </span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
