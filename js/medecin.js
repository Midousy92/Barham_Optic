// c:\Users\MIDOU\Desktop\Barham-Optic-html\js\medecin.js

import { auth, db } from "./firebase-init.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import {
    collection,
    getDocs,
    getDoc,
    updateDoc,
    deleteDoc,
    doc,
    runTransaction
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { escapeHTML } from "./utils.js";
import { remplirOrdonnanceModal } from "./ordonnance.js";

const MEDECIN_EMAIL = "skhamidou03@gmail.com";

// 1. Protection de la page
onAuthStateChanged(auth, (user) => {
    if (!user) {
        alert("Accès refusé. Vous devez être connecté.");
        window.location.href = "connection.html";
    } else if (user.email !== MEDECIN_EMAIL) {
        alert("Accès refusé. Cette page est strictement réservée au Médecin.");
        window.location.href = "index.html";
    } else {
        chargerPatients();
    }
});

// 2. Déconnexion
document.getElementById("logout-btn").addEventListener("click", async (e) => {
    e.preventDefault();
    try {
        await signOut(auth);
        window.location.href = "connection.html";
    } catch (error) {
        console.error("Erreur de déconnexion", error);
    }
});

// -------------------------------------------------------------
// GESTION DES ONGLETS
// -------------------------------------------------------------
const tabPatients = document.getElementById("tab-patients");
const tabRdv = document.getElementById("tab-rdv");
const sectionPatients = document.getElementById("section-patients");
const sectionRdv = document.getElementById("section-rdv");

const patientsTableBody = document.getElementById("medecin-patients-table");
const rdvTableBody = document.getElementById("medecin-rdv-table");

tabPatients.addEventListener("click", (e) => {
    e.preventDefault();
    tabPatients.classList.add("active");
    tabRdv.classList.remove("active");
    sectionPatients.style.display = "block";
    sectionRdv.style.display = "none";
    chargerPatients();
});

tabRdv.addEventListener("click", (e) => {
    e.preventDefault();
    tabRdv.classList.add("active");
    tabPatients.classList.remove("active");
    sectionRdv.style.display = "block";
    sectionPatients.style.display = "none";
    chargerRendezVous();
});

// -------------------------------------------------------------
// GESTION DES PATIENTS (CRM)
// -------------------------------------------------------------
let allPatients = [];

async function chargerPatients() {
    patientsTableBody.innerHTML = "<tr><td colspan='4' style='text-align:center;'>Chargement des patients...</td></tr>";
    try {
        const querySnapshot = await getDocs(collection(db, "utilisateurs"));
        allPatients = [];

        if (querySnapshot.empty) {
            patientsTableBody.innerHTML = "<tr><td colspan='4' style='text-align:center;'>Aucun patient inscrit.</td></tr>";
            return;
        }

        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            data.id = docSnap.id;
            data.shortId = data.id.substring(0, 6).toUpperCase();
            allPatients.push(data);
        });

        afficherPatients(allPatients);
    } catch (error) {
        console.error("Erreur chargement patients:", error);
        patientsTableBody.innerHTML = `<tr><td colspan='4' style='text-align:center; color:red;'>Erreur de chargement Firebase : ${escapeHTML(error.message)}</td></tr>`;
    }
}

