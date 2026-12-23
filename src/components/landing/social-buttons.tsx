import { getTranslations } from "next-intl/server";
import { getSiteConfig } from "@/config/site";
import { buildSocialLinks } from "@/lib/landing/social";
import { InstagramIcon, ViberIcon, WhatsappIcon } from "./icons";

const ICONS = { instagram: InstagramIcon, whatsapp: WhatsappIcon, viber: ViberIcon } as const;
const NAMES = { instagram: "Instagram", whatsapp: "WhatsApp", viber: "Viber" } as const;

export async function SocialButtons() {
  const t = await getTranslations("Landing");
  const links = buildSocialLinks(getSiteConfig());
  if (links.length === 0) return null;
  return (
    <section aria-labelledby="social-title" className="flex justify-center px-4 pb-8 sm:px-8">
      <div className="w-full max-w-md text-center">
        <h2 id="social-title" className="text-lg font-semibold">
          {t("social.title")}
        </h2>
        <ul className="mt-3 flex flex-wrap justify-center gap-3">
          {links.map((l) => {
            const Icon = ICONS[l.key];
            return (
              <li key={l.key}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid={`social-${l.key}`}
                  aria-label={t(`social.open.${l.key}`)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2"
                >
                  <Icon />
                  {NAMES[l.key]}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
