import type { StoreKind } from "../db";
import { salla } from "./salla";
import { shopify } from "./shopify";
import { hungerstation } from "./hungerstation";
import { talabat } from "./talabat";
import type { StoreConnector } from "./types";
import { woocommerce } from "./woocommerce";
import { zid } from "./zid";

export const storeConnectors: Record<StoreKind, StoreConnector> = { shopify, woocommerce, salla, zid, talabat, hungerstation };
