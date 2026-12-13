import { ACTIVITIES, DOMAINS } from '../data/club';

const ACCENT = '#b8ff2c';

export function MissionSection() {
  return (
    <section
      id="mission"
      aria-labelledby="mission-heading"
      className="bg-page-about text-[#eef4ff] border-t border-[#eef4ff]/10 px-5 sm:px-10 pt-16 sm:pt-24 pb-20 sm:pb-28"
    >
      <div className="max-w-7xl mx-auto">
        {/* Mission and vision */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] gap-8 lg:gap-16">
          <h2
            id="mission-heading"
            className="font-display text-[30px] sm:text-[36px] font-bold leading-[1.05] tracking-tight"
          >
            Our mission,
            <br />
            together.
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 sm:gap-12">
            <div>
              <h3 className="text-[14px] font-semibold text-[#eef4ff]">Mission</h3>
              <p className="mt-3 text-[15.5px] leading-relaxed text-[#eef4ff]/70">
                Give every student at RUAS a place to learn AI by building it. No copied
                tutorials and no shortcuts, just curiosity, real projects and people who help
                each other improve.
              </p>
              <p className="mt-6 text-[15.5px] font-semibold leading-[1.9]">
                <span
                  className="box-decoration-clone px-1.5 py-0.5 text-[#050816]"
                  style={{ backgroundColor: ACCENT }}
                >
                  Ask when you're stuck. Share what you learn. Show what you build.
                </span>
              </p>
            </div>
            <div>
              <h3 className="text-[14px] font-semibold text-[#eef4ff]">Vision</h3>
              <p className="mt-3 text-[15.5px] leading-relaxed text-[#eef4ff]/70">
                A club where a first-year who has never trained a model and a final-year
                researcher sit at the same table, and both leave having learned something.
                Not just better engineers, but better thinkers.
              </p>
            </div>
          </div>
        </div>

        {/* Domains */}
        <div className="mt-20 sm:mt-28 border-t border-[#eef4ff]/10 pt-12 sm:pt-16 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)] gap-8 lg:gap-16">
          <h2 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight">
            Domains we love
          </h2>
          <div>
            <p className="text-[18px] sm:text-[21px] leading-snug text-[#eef4ff]/85 max-w-2xl">
              One club, many directions. Pick a track to start with, then move between them as
              your interests grow.
            </p>
            <ul className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8">
              {DOMAINS.map((d) => (
                <li
                  key={d}
                  className="group flex items-center justify-between border-t border-[#eef4ff]/12 py-3.5 text-[15px] text-[#eef4ff]/90 hover:text-[#b8ff2c] transition-colors"
                >
                  {d}
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full opacity-0 transition-opacity group-hover:opacity-100"
                    style={{ backgroundColor: ACCENT }}
                  />
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Activities */}
        <div className="mt-20 sm:mt-28">
          <h2 className="font-display text-[26px] sm:text-[30px] font-bold tracking-tight">
            Activities
          </h2>
          <ol className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#eef4ff]/12 border border-[#eef4ff]/12">
            {ACTIVITIES.map((a, i) => (
              <li
                key={a.title}
                className="group bg-[#050816]/90 p-6 sm:p-7 flex flex-col min-h-[230px] transition-colors hover:bg-[#050816]"
              >
                <span className="font-mono text-[11px] tracking-[0.2em] text-[#eef4ff]/45">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className="mt-auto pt-10 font-display text-[22px] font-bold tracking-tight">
                  {a.title}
                </h3>
                <p className="mt-1 text-[13px] font-medium" style={{ color: ACCENT }}>
                  {a.label}
                </p>
                <p className="mt-3 text-[14px] leading-relaxed text-[#eef4ff]/65">{a.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
