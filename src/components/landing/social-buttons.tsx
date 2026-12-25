import { getTranslations } from "next-intl/server";
import { getSiteConfig } from "@/config/site";
import { buildSocialLinks } from "@/lib/landing/social";
import { InstagramIcon, MailIcon, PhoneIcon, WhatsappIcon } from "./icons";

const ICONS = { email: MailIcon, phone: PhoneIcon, instagram: InstagramIcon, whatsapp: WhatsappIcon } as const;

/** Kontakt ikonice (AS-194): mejl, poziv, Instagram, WhatsApp; vrijednosti samo iz okruženja. */
export async function SocialButtons() {
  const t = await getTranslations("Landing");
  const links = buildSocialLinks(getSiteConfig());
  if (links.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-3.5" aria-label={t("social.label")}>
      {links.map((l) => {
        const Icon = ICONS[l.key];
        const external = l.key === "instagram" || l.key === "whatsapp";
        return (
          <li key={l.key}>
            <a
              href={l.href}
              target={external ? "_blank" : undefined}
              rel={external ? "noopener noreferrer" : undefined}
              data-testid={`social-${l.key}`}
              aria-label={t(`social.open.${l.key}`)}
              className="flex size-[60px] items-center justify-center rounded-[18px] bg-brand-navy text-white hover:bg-brand-navy-soft"
            >
              <Icon className="size-7" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
