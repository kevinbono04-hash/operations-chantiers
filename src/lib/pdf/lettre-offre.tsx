import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";

// Lettre d'offre d'achat (docs/fusion.md : « On reprend »). Le texte vient du modèle
// « lettre_offre_achat » et l'en-tête du modèle « entete_documents » (Paramètres → Modèles).

const styles = StyleSheet.create({
  page: { paddingTop: 56, paddingBottom: 56, paddingHorizontal: 64, fontSize: 10.5, fontFamily: "Helvetica", lineHeight: 1.5, color: "#1a1a1a" },
  entete: { marginBottom: 36 },
  enteteLigne: { fontSize: 10, color: "#444" },
  enteteNom: { fontSize: 12, fontFamily: "Helvetica-Bold", color: "#0b3a6e" },
  destinataire: { marginLeft: "55%", marginBottom: 28 },
  date: { marginLeft: "55%", marginBottom: 24 },
  objet: { fontFamily: "Helvetica-Bold", marginBottom: 18 },
  paragraphe: { marginBottom: 9 },
  pied: { position: "absolute", bottom: 28, left: 64, right: 64, fontSize: 8, color: "#888", textAlign: "center" },
});

export type DonneesLettre = {
  entete: string;
  destinataire: string[];
  lieuDate: string;
  objet: string;
  corps: string;
  reference: string;
};

/** Le texte des polices PDF standard ne connaît pas les espaces fines insécables. */
export function nettoyer(texte: string): string {
  return texte.replace(/[  ]/g, " ");
}

/** Construit le PDF de la lettre (Buffer prêt à être renvoyé). */
export function pdfLettreOffre(d: DonneesLettre): Promise<Buffer> {
  return renderToBuffer(lettre(d));
}

function lettre(d: DonneesLettre) {
  const [nom, ...lignes] = nettoyer(d.entete).split("\n");
  return (
    <Document title={`Offre d'achat ${d.reference}`} author={nom} language="fr">
      <Page size="A4" style={styles.page}>
        <View style={styles.entete}>
          <Text style={styles.enteteNom}>{nom}</Text>
          {lignes.map((l, i) => (
            <Text key={i} style={styles.enteteLigne}>
              {l}
            </Text>
          ))}
        </View>
        <View style={styles.destinataire}>
          {d.destinataire.map((l, i) => (
            <Text key={i}>{nettoyer(l)}</Text>
          ))}
        </View>
        <Text style={styles.date}>{nettoyer(d.lieuDate)}</Text>
        <Text style={styles.objet}>{nettoyer(d.objet)}</Text>
        {nettoyer(d.corps)
          .split(/\n{2,}/)
          .map((p, i) => (
            <Text key={i} style={styles.paragraphe}>
              {p}
            </Text>
          ))}
        <Text style={styles.pied} fixed>
          {`Réf. ${d.reference}`}
        </Text>
      </Page>
    </Document>
  );
}
