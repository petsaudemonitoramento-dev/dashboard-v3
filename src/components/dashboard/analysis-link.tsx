"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LoaderCircle } from "lucide-react";

export function AnalysisLink({ href }: { href: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Link href={href} className="module-detail-link" aria-busy={pending}
      onNavigate={(event) => {
        event.preventDefault();
        if (!pending) startTransition(() => router.push(href));
      }}>
      {pending ? <span className="inline-flex items-center gap-1" role="status"><LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Abrindo…</span> : "Abrir análise"}
    </Link>
  );
}
