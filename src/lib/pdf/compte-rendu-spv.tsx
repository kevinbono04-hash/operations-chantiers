import { Document, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import { nettoyer } from "@/lib/pdf/lettre-offre";

// Compte rendu PDF aux investisseurs d'un SPV (phase 7e, D-088) : règles de partage et
// répartition des gains par investisseur. Fabriqué dans le navigateur (D-044).

export type DonneesCompteRenduSpv = {
  reference: string;
  titre: string;
  societe: string;
  date: string;
  nature: string;
  benefice: string;
  regles: string;
  lignes: { nom: string; apport: string; part: string; prioritaire: string; surplus: string; gain: string; recoit: string; rendement: string }[];
  total: { apport: string; gain: string; recoit: string };
  operateur: string;
};

const bleu = "#0b3a6e";
const styles = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 56, paddingHorizontal: 48, fontSize: 9.5, fontFamily: "Helvetica", lineHeight: 1.45, color: "#1a1a1a" },
  societe: { fontSize: 12, fontFamily: "Helvetica-Bold", color: bleu },
  titre: { fontSize: 16, fontFamily: "Helvetica-Bold", marginTop: 18 },
  sousTitre: { color: "#555", marginBottom: 16 },
  encadre: { borderWidth: 1, borderColor: "#d0d7e2", borderRadius: 4, padding: 10, marginBottom: 16 },
  ligne: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#d0d7e2", paddingVertical: 4 },
  entete: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: bleu, paddingVertical: 4, fontFamily: "Helvetica-Bold", color: bleu },
  totalLigne: { flexDirection: "row", paddingVertical: 4, fontFamily: "Helvetica-Bold" },
  nom: { width: "22%" },
  nombre: { width: "11.14%", textAlign: "right" },
  note: { marginTop: 14, color: "#555", fontSize: 8.5 },
  pied: { position: "absolute", bottom: 28, left: 48, right: 48, fontSize: 8, color: "#888", textAlign: "center" },
});

const COLONNES: [keyof DonneesCompteRenduSpv["lignes"][number], string][] = [
  ["apport", "Apport"],
  ["part", "Part"],
  ["prioritaire", "Prioritaire"],
  ["surplus", "Surplus"],
  ["gain", "Gain"],
  ["recoit", "Reçoit"],
  ["rendement", "Rendement"],
];

export function blobCompteRenduSpv(d: DonneesCompteRenduSpv): Promise<Blob> {
  return pdf(document(d)).toBlob();
}

function document(d: DonneesCompteRenduSpv) {
  const t = (s: string) => nettoyer(s);
  return (
    <Document title={`Compte rendu investisseurs ${d.reference}`} author={t(d.societe)} language="fr">
      <Page size="A4" style={styles.page}>
        <Text style={styles.societe}>{t(d.societe)}</Text>
        <Text style={styles.titre}>Compte rendu aux investisseurs</Text>
        <Text style={styles.sousTitre}>{t(`${d.reference} · ${d.titre} · ${d.date}`)}</Text>
        <View style={styles.encadre}>
          <Text>{t(`Bénéfice ${d.nature} de l'opération : ${d.benefice}`)}</Text>
          <Text>{t(d.regles)}</Text>
        </View>
        <View style={styles.entete}>
          <Text style={styles.nom}>Investisseur</Text>
          {COLONNES.map(([, libelle]) => (
            <Text key={libelle} style={styles.nombre}>
              {libelle}
            </Text>
          ))}
        </View>
        {d.lignes.map((l, i) => (
          <View key={i} style={styles.ligne} wrap={false}>
            <Text style={styles.nom}>{t(l.nom)}</Text>
            {COLONNES.map(([cle]) => (
              <Text key={cle} style={styles.nombre}>
                {t(l[cle])}
              </Text>
            ))}
          </View>
        ))}
        <View style={styles.totalLigne}>
          <Text style={styles.nom}>Total</Text>
          <Text style={styles.nombre}>{t(d.total.apport)}</Text>
          <Text style={styles.nombre} />
          <Text style={styles.nombre} />
          <Text style={styles.nombre} />
          <Text style={styles.nombre}>{t(d.total.gain)}</Text>
          <Text style={styles.nombre}>{t(d.total.recoit)}</Text>
          <Text style={styles.nombre} />
        </View>
        <Text style={styles.note}>{t(`Rémunération de l'opérateur sur le surplus : ${d.operateur}.`)}</Text>
        <Text style={styles.note}>
          {t(
            "Chacun récupère d'abord son apport, puis le rendement prioritaire au prorata de la durée de son apport ; le surplus est ensuite partagé selon les règles ci-dessus. Document d'information, sans valeur contractuelle.",
          )}
        </Text>
        <Text style={styles.pied} fixed>
          {t(`${d.reference} · ${d.societe}`)}
        </Text>
      </Page>
    </Document>
  );
}
