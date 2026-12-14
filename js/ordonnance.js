// Logique partagée pour remplir la modale d'ordonnance (Espace Médecin & Profil Patient)

/**
 * Remplit les champs de la modale d'ordonnance à partir du dossier médical.
 * Utilise uniquement textContent/innerText afin d'éviter toute injection HTML.
 */
export function remplirOrdonnanceModal(d, fallbackName, patientId) {
    if (!d) return;

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    setText("ord-date-jour", new Date().toLocaleDateString("fr-FR"));

    const nomComplet = `${d.admin_nom || ""} ${d.admin_prenom || ""}`.trim() || fallbackName || "-";
    setText("ord-patient-nom", nomComplet);
    setText("ord-patient-age", `${d.admin_age ? d.admin_age + " ans" : "-"} / ${d.admin_sexe || "-"}`);

    const shortId = patientId ? patientId.substring(0, 6).toUpperCase() : "-";
    setText("ord-patient-id", "#" + shortId);

    const motifs = [];
    if (d.motif_baisse_vision) motifs.push("Baisse de vision");
    if (d.motif_vision_floue) motifs.push("Vision floue");
    if (d.motif_douleur) motifs.push("Douleur");
    if (d.motif_rougeur) motifs.push("Rougeur");
    if (d.motif_routine) motifs.push("Routine");
    if (d.motif_traumatisme) motifs.push("Traumatisme");
    if (d.motif_autres) motifs.push(d.motif_autres);

    let motifFinal = motifs.length > 0 ? motifs.join(", ") : "-";
    if (d.diag_principal) motifFinal += ` | Diag: ${d.diag_principal}`;

    setText("ord-diag", motifFinal);
    setText("ord-obs", d.diag_associes || "-");
    setText("ord-medocs", d.trait_medocs || "Aucun traitement médical prescrit.");

    setText("ord-od-sph", d.od_sph || "-");
    setText("ord-od-cyl", d.od_cyl || "-");
    setText("ord-od-axe", d.od_axe || "-");
    setText("ord-od-ac", d.exam_od_ac_avec || "-");

    setText("ord-og-sph", d.og_sph || "-");
    setText("ord-og-cyl", d.og_cyl || "-");
    setText("ord-og-axe", d.og_axe || "-");
    setText("ord-og-ac", d.exam_og_ac_avec || "-");

    const optDetails = [d.trait_prescription, d.trait_recos].filter(Boolean).join("\n");
    setText("ord-opt-details", optDetails || "-");

    setText("ord-recos", d.trait_recos || "-");
    setText("ord-rdv", d.trait_prochain_rdv ? new Date(d.trait_prochain_rdv).toLocaleDateString("fr-FR") : "-");
}
