"use client";

import { Reveal, useInViewport } from "@/components/landing/MotionPrimitives";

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
  const { ref, inViewport } = useInViewport("80px 0px");

  return (
    <section
      ref={ref}
      className="border-y border-white/[0.06] bg-[#08090A] py-14"
    >
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <Reveal>
          <p className="text-balance text-center text-sm font-medium text-[#F7F8F8]">
            Built with the craft of the world&apos;s best product teams.
          </p>
          <p className="mt-1 text-pretty text-center text-sm text-[#62666D]">
            Designed for high-velocity engineering organizations, from
            early-stage startups to scale.
          </p>
        </Reveal>

        {/* Smooth Compositor Marquee (pauses automatically on hover and when off-screen) */}
        <Reveal delay={90} className="mt-10">
          <div className="nexus-marquee-mask overflow-hidden py-1">
            <div
              data-paused={!inViewport}
              className="nexus-marquee-track items-center gap-12 sm:gap-16"
            >
              {[0, 1].map((loopIndex) => (
                <div
                  key={loopIndex}
                  aria-hidden={loopIndex === 1}
                  className="flex shrink-0 items-center gap-12 pr-12 sm:gap-16 sm:pr-16"
                >
                  {TEAMS.map((name) => (
                    <span
                      key={`${loopIndex}-${name}`}
                      className="select-none text-[15px] font-semibold tracking-tight text-white/35 transition-colors duration-200 hover:text-white/80"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
