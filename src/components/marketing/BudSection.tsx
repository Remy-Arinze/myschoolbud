'use client';

import { useState } from 'react';
import { Flame } from 'lucide-react';

const DECKS = [
  { name: 'Algebraic expressions', cards: 24, due: 6 },
  { name: 'Photosynthesis', cards: 18, due: 0 },
  { name: 'Parts of speech', cards: 30, due: 3 },
];

function BudPhone() {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className="mx-auto w-full max-w-[340px] rounded-[34px] bg-mk-ink p-2.5 shadow-[0_30px_60px_-25px_rgba(11,27,58,.55)]">
      <div className="overflow-hidden rounded-[26px] bg-mk-paper">
        <div className="flex items-center justify-between px-5 pb-3 pt-5">
          <div>
            <p className="text-[11px] text-mk-muted">Hi Adaeze</p>
            <p className="text-[17px] font-bold text-mk-ink">Review with Nova</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-mk-rule">
            <Flame aria-hidden className="h-3.5 w-3.5" />
            12 days
          </span>
        </div>

        <div className="px-4">
          <div className="mk-flip h-[190px]" data-flipped={flipped}>
            <div className="mk-flip-inner relative h-full w-full">
              <div className="mk-flip-face absolute inset-0 flex flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-mk-rule">
                <p className="text-[11px] text-mk-muted">Algebraic expressions, card 3 of 6</p>
                <p className="my-auto text-center text-[17px] font-semibold leading-snug text-mk-ink">What is the coefficient of x in 7x + 3?</p>
              </div>
              <div className="mk-flip-face mk-flip-back absolute inset-0 flex flex-col rounded-2xl bg-mk-blue p-5 text-white">
                <p className="text-[11px] text-white/75">Answer</p>
                <p className="my-auto text-center text-[40px] font-extrabold leading-none">7</p>
                <p className="text-center text-[11px] text-white/80">The number multiplying x.</p>
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            {flipped ? (
              <>
                <button type="button" onClick={() => setFlipped(false)} className="mk-btn mk-btn-quiet h-10 text-[13px]">Again</button>
                <button type="button" onClick={() => setFlipped(false)} className="mk-btn mk-btn-primary h-10 text-[13px]">Got it</button>
              </>
            ) : (
              <button type="button" onClick={() => setFlipped(true)} className="mk-btn mk-btn-primary col-span-2 h-10 text-[13px]">
                Show answer
              </button>
            )}
          </div>
        </div>

        <ul className="mt-5 border-t border-mk-rule bg-white px-5 py-2">
          {DECKS.map((d) => (
            <li key={d.name} className="flex items-center justify-between border-b border-mk-rule/70 py-2.5 text-[12px] last:border-b-0">
              <span>
                <span className="block font-semibold text-mk-ink">{d.name}</span>
                <span className="text-mk-muted">{d.cards} cards</span>
              </span>
              <span className={d.due ? 'font-semibold text-mk-blue' : 'text-mk-muted'}>{d.due ? `${d.due} to review` : 'All done'}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function BudSection() {
  return (
    <section id="bud" aria-labelledby="bud-title" className="scroll-mt-20 bg-mk-paper py-24 md:py-32">
      <div className="mk-wrap grid items-center gap-14 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-20">
        <div>
          <h2 id="bud-title" className="text-[2rem] font-extrabold leading-[1.08] text-mk-ink md:text-[2.75rem]">
            A study partner in every student’s pocket
          </h2>
          <p className="mt-5 max-w-[38rem] text-lg leading-relaxed text-mk-body">
            Bud turns what students are learning into flashcards, short summaries and practice quizzes, then nudges them to review a little each week.
            Students keep a streak going, and can even give their Bud a name of its own.
          </p>
          <ul className="mt-6 space-y-2.5">
            {[
              'Flashcards and quizzes on any topic they’re studying',
              'Short summaries for revision before exams',
              'Works on any phone, no app to install',
            ].map((p) => (
              <li key={p} className="flex gap-3 text-[0.98rem] text-mk-ink">
                <span aria-hidden className="mt-[0.6em] h-[2px] w-3 shrink-0 bg-mk-blue" />
                {p}
              </li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-mk-muted">Try the card. This one’s Bud is called Nova.</p>
        </div>
        <BudPhone />
      </div>
    </section>
  );
}
