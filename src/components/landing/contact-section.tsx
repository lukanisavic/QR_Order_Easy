import { getTranslations } from "next-intl/server";
import { ContactForm } from "./contact-form";
import { SocialButtons } from "./social-buttons";
import { CONTAINER, H2 } from "./styles";

export async function ContactSection() {
  const t = await getTranslations("Landing");
  return (
    <section id="contact" aria-labelledby="contact-title" className="bg-white">
      <div className={`${CONTAINER} flex flex-wrap gap-x-20 gap-y-12 py-[100px]`}>
        <div className="min-w-0 flex-[1_1_360px]">
          <h2 id="contact-title" className={H2}>
            {t("contact.title")}
          </h2>
          <p className="mb-7 mt-[18px] text-[20px]">{t("contact.subtitle")}</p>
          <SocialButtons />
        </div>
        <div className="min-w-0 flex-[1_1_460px]">
          <ContactForm />
        </div>
      </div>
    </section>
  );
}
