import type { ReactNode, SVGProps } from "react";

export type LandingIconProps = Omit<SVGProps<SVGSVGElement>, "children">;

/** Shared hand-drawn SVG wrapper; stroke follows the theme via currentColor. */
export function IconBase({ name, children, ...props }: LandingIconProps & { name: string; children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-landing-icon={name}
      {...props}
    >
      {children}
    </svg>
  );
}
