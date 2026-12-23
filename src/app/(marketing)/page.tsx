import { LandingHeader } from "@/components/landing/landing-header";
import { HowItWorks } from "@/components/landing/how-it-works";
import { LandingHero } from "@/components/landing/landing-hero";
import { Features } from "@/components/landing/features";
import { Pricing } from "@/components/landing/pricing";
import { SocialButtons } from "@/components/landing/social-buttons";
import { Faq } from "@/components/landing/faq";
import { ContactForm } from "@/components/landing/contact-form";
import { Disclaimer } from "@/components/landing/disclaimer";

export default async function Home() {
  return (
    <>
      <LandingHeader />
      <main className="flex flex-1 flex-col">
        <LandingHero />
        <HowItWorks />
        <Features />
        <Pricing />
        <Faq />
        <ContactForm />
        <SocialButtons />
        <Disclaimer />
      </main>
    </>
  );
}
