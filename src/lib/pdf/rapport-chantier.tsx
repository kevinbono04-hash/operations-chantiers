import { Document, Image, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import { date as formaterDate } from "@/lib/format";
import type { DonneesRapportChantier } from "@/lib/pdf/donnees-rapport";
import { nettoyer } from "@/lib/pdf/lettre-offre";

// Rapport hebdomadaire de chantier : avancement, photos de la semaine, problèmes,
// budget sans marge ni prix de vente. Fabriqué dans le navigateur (D-044).

const bleu = "#0b3a6e";
const styles = StyleSheet.create({
  page: { paddingTop: 40, paddingBottom: 56, paddingHorizontal: 40, fontSize: 9.5, fontFamily: "Helvetica", lineHeight: 1.4, color: "#1a1a1a" },
  haut: { flexDirection: "row", justifyContent: "space-between", marginBottom: 18 },
  enteteNom: { fontSize: 11, fontFamily: "Helvetica-Bold", color: bleu },
  gris: { color: "#555" },
  titre: { fontSize: 15, fontFamily: "Helvetica-Bold", color: bleu, textAlign: "right" },
  section: { marginTop: 14 },
  h2: { fontSize: 11, fontFamily: "Helvetica-Bold", color: bleu, borderBottomWidth: 1, borderColor: bleu, paddingBottom: 2, marginBottom: 6 },
  ligne: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2, borderBottomWidth: 0.5, borderColor: "#e5e5e5" },
  puce: { flexDirection: "row", paddingVertical: 1.5 },
  barre: { height: 6, backgroundColor: "#e5e7eb", borderRadius: 3, marginVertical: 4 },
  barreReel: { height: 6, backgroundColor: bleu, borderRadius: 3 },
  grille: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  photo: { width: 162, marginBottom: 4 },
  image: { width: 162, height: 122, objectFit: "cover", borderRadius: 3 },
  legende: { fontSize: 7.5, color: "#555", marginTop: 2 },
  pied: { position: "absolute", bottom: 24, left: 40, right: 40, fontSize: 8, color: "#888", flexDirection: "row", justifyContent: "space-between" },
});

const pct = (n: number | null) => (n === null ? "—" : `${Math.round(n)} %`);
const montant = (n: number | null) => (n === null ? "—" : nettoyer(new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n)));

export function blobRapportChantier(d: DonneesRapportChantier): Promise<Blob> {
  return pdf(documentRapport(d)).toBlob();
}

function Puces({ elements, vide }: { elements: string[]; vide: string }) {
  if (elements.length === 0) return <Text style={styles.gris}>{vide}</Text>;
  return (
    <View>
      {elements.map((e, i) => (
        <View key={i} style={styles.puce}>
          <Text style={{ width: 10 }}>•</Text>
          <Text style={{ flex: 1 }}>{nettoyer(e)}</Text>
        </View>
      ))}
    </View>
  );
}

