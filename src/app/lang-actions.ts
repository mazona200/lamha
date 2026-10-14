"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { isLang } from "@/lib/i18n";

// Language switch on the public pages (landing, sign-in, legal), before anyone
// is signed in. After sign-in the person's or workspace's choice takes over.
export async function setPublicLang(fd: FormData) {
  const v = fd.get("lang");
  if (!isLang(v)) return;
  (await cookies()).set("lang", v, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/", "layout");
}
