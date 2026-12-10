import { Document, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import { sousTotauxParLot, totalLigne, totauxDevis } from "@/lib/calculs/devis";
import { date as formaterDate } from "@/lib/format";
import { nettoyer } from "@/lib/pdf/lettre-offre";
import type { DonneesDevisPdf } from "@/lib/pdf/donnees-devis";

// Devis et avenants à notre en-tête (modèle « entete_documents »), mentions du modèle
// « mentions_devis ». Fabriqué dans le navigateur, comme la lettre d'offre (D-044).
// Le coût interne n'apparaît jamais sur le document remis au client.

const bleu = "#0b3a6e";
const styles = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 64, paddingHorizontal: 48, fontSize: 9.5, fontFamily: "Helvetica", lineHeight: 1.4, color: "#1a1a1a" },
  haut: { flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  enteteNom: { fontSize: 12, fontFamily: "Helvetica-Bold", color: bleu },
  gris: { color: "#555" },
  titre: { fontSize: 16, fontFamily: "Helvetica-Bold", color: bleu, textAlign: "right" },
  client: { marginLeft: "55%", marginBottom: 20 },
  objet: { marginBottom: 14 },
  ligneTitres: { flexDirection: "row", borderBottomWidth: 1, borderColor: bleu, paddingBottom: 4, fontFamily: "Helvetica-Bold", color: bleu },
  ligne: { flexDirection: "row", paddingVertical: 4, borderBottomWidth: 0.5, borderColor: "#ddd" },
  lot: { flexDirection: "row", paddingTop: 8, paddingBottom: 3, fontFamily: "Helvetica-Bold" },
  cDesignation: { flex: 1, paddingRight: 8 },
  cQte: { width: 58, textAlign: "right" },
  cUnite: { width: 40, paddingLeft: 6 },
  cPu: { width: 70, textAlign: "right" },
  cTotal: { width: 78, textAlign: "right" },
  totaux: { marginTop: 14, marginLeft: "50%" },
  totalLigne: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  totalFort: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, borderTopWidth: 1, borderColor: bleu, fontFamily: "Helvetica-Bold" },
  bloc: { marginTop: 18 },
  signature: { marginTop: 18, marginLeft: "50%", height: 70, borderWidth: 0.5, borderColor: "#999", padding: 6, color: "#555" },
  pied: { position: "absolute", bottom: 28, left: 48, right: 48, fontSize: 8, color: "#888", flexDirection: "row", justifyContent: "space-between" },
});

const montant = (n: number) => nettoyer(new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n));
const qte = (n: number) => nettoyer(new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(n));

/** Construit le PDF du devis, dans le navigateur. */
export function blobDevis(d: DonneesDevisPdf): Promise<Blob> {
  return pdf(documentDevis(d)).toBlob();
}

function documentDevis(d: DonneesDevisPdf) {
  const [nom, ...coordonnees] = nettoyer(d.entete).split("\n");
  const t = totauxDevis(d.lignes, d.tvaTaux, d.acomptePct);
  const lots = sousTotauxParLot(d.lignes);
  const plusieursLots = lots.length > 1 || (lots[0] && lots[0].lot !== "Divers");
  const titre = d.type === "Avenant" ? `Avenant ${d.reference}` : `Devis ${d.reference}`;

  return (
    <Document title={titre} author={nom} language="fr">
      <Page size="A4" style={styles.page}>
        <View style={styles.haut}>
          <View>
            <Text style={styles.enteteNom}>{nom}</Text>
            {coordonnees.map((l, i) => (
              <Text key={i} style={styles.gris}>
                {l}
              </Text>
            ))}
          </View>
          <View>
            <Text style={styles.titre}>{titre}</Text>
            <Text style={[styles.gris, { textAlign: "right" }]}>{`Version ${d.version} · ${formaterDate(d.date)}`}</Text>
          </View>
        </View>

        {d.client.length > 0 && (
          <View style={styles.client}>
            {d.client.map((l, i) => (
              <Text key={i} style={i === 0 ? { fontFamily: "Helvetica-Bold" } : undefined}>
                {nettoyer(l)}
              </Text>
            ))}
          </View>
        )}

        <View style={styles.objet}>
          {d.objet && <Text>{nettoyer(`Objet : ${d.objet}`)}</Text>}
          {d.chantier && <Text style={styles.gris}>{nettoyer(`Chantier : ${d.chantier}`)}</Text>}
        </View>

        <View style={styles.ligneTitres} fixed>
          <Text style={styles.cDesignation}>Désignation</Text>
          <Text style={styles.cQte}>Qté</Text>
          <Text style={styles.cUnite}>Unité</Text>
          <Text style={styles.cPu}>PU HT</Text>
          <Text style={styles.cTotal}>Total HT</Text>
        </View>
        {lots.map((lot) => (
          <View key={lot.lot} wrap>
            {plusieursLots && (
              <View style={styles.lot} minPresenceAhead={30}>
                <Text style={styles.cDesignation}>{nettoyer(lot.lot)}</Text>
                <Text style={styles.cTotal}>{montant(lot.totalHt)}</Text>
              </View>
            )}
            {d.lignes
              .filter((l) => (l.lot?.trim() || "Divers") === lot.lot)
              .map((l, i) => (
                <View key={i} style={styles.ligne} wrap={false}>
                  <Text style={styles.cDesignation}>{nettoyer(l.designation)}</Text>
                  <Text style={styles.cQte}>{qte(l.quantite)}</Text>
                  <Text style={styles.cUnite}>{nettoyer(l.unite)}</Text>
                  <Text style={styles.cPu}>{montant(l.prixUnitaireHt)}</Text>
                  <Text style={styles.cTotal}>{montant(totalLigne(l.quantite, l.prixUnitaireHt))}</Text>
                </View>
              ))}
          </View>
        ))}

        <View style={styles.totaux} wrap={false}>
          <View style={styles.totalLigne}>
            <Text>Total HT</Text>
            <Text>{montant(t.totalHt)}</Text>
          </View>
          <View style={styles.totalLigne}>
            <Text>{nettoyer(`TVA ${qte(d.tvaTaux)} %`)}</Text>
            <Text>{montant(t.tva)}</Text>
          </View>
          <View style={styles.totalFort}>
            <Text>Total TTC</Text>
            <Text>{montant(t.totalTtc)}</Text>
          </View>
          {t.acompteTtc > 0 && (
            <View style={styles.totalLigne}>
              <Text>{nettoyer(`Acompte à la commande (${qte(d.acomptePct ?? 0)} %)`)}</Text>
              <Text>{montant(t.acompteTtc)}</Text>
            </View>
          )}
        </View>

        <View style={styles.bloc} wrap={false}>
          {d.conditions && <Text>{nettoyer(`Conditions de paiement : ${d.conditions}`)}</Text>}
          {nettoyer(d.mentions)
            .split("\n")
            .map((l, i) => (
              <Text key={i} style={styles.gris}>
                {l}
              </Text>
            ))}
          <Text style={styles.signature}>Bon pour accord (date et signature)</Text>
        </View>

        <View style={styles.pied} fixed>
          <Text>{nettoyer(`${nom} · ${titre}`)}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
