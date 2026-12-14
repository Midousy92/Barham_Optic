// c:\Users\MIDOU\Desktop\Barham-Optic-html\js\profil.js

import { auth, db } from "./firebase-init.js";
import { onAuthStateChanged, signOut, sendPasswordResetEmail } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import {
    doc,
    getDoc,
    updateDoc,
    collection,
    query,
    where,
    getDocs,
    deleteDoc,
    runTransaction
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { escapeHTML, parsePrice } from "./utils.js";
import { remplirOrdonnanceModal } from "./ordonnance.js";

document.addEventListener("DOMContentLoaded", () => {
    const profilZone = document.getElementById("profil-zone");
    const unauthZone = document.getElementById("unauth-zone");

    const displayEmail = document.getElementById("display-email");
    const displayName = document.getElementById("display-name");

    const inputEmail = document.getElementById("input-email");
    const inputUsername = document.getElementById("input-username");

    const profilForm = document.getElementById("profil-form");
    const msgBox = document.getElementById("profil-msg");
    const btnSave = document.getElementById("btn-save");

    const logoutBtn = document.getElementById("logout-btn");
    const resetPasswordBtn = document.getElementById("reset-password-btn");
    const rdvList = document.getElementById("rdv-list");
    const achatsList = document.getElementById("achats-list-container");

    let currentUserId = null;

    function showMessage(type, text) {
        msgBox.className = `firebase-msg ${type}`;
        msgBox.textContent = text;
        msgBox.style.display = "block";
        setTimeout(() => { msgBox.style.display = "none"; }, 5000);
    }

    // 1. SURVEILLANCE DE L'ÉTAT DE CONNEXION
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            currentUserId = user.uid;
            profilZone.style.display = "grid";
            unauthZone.style.display = "none";

            displayEmail.innerText = user.email;
            inputEmail.value = user.email;

            try {
                const userDoc = await getDoc(doc(db, "utilisateurs", user.uid));

                if (userDoc.exists()) {
                    const userData = userDoc.data();
                    displayName.innerText = userData.username || "Client Barham";
                    inputUsername.value = userData.username || "";

                    if (userData.dossierMedical && Object.keys(userData.dossierMedical).length > 0) {
                        const d = userData.dossierMedical;
                        const dateExam = d.exam_date || d.date;
                        const examDateEl = document.getElementById("profil-exam-date");
                        examDateEl.textContent = "Mise à jour : ";
                        const em = document.createElement("em");
                        em.textContent = dateExam ? new Date(dateExam).toLocaleDateString("fr-FR") : "Date non précisée";
                        examDateEl.appendChild(em);

                        document.getElementById("btn-view-dossier").style.display = "inline-block";
                        document.getElementById("btn-print-ord").style.display = "inline-block";
                        document.getElementById("no-dossier-msg").style.display = "none";

                        window.patientDossierComplet = d;
                    } else {
                        document.getElementById("btn-view-dossier").style.display = "none";
                        document.getElementById("btn-print-ord").style.display = "none";
                        document.getElementById("no-dossier-msg").style.display = "block";
                    }
                } else {
                    displayName.innerText = "Nouveau Client";
                    inputUsername.value = "";
                }

                chargerMesRendezVous(user.uid);
                chargerHistoriqueAchats(user.uid);
            } catch (error) {
                console.error("Erreur lors de la récupération des infos:", error);
            }
        } else {
            profilZone.style.display = "none";
            unauthZone.style.display = "block";
            currentUserId = null;
        }
    });

    // 2. MISE A JOUR DU PSEUDONYME (Firestore)
    if (profilForm) {
        profilForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (!currentUserId) return;

            btnSave.disabled = true;
            btnSave.innerHTML = "<i class='bx bx-loader-alt bx-spin'></i> Enregistrement...";

            const newUsername = inputUsername.value.trim();

            try {
                await updateDoc(doc(db, "utilisateurs", currentUserId), {
                    username: newUsername
                });
                displayName.innerText = newUsername;
                showMessage("success", "✅ Profil mis à jour avec succès !");
            } catch (error) {
                console.error("Erreur mise à jour:", error);
                if (error.code === "not-found") {
                    showMessage("error", "❌ Document introuvable, veuillez vous reconnecter.");
                } else {
                    showMessage("error", "❌ Impossible de mettre à jour le profil.");
                }
            } finally {
                btnSave.disabled = false;
                btnSave.innerHTML = "<i class='bx bx-save'></i> Enregistrer les modifications";
            }
        });
    }

    // 3. SE DÉCONNECTER
    if (logoutBtn) {
        logoutBtn.addEventListener("click", async () => {
            if (confirm("Voulez-vous vraiment vous déconnecter ?")) {
                try {
                    await signOut(auth);
                    window.location.href = "index.html";
                } catch (error) {
                    console.error("Erreur lors de la déconnexion", error);
                    alert("Erreur lors de la déconnexion.");
                }
            }
        });
    }

    // RÉINITIALISER LE MOT DE PASSE
    if (resetPasswordBtn) {
        resetPasswordBtn.addEventListener("click", async () => {
            const userEmail = inputEmail.value;
            if (!userEmail) return;

            if (confirm(`Un email de réinitialisation va être envoyé à ${userEmail}. Continuer ?`)) {
                try {
                    await sendPasswordResetEmail(auth, userEmail);
                    alert(`✅ Un email avec un lien de modification a été envoyé à ${userEmail}. Veuillez le consulter.`);
                } catch (error) {
                    console.error("Erreur reset:", error);
                    alert("❌ Erreur lors de l'envoi de l'email.");
                }
            }
        });
    }

    // -----------------------------------------------------------------
    // HISTORIQUE DES RENDEZ-VOUS
    // -----------------------------------------------------------------
    async function chargerMesRendezVous(uid) {
        rdvList.innerHTML = `<p style="text-align:center; color:#777;"><i class='bx bx-loader-alt bx-spin'></i> Chargement des rendez-vous...</p>`;

        try {
            const q = query(collection(db, "rendezvous"), where("userId", "==", uid));
            const querySnapshot = await getDocs(q);

            if (querySnapshot.empty) {
                rdvList.innerHTML = `<p style="text-align:center; color:#777; padding: 20px 0;">Vous n'avez aucun rendez-vous à venir.</p>`;
                return;
            }

            const rdvs = [];
            querySnapshot.forEach((docSnap) => {
                const data = docSnap.data();
                data.id = docSnap.id;
                rdvs.push(data);
            });

            rdvs.sort((a, b) => new Date(a.date) - new Date(b.date));
            rdvList.innerHTML = "";

            rdvs.forEach((rdv) => {
                const dateFormatee = new Date(rdv.date).toLocaleDateString("fr-FR");

                let statutClass = "status-attente";
                if (rdv.statut === "Confirmé") statutClass = "status-confirme";
                if (rdv.statut === "Terminé") statutClass = "status-termine";

                let cancelBtnHtml = "";
                if (rdv.statut !== "Terminé") {
                    cancelBtnHtml = `<button type="button" class="btn-cancel-rdv" data-rdv-id="${escapeHTML(rdv.id)}"><i class='bx bx-x'></i> Annuler</button>`;
                }

                const cardHtml = `
                    <div class="rdv-card">
                        <div class="rdv-card-info">
                            <h4><i class='bx bx-calendar'></i> ${escapeHTML(dateFormatee)} à ${escapeHTML(rdv.heure)}</h4>
                            <p>Motif : ${escapeHTML(rdv.motif)}</p>
                        </div>
                        <div class="rdv-card-actions">
                            <span class="rdv-status ${statutClass}">${escapeHTML(rdv.statut)}</span>
                            ${cancelBtnHtml}
                        </div>
                    </div>
                `;
                rdvList.insertAdjacentHTML("beforeend", cardHtml);
            });
        } catch (error) {
            console.error("Erreur chargement rdv :", error);
            rdvList.innerHTML = `<p style="text-align:center; color:#e74c3c; font-size:14px; padding: 10px;">Impossible de charger vos rendez-vous.</p>`;
        }
    }

    if (rdvList) {
        rdvList.addEventListener("click", async (e) => {
            const cancelBtn = e.target.closest(".btn-cancel-rdv");
            if (!cancelBtn) return;
            const rdvId = cancelBtn.getAttribute("data-rdv-id");
            if (!rdvId) return;

            if (confirm("Êtes-vous sûr de vouloir annuler ce rendez-vous ?")) {
                try {
                    const rdvRef = doc(db, "rendezvous", rdvId);
                    const rdvSnap = await getDoc(rdvRef);
                    if (rdvSnap.exists()) {
                        const rdvData = rdvSnap.data();
                        if (rdvData.date && rdvData.heure && rdvData.statut !== "Annulé") {
                            const slotRef = doc(db, "creneaux", `${rdvData.date}_${rdvData.heure}`);
                            try {
                                await runTransaction(db, async (tx) => {
                                    const slotSnap = await tx.get(slotRef);
                                    if (slotSnap.exists()) {
                                        const nextCount = Math.max(0, (slotSnap.data().count || 1) - 1);
                                        tx.update(slotRef, { count: nextCount });
                                    }
                                });
                            } catch (slotErr) {
                                console.warn("Impossible de libérer le créneau :", slotErr);
                            }
                        }
                    }

                    await deleteDoc(rdvRef);
                    if (currentUserId) chargerMesRendezVous(currentUserId);
                } catch (error) {
                    console.error("Erreur annulation:", error);
                    alert("❌ Impossible d'annuler le rendez-vous.");
                }
            }
        });
    }

    // -----------------------------------------------------------------
    // GESTION DU MODAL DOSSIER MEDICAL
    // -----------------------------------------------------------------
    const btnViewDossier = document.getElementById("btn-view-dossier");
    const viewDossierModal = document.getElementById("view-dossier-modal");
    const closeViewDossier = document.getElementById("close-view-dossier");
    const dossierContentView = document.getElementById("dossier-content-view");

    if (btnViewDossier) {
        btnViewDossier.addEventListener("click", () => {
            const d = window.patientDossierComplet;
            if (!d) return;

            const labels = {
                exam_date: "Date de l'examen",
                admin_nom: "Nom", admin_prenom: "Prénom", admin_dob: "Date de naissance", admin_age: "Âge", admin_sexe: "Sexe", admin_tel: "Téléphone", admin_email: "Email", admin_assurance: "Assurance", admin_adresse: "Adresse", admin_urgence: "Contact d'urgence",
                motif_baisse_vision: "Baisse de vision", motif_vision_floue: "Vision floue", motif_douleur: "Douleur oculaire", motif_rougeur: "Rougeur", motif_routine: "Contrôle de routine", motif_traumatisme: "Traumatisme", motif_autres: "Autres motifs",
                ant_med_diabete: "Diabète", ant_med_hta: "Hypertension", ant_med_cardio: "Maladies cardiovasculaires", ant_med_allergies: "Allergies", ant_med_traitements: "Traitements en cours", ant_med_autres: "Autres antécédents",
                ant_oph_lunettes: "Port de lunettes", ant_oph_lentilles: "Port de lentilles", ant_oph_glaucome: "Glaucome", ant_oph_cataracte: "Cataracte", ant_oph_retine: "Pathologies rétiniennes", ant_oph_trauma: "Traumatisme oculaire", ant_oph_prescriptions: "Anciennes prescriptions", ant_oph_traitements: "Traitements ophtalmologiques en cours",
                ant_fam_glaucome: "Glaucome familial", ant_fam_cecite: "Cécité familiale", ant_fam_diabete: "Diabète familial", ant_fam_hta: "Hypertension familiale", ant_fam_autres: "Autres antécédents familiaux",
                hab_profession: "Profession", hab_ecrans: "Temps d'écran (h/j)", hab_conduite: "Conduite de nuit", hab_tabac: "Tabac", hab_alcool: "Alcool", hab_expositions: "Expositions professionnelles",
                od_sph: "OD - Sphère", od_cyl: "OD - Cylindre", od_axe: "OD - Axe", exam_od_ac_sans: "OD - Acuité sans correction", exam_od_add: "OD - Addition", exam_od_ac_avec: "OD - Acuité avec correction",
                og_sph: "OG - Sphère", og_cyl: "OG - Cylindre", og_axe: "OG - Axe", exam_og_ac_sans: "OG - Acuité sans correction", exam_og_add: "OG - Addition", exam_og_ac_avec: "OG - Acuité avec correction",
                exam_tension: "Tension intraoculaire", exam_paupieres: "Paupières", exam_cornee: "Cornée", exam_cristallin: "Cristallin", exam_fond: "Fond d'œil", exam_champ: "Champ visuel",
                comp_oct: "OCT", comp_topo: "Topographie", comp_pachy: "Pachymétrie", comp_angio: "Angiographie", comp_photo: "Photo fond d'œil", comp_resultats: "Résultats examens complémentaires",
                diag_principal: "Diagnostic principal", diag_associes: "Diagnostics associés", diag_gravite: "Gravité", diag_evolution: "Évolution",
                trait_prescription: "Prescription lunettes/lentilles", trait_medocs: "Médicaments/Collyres", trait_recos: "Recommandations/Chirurgie", trait_prochain_rdv: "Date prochain RDV",
                sign_nom: "Médecin traitant", sign_date: "Date de validation"
            };

            let html = "<div style='display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 15px;'>";
            let hasVisible = false;
            for (const key in d) {
                if (d[key] === "" || d[key] === false || d[key] === "false") continue;
                hasVisible = true;
                let value = d[key];
                if (value === true || value === "true") value = "Oui";
                const label = labels[key] || key;
                html += `
                    <div style="background: #f8f9fa; padding: 10px 15px; border-left: 3px solid #3498db; border-radius: 4px;">
                        <strong style="color: #2c3e50; display:block; margin-bottom:5px;">${escapeHTML(label)}</strong>
                        <span style="color: #555; white-space: pre-wrap;">${escapeHTML(value)}</span>
                    </div>
                `;
            }
            html += "</div>";
            if (!hasVisible) html = "<p>Aucune information médicale enregistrée.</p>";

            dossierContentView.innerHTML = html;
            viewDossierModal.style.display = "flex";
        });
    }

    if (closeViewDossier) {
        closeViewDossier.addEventListener("click", () => {
            viewDossierModal.style.display = "none";
        });
    }

    // -----------------------------------------------------------------
    // HISTORIQUE DES ACHATS
    // -----------------------------------------------------------------
    async function chargerHistoriqueAchats(uid) {
        if (!achatsList || !uid) return;

        achatsList.innerHTML = `<p style="text-align:center; color:#777;"><i class='bx bx-loader-alt bx-spin'></i> Chargement des achats...</p>`;

        try {
            const q = query(collection(db, "commandes"), where("userId", "==", uid));
            const querySnapshot = await getDocs(q);

            if (querySnapshot.empty) {
                achatsList.innerHTML = `<p style="text-align:center; color:#777; padding: 20px 0;">Vous n'avez pas encore effectué d'achats liés à ce compte.</p>`;
                return;
            }

            const achats = [];
            querySnapshot.forEach((docSnap) => {
                const data = docSnap.data();
                data.id = docSnap.id;
                achats.push(data);
            });

            achats.sort((a, b) => {
                const dateA = a.date && typeof a.date.toDate === "function" ? a.date.toDate() : new Date(0);
                const dateB = b.date && typeof b.date.toDate === "function" ? b.date.toDate() : new Date(0);
                return dateB - dateA;
            });

            achatsList.innerHTML = "";

            achats.forEach((achat) => {
                const dateObj = achat.date && typeof achat.date.toDate === "function" ? achat.date.toDate() : new Date();
                const dateFormatee = dateObj.toLocaleDateString("fr-FR", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                });

                let statutClass = "status-attente";
                let styleInline = "";
                if (achat.status === "Validée") statutClass = "status-confirme";
                if (achat.status === "Livrée") statutClass = "status-termine";
                if (achat.status === "Annulée") styleInline = "background-color: #e74c3c; color: white;";

                let articlesHtml = '<ul style="list-style:none; padding:0; margin:10px 0 0 0; font-size:13px; color:#555;">';
                if (achat.articles && achat.articles.length > 0) {
                    achat.articles.forEach((art) => {
                        const qty = art.quantite || 1;
                        const unitPrice = parsePrice(art.prix);
                        const qtyLabel = qty > 1 ? ` ×${qty}` : "";
                        articlesHtml += `<li style="margin-bottom:5px;">• <b>${escapeHTML(art.nom)}</b> (${escapeHTML(art.marque)})${qtyLabel} - ${(unitPrice * qty).toLocaleString("fr-FR")} FCFA</li>`;
                    });
                }
                articlesHtml += "</ul>";

                const totalPrix = achat.articles
                    ? achat.articles.reduce((sum, item) => sum + parsePrice(item.prix) * (item.quantite || 1), 0)
                    : 0;

                let actionHtml = "";
                if (achat.status === "En attente" || !achat.status) {
                    actionHtml = `<button type="button" class="btn-cancel-order" data-order-id="${escapeHTML(achat.id)}" style="background:#e74c3c; color:white; border:none; padding:6px 12px; border-radius:4px; font-size:12px; cursor:pointer;"><i class='bx bx-x'></i> Annuler</button>`;
                }

                const cardHtml = `
                    <div class="rdv-card" style="border-left: 4px solid #3498db; margin-bottom:15px; background-color: #f8f9fa;">
                        <div class="rdv-card-info" style="width: 100%;">
                            <div style="display:flex; justify-content:space-between; align-items:start;">
                                <div>
                                    <h4 style="color:#183153; margin-bottom: 8px;"><i class='bx bx-shopping-bag'></i> Commande du ${escapeHTML(dateFormatee)}</h4>
                                    <span class="rdv-status ${statutClass}" style="margin-bottom:10px; display:inline-block; ${styleInline}">${escapeHTML(achat.status || "En attente")}</span>
                                </div>
                                <div>${actionHtml}</div>
                            </div>
                            ${articlesHtml}
                            <p style="text-align:right; font-weight:bold; color:#183153; margin-top:10px; border-top:1px solid #eee; padding-top:10px;">
                                Total : ${totalPrix.toLocaleString("fr-FR")} FCFA
                            </p>
                        </div>
                    </div>
                `;
                achatsList.insertAdjacentHTML("beforeend", cardHtml);
            });
        } catch (error) {
            console.error("Erreur chargement achats :", error);
            achatsList.innerHTML = `<p style="text-align:center; color:#e74c3c; font-size:14px; padding: 10px;">Impossible de charger l'historique des achats.</p>`;
        }
    }

    if (achatsList) {
        achatsList.addEventListener("click", async (e) => {
            const btn = e.target.closest(".btn-cancel-order");
            if (!btn) return;
            const id = btn.getAttribute("data-order-id");
            if (!id) return;

            if (confirm("Êtes-vous sûr de vouloir annuler cette commande ?")) {
                try {
                    await updateDoc(doc(db, "commandes", id), { status: "Annulée" });
                    alert("Votre commande a été annulée avec succès.");
                    if (currentUserId) chargerHistoriqueAchats(currentUserId);
                } catch (error) {
                    console.error("Erreur d'annulation :", error);
                    alert("Impossible d'annuler : " + error.message);
                }
            }
        });
    }

    // -----------------------------------------------------------------
    // GESTION IMPRESSION ORDONNANCE (PATIENT)
    // -----------------------------------------------------------------
    const btnPrintOrd = document.getElementById("btn-print-ord");
    const ordonnanceModal = document.getElementById("ordonnance-modal");
    const closeOrdModal = document.getElementById("close-ord-modal");

    if (btnPrintOrd) {
        btnPrintOrd.addEventListener("click", () => {
            const d = window.patientDossierComplet;
            if (!d) return;
            const username = document.getElementById("display-name").innerText;
            remplirOrdonnanceModal(d, username, currentUserId);
            ordonnanceModal.style.display = "flex";
        });
    }

    if (closeOrdModal) {
        closeOrdModal.addEventListener("click", () => {
            ordonnanceModal.style.display = "none";
        });
    }
});