function documentRapport(d: DonneesRapportChantier) {
  const [nom, ...coordonnees] = nettoyer(d.entete).split("\n");
  const titre = `Rapport de chantier ${d.ref}`;
  return (
    <Document title={titre} author={nom} language="fr">
      <Page size="A4" style={styles.page}>
        <View style={styles.haut}>
          <View>
            <Text style={styles.enteteNom}>{nom}</Text>
            {coordonnees.slice(0, 3).map((l, i) => (
              <Text key={i} style={styles.gris}>
                {l}
              </Text>
            ))}
          </View>
          <View>
            <Text style={styles.titre}>Rapport hebdomadaire</Text>
            <Text style={[styles.gris, { textAlign: "right" }]}>
              Semaine du {formaterDate(d.debut)} au {formaterDate(d.fin)}
            </Text>
          </View>
        </View>

        <Text style={{ fontSize: 12, fontFamily: "Helvetica-Bold" }}>
          {d.ref} · {nettoyer(d.nom)}
        </Text>
        {d.adresse && <Text style={styles.gris}>{nettoyer(d.adresse)}</Text>}
        <Text style={styles.gris}>
          {d.statut ?? ""} · du {formaterDate(d.dateDebut)} au {formaterDate(d.dateFinPrevue)}
          {d.responsable ? ` · conduite : ${nettoyer(d.responsable)}` : ""}
        </Text>

        <View style={styles.section}>
          <Text style={styles.h2}>Avancement</Text>
          <Text>
            {pct(d.avancementReel)} réalisé · {pct(d.avancementPrevu)} prévu à date
            {(d.joursRetard ?? 0) > 0 ? ` · ${d.joursRetard} jours de retard estimés` : " · dans les temps"}
          </Text>
          <View style={styles.barre}>
            <View style={[styles.barreReel, { width: `${Math.max(0, Math.min(100, d.avancementReel ?? 0))}%` }]} />
          </View>
          {d.lots.map((l, i) => (
            <View key={i} style={styles.ligne}>
              <Text>{nettoyer(l.nom)}</Text>
              <Text>{pct(l.avancement)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.h2}>Travaux de la semaine</Text>
          <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 2 }}>Terminés</Text>
          <Puces elements={d.tachesTerminees} vide="Aucune tâche terminée cette semaine." />
          <Text style={{ fontFamily: "Helvetica-Bold", marginTop: 6, marginBottom: 2 }}>En cours</Text>
          <Puces
            elements={d.tachesEnCours.map((t) => `${t.titre}${t.statut === "Bloquée" ? " (bloquée)" : t.avancement !== null ? ` (${Math.round(t.avancement)} %)` : ""}`)}
            vide="Aucune tâche en cours."
          />
          <Text style={{ fontFamily: "Helvetica-Bold", marginTop: 6, marginBottom: 2 }}>Semaine prochaine</Text>
          <Puces elements={d.tachesAVenir.map((t) => `${t.titre}${t.debut ? ` (à partir du ${formaterDate(t.debut)})` : ""}`)} vide="Rien de prévu." />
        </View>

        <View style={styles.section}>
          <Text style={styles.h2}>Problèmes</Text>
          <Puces
            elements={d.problemesOuverts.map((p) => `${p.titre}${p.gravite ? ` · ${p.gravite}` : ""}${p.zone ? ` · ${p.zone}` : ""}`)}
            vide="Aucun problème ouvert."
          />
          {d.problemesResolus.length > 0 && (
            <>
              <Text style={{ fontFamily: "Helvetica-Bold", marginTop: 6, marginBottom: 2 }}>Résolus cette semaine</Text>
              <Puces elements={d.problemesResolus} vide="" />
            </>
          )}
        </View>

        {d.notes.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.h2}>Journal</Text>
            {d.notes.map((n, i) => (
              <Text key={i} style={{ marginBottom: 3 }}>
                <Text style={{ fontFamily: "Helvetica-Bold" }}>{formaterDate(n.date)} : </Text>
                {nettoyer(n.texte)}
              </Text>
            ))}
          </View>
        )}

        {d.budget && (
          <View style={styles.section} wrap={false}>
            <Text style={styles.h2}>Budget travaux</Text>
            <View style={styles.ligne}>
              <Text>Budget</Text>
              <Text>{montant(d.budget.budget)}</Text>
            </View>
            <View style={styles.ligne}>
              <Text>Dépensé</Text>
              <Text>{montant(d.budget.depense)}</Text>
            </View>
            <View style={styles.ligne}>
              <Text>Engagé</Text>
              <Text>{montant(d.budget.engage)}</Text>
            </View>
            <View style={styles.ligne}>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>Reste</Text>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{montant(d.budget.reste)}</Text>
            </View>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.h2}>Photos de la semaine</Text>
          {d.photos.length === 0 ? (
            <Text style={styles.gris}>Aucune photo cette semaine.</Text>
          ) : (
            <View style={styles.grille}>
              {d.photos.map((p, i) => (
                <View key={i} style={styles.photo} wrap={false}>
                  {/* eslint-disable-next-line jsx-a11y/alt-text -- image de PDF, pas de HTML */}
                  <Image src={p.url} style={styles.image} />
                  <Text style={styles.legende}>{nettoyer([p.date ? formaterDate(p.date) : null, p.legende].filter(Boolean).join(" · "))}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.pied} fixed>
          <Text>{titre}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
