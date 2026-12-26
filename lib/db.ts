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

export type Settings = { wave_number: string; wave_name: string; wave_link: string; contact_phone: string };

export async function getSettings(): Promise<Settings> {
  const [s] = await sql<Settings[]>`
    select wave_number, wave_name, wave_link, contact_phone from kadre.settings where id = 1`;
  return s;
}

export type School = {
  id: string;
  slug: string;
  name: string;
  /** Photos par élève. */
  copies: number;
  /** Par élève : payé par l'école, ou par l'élève si online_payment. */
  price_fcfa: number;
  /** true : l'élève paie par Wave sur le site ; false : l'école encaisse. */
  online_payment: boolean;
  accepting: boolean;
  message: string;
};

export async function getSchool(slug: string): Promise<School | undefined> {
  const [s] = await sql<School[]>`
    select id, slug, name, copies, price_fcfa, online_payment, accepting, message
    from kadre.schools where slug = ${slug}`;
  return s;
}

/** L'élève peut-il envoyer une demande pour cette école ? */
export function isOpen(school: School, settings: Settings) {
  return school.accepting && (!school.online_payment || !!(settings.wave_number || settings.wave_link));
}
