import { LandingHeader } from "@/components/landing/landing-header";
import { LandingHero } from "@/components/landing/landing-hero";
import { VenueStory } from "@/components/landing/venue-story";
import { HowItWorks } from "@/components/landing/how-it-works";
import { Features } from "@/components/landing/features";
import { Pricing } from "@/components/landing/pricing";
import { Faq } from "@/components/landing/faq";
import { ContactSection } from "@/components/landing/contact-section";
import { Disclaimer } from "@/components/landing/disclaimer";

export default async function Home() {
  return (
    <div className="landing theme-brand flex flex-1 flex-col text-[18px] leading-normal">
      <LandingHeader />
      <main className="flex flex-1 flex-col">
        <LandingHero />
        <VenueStory />
        <HowItWorks />
        <Features />
        <Pricing />
        <Faq />
        <ContactSection />
      </main>
      <Disclaimer />
    </div>
  );
}
