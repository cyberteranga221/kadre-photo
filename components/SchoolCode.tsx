"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { slugify } from "@/lib/slug";
import { IArrowRight } from "./Icons";

/** Pour qui n'a pas ouvert le lien de son école ou de son groupe : il tape le code reçu. */
export default function SchoolCode({ hero = false }: { hero?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        // Accepte aussi le lien complet collé tel quel.
        const slug = slugify(v.trim().replace(/^https?:\/\/[^/]+\//, "").split(/[?#]/)[0]);
        if (!slug) return setErr("Entrez le code de votre école ou de votre groupe.");
        start(() => router.push(`/${slug}`));
      }}
    >
      <label className="label" htmlFor="code">{hero ? "Votre école ou votre groupe a un code ?" : "Code de votre école ou de votre groupe"}</label>
      <div className={hero ? "flex gap-1.5 rounded-2xl bg-white p-1.5 focus-within:ring-4 focus-within:ring-sun/60" : "flex flex-col gap-3 sm:flex-row"}>
        <input id="code" className={hero ? "min-h-14 w-full min-w-0 rounded-xl bg-transparent px-3 text-lg text-ink sm:px-4 !outline-none placeholder:text-[#6b7590]" : "field"} value={v} onChange={(e) => { setV(e.target.value); setErr(""); }} autoCapitalize="none" autoComplete="off" spellCheck={false}
          placeholder={hero ? "Entrez le code" : "ex. lycee-des-parcelles"} aria-invalid={!!err || undefined} aria-describedby="code-aide" />
        <button className={`btn ${hero ? "btn-primary px-5 text-lg sm:px-7" : "btn-primary min-w-36 px-6"}`} disabled={busy}>{busy ? <span className="spinner" /> : <>Continuer <IArrowRight className="h-5 w-5" /></>}</button>
      </div>
      {err ? <p className={hero ? "mt-2 font-semibold text-sun" : "err"} role="alert">{err}</p> : null}
      <p id="code-aide" className={`mt-2.5 ${hero ? "text-haze" : "text-sm text-muted"}`}>Il se trouve à la fin du lien que vous avez reçu.</p>
    </form>
  );
}