function afficherPatients(liste) {
    patientsTableBody.innerHTML = "";
    if (liste.length === 0) {
        patientsTableBody.innerHTML = "<tr><td colspan='4' style='text-align:center;'>Aucun patient trouvé.</td></tr>";
        return;
    }

    liste.forEach((data) => {
        const safeId = escapeHTML(data.id);
        const safeShortId = escapeHTML(data.shortId);
        const safeName = escapeHTML(data.username || "Client Nouveau");

        let ordonnanceHTML = `<em style='color:gray;'>Pas d'ordonnance enregistrée</em>`;
        if (data.dossierMedical && Object.keys(data.dossierMedical).length > 0) {
            ordonnanceHTML = `<button type="button" data-action="print-ord" data-id="${safeId}" style="background:#2ecc71; color:white; border:none; padding:5px 10px; border-radius:4px; cursor:pointer; font-size:12px;"><i class='bx bx-printer'></i> Imprimer l'ordonnance</button>`;
        }

        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td><b style='color:#3498db; font-size:14px;'>#${safeShortId}</b><br><small style="color:gray;">Contact privé</small></td>
            <td><b>${safeName}</b></td>
            <td>${ordonnanceHTML}</td>
            <td>
                <button type="button" class="btn-edit" data-action="edit-dossier" data-id="${safeId}" title="Gérer le Dossier" style="width: auto; padding: 5px 15px; cursor: pointer; background: #3498db; color: white; border: none; border-radius: 4px;"><i class='bx bx-plus-medical'></i> Dossier</button>
            </td>
        `;
        patientsTableBody.appendChild(tr);
    });
}

patientsTableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = btn.getAttribute("data-id");
    const action = btn.getAttribute("data-action");
    if (action === "print-ord") imprimerOrdonnance(id);
    if (action === "edit-dossier") editerDossier(id);
});

// Recherche de patients
const searchPatientInput = document.getElementById("search-patient");
if (searchPatientInput) {
    searchPatientInput.addEventListener("input", (e) => {
        const val = e.target.value.toLowerCase();
        const filtered = allPatients.filter(
            (p) =>
                (p.username && p.username.toLowerCase().includes(val)) ||
                (p.shortId && p.shortId.toLowerCase().includes(val))
        );
        afficherPatients(filtered);
    });
}

async function editerDossier(id) {
    document.getElementById("patient-id").value = id;
    const form = document.getElementById("patient-form");
    form.reset();
    form.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = false; });

    try {
        const docSnap = await getDoc(doc(db, "utilisateurs", id));
        if (docSnap.exists() && docSnap.data().dossierMedical) {
            const dossier = docSnap.data().dossierMedical;

            Object.keys(dossier).forEach((key) => {
                const input = form.querySelector(`[name="${CSS.escape(key)}"]`);
                if (input) {
                    if (input.type === "checkbox") {
                        input.checked = dossier[key] === true || dossier[key] === "true";
                    } else {
                        input.value = dossier[key];
                    }
                }
            });

            if (dossier.date && !dossier.exam_date) {
                const examDateInput = form.querySelector('[name="exam_date"]');
                if (examDateInput) examDateInput.value = dossier.date;
            }
        }
    } catch (err) {
        console.error(err);
    }

    document.getElementById("patient-modal").style.display = "flex";
}

window.closePatientModal = function () {
    document.getElementById("patient-modal").style.display = "none";
};

document.getElementById("patient-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const saveBtn = document.getElementById("save-patient-btn");
    saveBtn.disabled = true;
    saveBtn.innerText = "Enregistrement...";

    const id = document.getElementById("patient-id").value;

    const dossierMedical = {};
    const formData = new FormData(e.target);

    for (const [key, value] of formData.entries()) {
        dossierMedical[key] = value;
    }

    e.target.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        dossierMedical[cb.name] = cb.checked;
    });

    const od_sph = dossierMedical.od_sph || "";
    const og_sph = dossierMedical.og_sph || "";
    const exam_date = dossierMedical.exam_date || "N/A";

    const correctionApercu = od_sph || og_sph ? `OD: ${od_sph} | OG: ${og_sph}` : `Dossier mis à jour le ${exam_date}`;

    try {
        await updateDoc(doc(db, "utilisateurs", id), {
            dossierMedical: dossierMedical,
            correction: correctionApercu
        });
        window.closePatientModal();
        chargerPatients();
    } catch (err) {
        console.error(err);
        alert("Erreur lors de la sauvegarde.");
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerText = "Enregistrer le dossier complet";
    }
});

// -------------------------------------------------------------
// GESTION DES RENDEZ-VOUS
// -------------------------------------------------------------
let currentRendezVous = [];

async function chargerRendezVous() {
    rdvTableBody.innerHTML = "<tr><td colspan='6' style='text-align:center;'>Chargement des consultations...</td></tr>";
    try {
        const querySnapshot = await getDocs(collection(db, "rendezvous"));
        rdvTableBody.innerHTML = "";

        if (querySnapshot.empty) {
            rdvTableBody.innerHTML = "<tr><td colspan='6' style='text-align:center;'>Aucune consultation prévue.</td></tr>";
            return;
        }

        currentRendezVous = [];
        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            data.id = docSnap.id;
            currentRendezVous.push(data);
        });

        currentRendezVous.sort((a, b) => new Date(a.date) - new Date(b.date));

        currentRendezVous.forEach((data) => {
            const dateStr = new Date(data.date).toLocaleDateString("fr-FR");

            let badgeBg = "#f1c40f";
            let textColor = "#000";
            if (data.statut === "Confirmé") { badgeBg = "#ffd401"; textColor = "#000"; }
            if (data.statut === "Terminé") { badgeBg = "#95a5a6"; textColor = "#fff"; }

            const safeId = escapeHTML(data.id);
            const safeEmail = data.email && data.email !== "Non fourni" ? escapeHTML(data.email) : "";

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><b>${escapeHTML(dateStr)}</b><br><span style="color:#e74c3c;">${escapeHTML(data.heure)}</span></td>
                <td>${escapeHTML(data.nom)}</td>
                <td><i class='bx bxs-phone'></i> ${escapeHTML(data.telephone)}<br><small>${safeEmail}</small></td>
                <td><i>${escapeHTML(data.motif)}</i><br><small style="color:gray;">Notes: ${escapeHTML(data.notes)}</small></td>
                <td><span style="background:${badgeBg}; color:${textColor}; padding:4px 8px; border-radius:12px; font-size:12px;">${escapeHTML(data.statut)}</span></td>
                <td>
                    <button type="button" class="btn-edit" data-action="confirm-rdv" data-id="${safeId}" title="Confirmer" style="background:#f39c12; color:white; border:none; padding:5px; border-radius:4px; cursor:pointer;"><i class='bx bx-check'></i></button>
                    <button type="button" class="btn-delete" data-action="delete-rdv" data-id="${safeId}" title="Supprimer" style="background:#e74c3c; color:white; border:none; padding:5px; border-radius:4px; cursor:pointer;"><i class='bx bx-trash'></i></button>
                </td>
            `;
            rdvTableBody.appendChild(tr);
        });
    } catch (error) {
        console.error("Erreur RDV:", error);
        rdvTableBody.innerHTML = `<tr><td colspan='6' style='text-align:center; color:red;'>Erreur de chargement.</td></tr>`;
    }
}

rdvTableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = btn.getAttribute("data-id");
    const action = btn.getAttribute("data-action");
    if (action === "confirm-rdv") changerStatutRdv(id, "Confirmé");
    if (action === "delete-rdv") supprimerRendezVous(id);
});

async function supprimerRendezVous(id) {
    if (confirm("Êtes-vous sûr de vouloir supprimer / annuler cette consultation ?")) {
        try {
            const rdvRef = doc(db, "rendezvous", id);
            const rdvSnap = await getDoc(rdvRef);
            if (rdvSnap.exists()) {
                const rdvData = rdvSnap.data();
                if (rdvData.date && rdvData.heure && rdvData.statut !== "Annulé") {
                    const slotRef = doc(db, "creneaux", `${rdvData.date}_${rdvData.heure}`);
                    try {
                        await runTransaction(db, async (tx) => {
                            const slotSnap = await tx.get(slotRef);
                            if (slotSnap.exists()) {
                                tx.update(slotRef, { count: Math.max(0, (slotSnap.data().count || 1) - 1) });
                            }
                        });
                    } catch (slotErr) {
                        console.warn("Créneau non décrémenté :", slotErr);
                    }
                }
            }
            await deleteDoc(rdvRef);
            chargerRendezVous();
        } catch (error) {
            console.error(error);
            alert("Erreur lors de la suppression.");
        }
    }
}

async function changerStatutRdv(id, nouveauStatut) {
    if (confirm("Changer le statut de la consultation ?")) {
        try {
            await updateDoc(doc(db, "rendezvous", id), { statut: nouveauStatut });
            chargerRendezVous();
        } catch (error) {
            console.error(error);
            alert("Erreur lors du changement de statut.");
        }
    }
}

// -------------------------------------------------------------
// GESTION DE L'ORDONNANCE (IMPRESSION)
// -------------------------------------------------------------
window.closeOrdonnanceModal = function () {
    document.getElementById("ordonnance-modal").style.display = "none";
};

async function imprimerOrdonnance(id) {
    try {
        const docSnap = await getDoc(doc(db, "utilisateurs", id));
        if (docSnap.exists() && docSnap.data().dossierMedical) {
            const data = docSnap.data();
            remplirOrdonnanceModal(data.dossierMedical, data.username, id);
            document.getElementById("ordonnance-modal").style.display = "flex";
        }
    } catch (error) {
        console.error(error);
        alert("Erreur lors de l'ouverture de l'ordonnance.");
    }
}
