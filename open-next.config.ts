// Configuration OpenNext pour Cloudflare. Toutes les pages dépendent de l'utilisateur connecté
// (rendu dynamique), donc pas de cache incrémental à stocker.
import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default defineCloudflareConfig();
