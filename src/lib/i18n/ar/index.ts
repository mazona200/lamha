import type { Dict } from "../index";
import customize from "./customize";
import pages1 from "./pages1";
import pages2 from "./pages2";
import publicPages from "./public";
import shell from "./shell";
import widgets from "./widgets";

// Arabic, merged from one file per area of the app (keeps edits separate).
export const AR: Dict = { ...publicPages, ...pages2, ...pages1, ...customize, ...widgets, ...shell };
