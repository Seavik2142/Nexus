const TEAMS = [
  "Vercel",
  "Raycast",
  "Stripe",
  "Ramp",
  "Cursor",
  "Retool",
  "Perplexity",
  "Remote",
];

export function TrustedByStrip() {
  return (
    <section className="border-y border-white/[0.06] bg-[#08090A] py-14">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <p className="text-center text-sm font-medium text-[#F7F8F8]">
          Built with the craft of the world&apos;s best product teams.
        </p>
        <p className="mt-1 text-center text-sm text-[#62666D]">
          Designed for high-velocity engineering organizations, from early-stage
          startups to scale.
        </p>

        <div className="mt-10 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-4">
          {TEAMS.map((name) => (
            <div
              key={name}
              className="flex items-center justify-center text-[15px] font-semibold tracking-tight text-white/35 transition duration-200 hover:text-white/75"
            >
              {name}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
