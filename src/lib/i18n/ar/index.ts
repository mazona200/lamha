import type { Dict } from "../index";
import customize from "./customize";
import pages1 from "./pages1";
import pages2 from "./pages2";
import publicPages from "./public";
import shell from "./shell";
import widgets from "./widgets";
import exploration from "./exploration";
import delivery from "./delivery";
import war from "./war";
import stores from "./stores";
import features from "./features";
import creatives from "./creatives";
import flow from "./flow";
import controls from "./controls";

// Arabic, merged from one file per area of the app (keeps edits separate).
// Creatives comes first so it never overrides a string another area already translated.
export const AR: Dict = { ...flow, ...controls, ...creatives, ...features, ...stores, ...war, ...delivery, ...publicPages, ...pages2, ...pages1, ...customize, ...widgets, ...shell, ...exploration };
