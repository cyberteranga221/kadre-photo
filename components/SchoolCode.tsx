"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { slugify } from "@/lib/slug";
import { IArrowRight } from "./Icons";

/** Pour l'élève qui n'a pas ouvert le lien de son école : il tape le nom ou le code reçu. */
export default function SchoolCode() {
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
        if (!slug) return setErr("Entrez le code donné par votre école.");
        start(() => router.push(`/${slug}`));
      }}
    >
      <label className="label" htmlFor="code">Code de votre école</label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input id="code" className="field" value={v} onChange={(e) => { setV(e.target.value); setErr(""); }} autoCapitalize="none" autoComplete="off" spellCheck={false}
          placeholder="ex. lycee-des-parcelles" aria-invalid={!!err || undefined} aria-describedby="code-aide" />
        <button className="btn btn-primary min-w-36 px-6" disabled={busy}>{busy ? <span className="spinner" /> : <>Continuer <IArrowRight className="h-5 w-5" /></>}</button>
      </div>
      {err ? <p className="err" role="alert">{err}</p> : null}
      <p id="code-aide" className="mt-2 text-sm text-muted">Il se trouve à la fin du lien envoyé par votre école.</p>
    </form>
  );
}
