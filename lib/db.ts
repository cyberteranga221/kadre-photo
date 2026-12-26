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

/** Photo urgente : commande directe d'un particulier, payée par Wave. */
export type Express = {
  enabled: boolean;
  /** Prix des photos, sans la livraison. */
  price: number;
  copies: number;
  delay: string;
  /** Adresse de retrait ; vide : pas de retrait. */
  pickup: string;
  zones: { name: string; fee: number }[];
};
export type Settings = { wave_number: string; wave_name: string; wave_link: string; contact_phone: string; express: Express };

export async function getSettings(): Promise<Settings> {
  const [s] = await sql<Settings[]>`
    select wave_number, wave_name, wave_link, contact_phone, express from kadre.settings where id = 1`;
  return s;
}

/** Avec l'adresse e-mail de l'admin : ne jamais l'envoyer à une page publique. */
export async function getAdminSettings(): Promise<Settings & { notify_email: string }> {
  const [s] = await sql<(Settings & { notify_email: string })[]>`
    select wave_number, wave_name, wave_link, contact_phone, express, notify_email from kadre.settings where id = 1`;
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

const hasWave = (s: Settings) => !!(s.wave_number || s.wave_link);

/** L'élève peut-il envoyer une demande pour cette école ? */
export function isOpen(school: School, settings: Settings) {
  return school.accepting && (!school.online_payment || hasWave(settings));
}

/** Les photos urgentes sont-elles ouvertes et entièrement réglées ? */
export function expressOpen(s: Settings) {
  const x = s.express;
  return x.enabled && x.price > 0 && hasWave(s) && (!!x.pickup || x.zones.length > 0);
}
