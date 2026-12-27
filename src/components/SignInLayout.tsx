import { LockKeyhole } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "../cn";

export type SignInLayoutProps = {
  title: string;
  children: ReactNode;
  loading?: boolean;
  className?: string;
};

export function SignInLayout({ title, children, loading = false, className }: SignInLayoutProps) {
  return (
    <section className={cn("mx-auto grid w-full max-w-[23rem] grid-cols-1 content-start gap-8", className)}>
      <header className="grid justify-items-center gap-4 text-center">
        <LockKeyhole aria-hidden="true" className="size-9" strokeWidth={1.6} />
        <h1 className="text-[2rem] leading-[1.12] font-[650] tracking-[-0.04em] wrap-anywhere">{title}</h1>
      </header>
      <div className={cn("grid min-h-72 grid-cols-1", loading ? "content-center justify-items-center" : "content-end")}>
        {children}
      </div>
    </section>
  );
}
