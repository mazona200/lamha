import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { isLang, makeT, type Lang } from "./index";

export const LANG_COOKIE = "lang";

// The language for this request. The cookie is the fast path; it's set on
// sign-in (from the person's or the workspace's choice) and when it changes.
export const getLang = cache(async (): Promise<Lang> => {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : "en";
});

export async function getT() {
  return makeT(await getLang());
}
