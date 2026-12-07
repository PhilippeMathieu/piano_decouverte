// Version de l'appli (affichée aux parents, jointe aux signalements) : le commit, fixé au déploiement.
const env = import.meta.env as Record<string, string | undefined>;
const sha = (env.VITE_APP_VERSION || 'dev').slice(0, 7);
export const APP_VERSION = sha;
