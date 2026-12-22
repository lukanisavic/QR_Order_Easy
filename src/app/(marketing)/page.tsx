import { LandingHeader } from "@/components/landing/landing-header";
import { HowItWorks } from "@/components/landing/how-it-works";
import { LandingHero } from "@/components/landing/landing-hero";
import { Features } from "@/components/landing/features";

export default async function Home() {
  return (
    <>
      <LandingHeader />
      <main className="flex flex-1 flex-col">
        <LandingHero />
        <HowItWorks />
        <Features />
      </main>
    </>
  );
}
