import type { ReactNode } from "react";
import { cx } from "@/utils/cx";

const TONES = {
  good: "bg-success-secondary text-success-primary",
  bad: "bg-error-secondary text-error-primary",
  neutral: "bg-secondary text-tertiary",
};

export function Badge({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <span className={cx("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", TONES[tone])}>{children}</span>;
}
