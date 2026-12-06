import { FinalCtaAndFooter } from "@/components/landing/FinalCtaAndFooter";
import { HeroSection } from "@/components/landing/HeroSection";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { PillarsSection } from "@/components/landing/PillarsSection";
import { ProductShowcaseSections } from "@/components/landing/ProductShowcaseSections";
import { TrustedByStrip } from "@/components/landing/TrustedByStrip";

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-[#08090A] text-[#F7F8F8]">
      <LandingNavbar />
      <main>
        <HeroSection />
        <TrustedByStrip />
        <PillarsSection />
        <ProductShowcaseSections />
        <FinalCtaAndFooter />
      </main>
    </div>
  );
}
