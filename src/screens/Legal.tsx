// Mentions légales et crédits. Éditeur non professionnel : identité communiquée à l'hébergeur (LCEN, art. 1-1).
import { APP_VERSION } from '../core/version';
import { go } from '../ui/bits';

export function Legal() {
  return (
    <div class="page legal" style={{ maxWidth: '760px' }}>
      <div class="top">
        <button class="btn round" aria-label="Retour" onClick={() => go('#/parents')}>
          ←
        </button>
        <h1>Mentions légales</h1>
      </div>
      <div class="card">
        <h2>Éditeur</h2>
        <p>
          Piano découverte est publiée par un particulier, à titre non professionnel et gratuit. Conformément à l’article 1-1 de la loi
          n° 2004-575 du 21 juin 2004 pour la confiance dans l’économie numérique, son identité a été communiquée à l’hébergeur.
        </p>
        <h2>Hébergeur</h2>
        <p>GitHub, Inc. (GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</p>

        <h2>Données personnelles</h2>
        <ul>
          <li>Aucune donnée n’est collectée : pas de compte, pas de publicité, pas de statistiques, pas de cookie.</li>
          <li>Prénoms, progression et réglages restent sur cet appareil. Effacer les données du site les supprime.</li>
          <li>Le micro sert seulement à reconnaître les notes jouées, sur l’appareil, pendant les exercices au piano. Le son n’est ni enregistré ni envoyé.</li>
          <li>
            Exception choisie par vous : « Signaler un problème » prépare un message (description, version, modèle d’appareil, réglages,
            journal des derniers écrans et notes entendues, et si vous le demandez 15 s de son du micro). Vous l’envoyez vous-même, à qui vous voulez.
          </li>
        </ul>

        <h2>Crédits</h2>
        <ul>
          <li>
            Piano : Salamander Grand Piano V3, Alexander Holm, licence{' '}
            <a href="https://creativecommons.org/licenses/by/3.0/deed.fr" target="_blank" rel="noopener noreferrer">
              Creative Commons BY 3.0
            </a>
            . Échantillons choisis (une note sur trois, deux nuances) et convertis en MP3.
          </li>
          <li>Batterie et percussions : Versilian Community Sample Library (VCSL), domaine public (CC0).</li>
          <li>
            Notes et clés sur la portée : police Bravura, Steinberg Media Technologies, licence SIL Open Font License 1.1.
          </li>
          <li>Polices Baloo 2 (Ek Type) et Andika (SIL International), licence SIL Open Font License 1.1.</li>
          <li>Chansons : airs traditionnels et œuvres du domaine public, arrangés pour l’appli.</li>
        </ul>
        <h2>Propriété</h2>
        <p>Les textes, exercices, dessins (dont Croche, la mascotte) et le code de l’appli appartiennent à son éditeur.</p>
      </div>
      <p class="version" style={{ marginTop: '14px' }}>
        Version {APP_VERSION}
      </p>
    </div>
  );
}
