import "server-only";
import postgres from "postgres";

declare global {
  // eslint-disable-next-line no-var
  var __kadreSql: ReturnType<typeof postgres> | undefined;
}

function make() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL manquant");
  return postgres(url, {
    ssl: "require",
    prepare: false, // pooler en mode transaction
    max: 3,
    idle_timeout: 20,
    connect_timeout: 15,
    connection: { search_path: "kadre" },
  });
}

export const sql = globalThis.__kadreSql ?? make();
if (process.env.NODE_ENV !== "production") globalThis.__kadreSql = sql;

export type Offer = { copies: number; price: number };

export type Settings = {
  school_name: string;
  price_fcfa: number;
  /** true : paiement Wave sur le site ; false : déjà payé en espèces. */
  online_payment: boolean;
  wave_number: string;
  wave_name: string;
  wave_link: string;
  offers: Offer[];
  classes: string[];
  copies_per_student: number;
  accepting: boolean;
  message: string;
};

export async function getSettings(): Promise<Settings> {
  const [s] = await sql<Settings[]>`
    select school_name, price_fcfa, online_payment, wave_number, wave_name, wave_link, offers, classes,
           copies_per_student, accepting, message
    from kadre.settings where id = 1`;
  return s;
}

export type Status = "pending" | "approved" | "rejected" | "printed";
