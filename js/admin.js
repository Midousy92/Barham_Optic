// c:\Users\MIDOU\Desktop\Barham-Optic-html\js\admin.js

import { auth, db } from "./firebase-init.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import {
    collection,
    getDocs,
    getDoc,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    runTransaction
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { escapeHTML, sanitizeImageSrc, parsePrice } from "./utils.js";

const ADMIN_EMAIL = "barhamoptic70@gmail.com";

let currentProducts = [];
let currentRendezVous = [];

// 1. Protection de la page
onAuthStateChanged(auth, (user) => {
    if (!user) {
        alert("Accès refusé. Vous devez être connecté.");
        window.location.href = "connection.html";
    } else if (user.email !== ADMIN_EMAIL) {
        alert("Accès refusé. Cette page est strictement réservée à l'administrateur.");
        window.location.href = "index.html";
    } else {
        chargerProduits();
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

// 3. Récupérer et afficher la liste complète des produits
const tableBody = document.getElementById("admin-products-table");

async function chargerProduits() {
    tableBody.innerHTML = "<tr><td colspan='6' style='text-align:center;'>Chargement des données...</td></tr>";
    try {
        const querySnapshot = await getDocs(collection(db, "produits"));
        currentProducts = [];
        tableBody.innerHTML = "";

        if (querySnapshot.empty) {
            tableBody.innerHTML = "<tr><td colspan='6' style='text-align:center;'>Aucun produit trouvé dans la base de données.</td></tr>";
            return;
        }

        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            data.id = docSnap.id;
            currentProducts.push(data);

            let statutText = "<span style='color: #2ecc71'>🟢 En Stock</span>";
            if (data.status === "epuise") statutText = "<span style='color: #e74c3c'>🔴 Épuisé</span>";
            if (data.status === "masque") statutText = "<span style='color: gray'>👁️‍🗨️ Masqué</span>";

            const safeId = escapeHTML(data.id);
            const safeImg = sanitizeImageSrc(data.image);
            const safeNom = escapeHTML(data.nom);
            const safeCat = escapeHTML(data.categorie || "Non spécifié");
            const safeMarque = escapeHTML(data.marque);
            const numericPrix = parsePrice(data.prix);

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><img src="${safeImg}" alt="${safeNom}"></td>
                <td>${safeNom} <br><small style="color:gray;">${safeCat}</small></td>
                <td><span style="background:#ecf0f1; border-radius:5px; padding:3px 8px; font-size:12px;">${safeMarque}</span></td>
                <td><b>${numericPrix} FCFA</b></td>
                <td>${statutText}</td>
                <td>
                    <button type="button" class="btn-edit" data-action="edit-product" data-id="${safeId}" title="Modifier"><i class='bx bx-edit'></i></button>
                    <button type="button" class="btn-delete" data-action="delete-product" data-id="${safeId}" title="Supprimer"><i class='bx bx-trash'></i></button>
                </td>
            `;
            tableBody.appendChild(tr);
        });
    } catch (error) {
        console.error("Erreur lors du chargement des produits:", error);
        tableBody.innerHTML = `<tr><td colspan='6' style='text-align:center; color:red;'><b>Erreur Firebase :</b> ${escapeHTML(error.message)}</td></tr>`;
    }
}

tableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = btn.getAttribute("data-id");
    const action = btn.getAttribute("data-action");
    if (action === "edit-product") editerProduit(id);
    if (action === "delete-product") supprimerProduit(id);
});

// -------------------------------------------------------------
// GESTION DES ONGLETS, RENDEZ-VOUS ET COMMANDES
// -------------------------------------------------------------
const tabProduits = document.getElementById("tab-produits");
const tabRdv = document.getElementById("tab-rdv");
const tabCommandes = document.getElementById("tab-commandes");

const sectionProduits = document.getElementById("section-produits");
const sectionRdv = document.getElementById("section-rdv");
const sectionCommandes = document.getElementById("section-commandes");

const rdvTableBody = document.getElementById("admin-rdv-table");
const commandesTableBody = document.getElementById("admin-commandes-table");

function clearTabs() {
    tabProduits.classList.remove("active");
    tabRdv.classList.remove("active");
    tabCommandes.classList.remove("active");
    sectionProduits.style.display = "none";
    sectionRdv.style.display = "none";
    sectionCommandes.style.display = "none";
}

tabProduits.addEventListener("click", (e) => {
    e.preventDefault();
    clearTabs();
    tabProduits.classList.add("active");
    sectionProduits.style.display = "block";
});

tabRdv.addEventListener("click", (e) => {
    e.preventDefault();
    clearTabs();
    tabRdv.classList.add("active");
    sectionRdv.style.display = "block";
    chargerRendezVous();
});

tabCommandes.addEventListener("click", (e) => {
    e.preventDefault();
    clearTabs();
    tabCommandes.classList.add("active");
    sectionCommandes.style.display = "block";
    chargerCommandes();
});

async function chargerRendezVous() {
    rdvTableBody.innerHTML = "<tr><td colspan='6' style='text-align:center;'>Chargement des rendez-vous...</td></tr>";
    try {
        const querySnapshot = await getDocs(collection(db, "rendezvous"));
        rdvTableBody.innerHTML = "";

        if (querySnapshot.empty) {
            rdvTableBody.innerHTML = "<tr><td colspan='6' style='text-align:center;'>Aucun rendez-vous planifié.</td></tr>";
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
                <td style="display: flex; flex-direction: column; gap: 4px; align-items: center; justify-content: center;">
                    <button type="button" class="rdv-action-btn confirm-btn" data-action="confirm-rdv" data-id="${safeId}" title="Confirmer"><i class='bx bx-check'></i></button>
                    <button type="button" class="rdv-action-btn delete-btn" data-action="delete-rdv" data-id="${safeId}" title="Supprimer / Annuler"><i class='bx bx-trash'></i></button>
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
    if (confirm("Êtes-vous sûr de vouloir supprimer / annuler ce rendez-vous ?")) {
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
            console.error("Erreur:", error);
            alert("Erreur lors de la suppression.");
        }
    }
}

async function changerStatutRdv(id, nouveauStatut) {
    const confirmMessage = nouveauStatut === "Confirmé"
        ? "Marquer ce rendez-vous comme Confirmé et prévenir le client par email ?"
        : "Changer le statut du rendez-vous ?";

    if (confirm(confirmMessage)) {
        try {
            await updateDoc(doc(db, "rendezvous", id), { statut: nouveauStatut });

            const rdv = currentRendezVous.find((r) => r.id === id);

            if (nouveauStatut === "Confirmé" && rdv && rdv.email && rdv.email !== "Non fourni") {
                const subject = encodeURIComponent("Confirmation de votre Rendez-vous | Barham Optic");
                const bodyMsg = `Bonjour ${rdv.nom},\n\nNous avons le plaisir de vous confirmer votre rendez-vous chez Barham Optic le ${new Date(rdv.date).toLocaleDateString("fr-FR")} à ${rdv.heure}.\n\nPour toute modification, n'hésitez pas à nous contacter.\n\nÀ très bientôt,\nL'équipe Barham Optic.`;
                const body = encodeURIComponent(bodyMsg);
                window.location.href = `mailto:${encodeURIComponent(rdv.email)}?subject=${subject}&body=${body}`;
            } else if (nouveauStatut === "Confirmé" && rdv) {
                alert(`Le client n'a pas fourni d'adresse email. Pensez à l'appeler au ${rdv.telephone} pour confirmer !`);
            }

            chargerRendezVous();
        } catch (error) {
            console.error("Erreur:", error);
            alert("Erreur lors du changement de statut.");
        }
    }
}

// -------------------------------------------------------------
// GESTION DES COMMANDES
// -------------------------------------------------------------
async function chargerCommandes() {
    commandesTableBody.innerHTML = "<tr><td colspan='5' style='text-align:center;'>Chargement des commandes...</td></tr>";
    try {
        const querySnapshot = await getDocs(collection(db, "commandes"));
        commandesTableBody.innerHTML = "";

        if (querySnapshot.empty) {
            commandesTableBody.innerHTML = "<tr><td colspan='5' style='text-align:center;'>Aucune commande en attente.</td></tr>";
            return;
        }

        const commandes = [];
        querySnapshot.forEach((docSnap) => {
            const data = docSnap.data();
            data.id = docSnap.id;
            commandes.push(data);
        });

        commandes.sort((a, b) => {
            const dateA = a.date ? (typeof a.date.toDate === "function" ? a.date.toDate() : new Date(a.date)) : new Date(0);
            const dateB = b.date ? (typeof b.date.toDate === "function" ? b.date.toDate() : new Date(b.date)) : new Date(0);
            return dateB - dateA;
        });

        commandes.forEach((data) => {
            let dateStr = "-";
            if (data.date) {
                const d = typeof data.date.toDate === "function" ? data.date.toDate() : new Date(data.date);
                dateStr = d.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" });
            }

            let badgeBg = "#f39c12";
            const textColor = "#fff";
            if (data.status === "Validée") badgeBg = "#2ecc71";
            if (data.status === "Livrée") badgeBg = "#3498db";
            if (data.status === "Annulée") badgeBg = "#e74c3c";

            const totalPrix = data.articles
                ? data.articles.reduce((sum, item) => sum + parsePrice(item.prix) * (item.quantite || 1), 0)
                : 0;

            let articlesHtml = "<ul style='padding-left:15px; font-size:12px; margin:0;'>";
            if (data.articles) {
                data.articles.forEach((art) => {
                    const qtyLabel = art.quantite > 1 ? ` ×${art.quantite}` : "";
                    articlesHtml += `<li>${escapeHTML(art.nom)} (${escapeHTML(art.marque)})${qtyLabel}</li>`;
                });
            }
            articlesHtml += "</ul>";

            const safeId = escapeHTML(data.id);
            const shortUser = data.userId ? escapeHTML(data.userId.substring(0, 8)) : "Invité";

            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td><b>${escapeHTML(dateStr)}</b></td>
                <td><small style="color:gray;">ID Patient :</small><br> ${shortUser}</td>
                <td>${articlesHtml}<b>Total: ${totalPrix.toLocaleString("fr-FR")} FCFA</b></td>
                <td><span style="background:${badgeBg}; color:${textColor}; padding:4px 8px; border-radius:12px; font-size:12px;">${escapeHTML(data.status || "En attente")}</span></td>
                <td style="display: flex; flex-direction: row; gap: 8px; align-items: center; justify-content: center; height: 100%;">
                    <button type="button" class="btn-edit" data-action="order-status" data-status="Validée" data-id="${safeId}" style="background:#2ecc71; color:white; border:none; padding:8px; border-radius:5px; cursor:pointer; font-size:16px;" title="Valider la commande"><i class='bx bx-check-double'></i></button>
                    <button type="button" class="btn-edit" data-action="order-status" data-status="Livrée" data-id="${safeId}" style="background:#3498db; color:white; border:none; padding:8px; border-radius:5px; cursor:pointer; font-size:16px;" title="Marquer comme Livrée"><i class='bx bx-package'></i></button>
                    <button type="button" class="btn-delete" data-action="order-status" data-status="Annulée" data-id="${safeId}" style="background:#e74c3c; color:white; border:none; padding:8px; border-radius:5px; cursor:pointer; font-size:16px; margin-right:0;" title="Annuler la commande"><i class='bx bx-x'></i></button>
                </td>
            `;
            commandesTableBody.appendChild(tr);
        });
    } catch (error) {
        console.error("Erreur Commandes:", error);
        commandesTableBody.innerHTML = `<tr><td colspan='5' style='text-align:center; color:red;'><b>Erreur :</b> ${escapeHTML(error.message)}</td></tr>`;
    }
}

commandesTableBody.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action='order-status']");
    if (!btn) return;
    changerStatutCommande(btn.getAttribute("data-id"), btn.getAttribute("data-status"));
});

async function changerStatutCommande(id, nouveauStatut) {
    if (confirm(`Voulez-vous passer cette commande au statut : ${nouveauStatut} ?`)) {
        try {
            await updateDoc(doc(db, "commandes", id), { status: nouveauStatut });
            chargerCommandes();
        } catch (error) {
            console.error("Erreur:", error);
            alert("Erreur lors du changement de statut.");
        }
    }
}

// 4. Gestion de la Fenêtre Modale (Popup)
const modal = document.getElementById("product-modal");
const form = document.getElementById("product-form");

window.openModal = function () {
    form.reset();
    document.getElementById("product-id").value = "";
    document.getElementById("existing-image-url").value = "";
    document.getElementById("modal-title").innerText = "Nouveau Produit";
    document.getElementById("current-image-preview").innerHTML = "";
    modal.style.display = "flex";
};

window.closeModal = function () {
    modal.style.display = "none";
};

const imageInput = document.getElementById("product-image-file");
const imagePreviewContainer = document.getElementById("current-image-preview");

imageInput.addEventListener("change", function () {
    const file = this.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function (e) {
            imagePreviewContainer.innerHTML = `<p style="font-size:12px; color:#7f8fa6;">Nouvelle image prête à être uploadée :</p><img src="${sanitizeImageSrc(e.target.result)}" alt="Aperçu" style="max-width: 100px; max-height: 100px; border-radius: 5px; margin-bottom: 10px;">`;
        };
        reader.readAsDataURL(file);
    } else {
        const existingUrl = document.getElementById("existing-image-url").value;
        if (existingUrl) {
            imagePreviewContainer.innerHTML = `<p style="font-size:12px; color:#7f8fa6;">Image actuelle :</p><img src="${sanitizeImageSrc(existingUrl)}" alt="Actuelle" style="max-width: 100px; max-height: 100px; border-radius: 5px; margin-bottom: 10px;">`;
        } else {
            imagePreviewContainer.innerHTML = "";
        }
    }
});

// 5. Remplir le formulaire pour modification
function editerProduit(id) {
    const produit = currentProducts.find((p) => p.id === id);
    if (!produit) return;

    document.getElementById("product-id").value = id;
    document.getElementById("product-name").value = produit.nom || "";
    document.getElementById("product-brand").value = produit.marque || "";
    document.getElementById("product-category").value = produit.categorie || "";
    document.getElementById("product-status").value = produit.status || "en_stock";
    document.getElementById("product-price").value = parsePrice(produit.prix);

    document.getElementById("existing-image-url").value = produit.image || "";
    document.getElementById("product-image-file").value = "";

    document.getElementById("current-image-preview").innerHTML = `<p style="font-size:12px; color:#7f8fa6;">Image actuelle :</p><img src="${sanitizeImageSrc(produit.image)}" alt="Image actuelle" style="max-width: 100px; max-height: 100px; border-radius: 5px; margin-bottom: 10px;">`;
    document.getElementById("modal-title").innerText = "Modifier les informations";

    modal.style.display = "flex";
}

// 6. Supprimer un produit de la base de données
async function supprimerProduit(id) {
    if (confirm("Êtes-vous sûr de vouloir supprimer définitivement ce produit ?")) {
        try {
            await deleteDoc(doc(db, "produits", id));
            chargerProduits();
        } catch (error) {
            console.error("Erreur de suppression:", error);
            alert("Erreur lors de la suppression.");
        }
    }
}

// 7. Enregistrement (Création ou Mise à jour)
form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const saveBtn = document.getElementById("save-btn");
    const uploadStatus = document.getElementById("upload-status");

    const id = document.getElementById("product-id").value;
    const nom = document.getElementById("product-name").value.trim();
    const marque = document.getElementById("product-brand").value.trim();
    const categorie = document.getElementById("product-category").value.trim();
    const status = document.getElementById("product-status").value.trim();
    const prix = parsePrice(document.getElementById("product-price").value);
    const imageFile = document.getElementById("product-image-file").files[0];
    const existingImageUrl = document.getElementById("existing-image-url").value;

    if (!id && !imageFile) {
        alert("Veuillez sélectionner une image pour le nouveau produit.");
        return;
    }

    saveBtn.disabled = true;

    try {
        let imageUrl = existingImageUrl;

        if (imageFile) {
            uploadStatus.style.display = "block";
            uploadStatus.innerText = "Compression et traitement de l'image...";
            imageUrl = await compressImage(imageFile, 800, 0.7);
        }

        uploadStatus.style.display = "block";
        uploadStatus.innerText = "Sauvegarde dans la base de données...";

        const produitData = {
            nom,
            marque,
            categorie,
            status,
            prix,
            image: imageUrl
        };

        if (id) {
            await updateDoc(doc(db, "produits", id), produitData);
        } else {
            produitData.createdAt = Date.now();
            await addDoc(collection(db, "produits"), produitData);
        }

        window.closeModal();
        chargerProduits();
    } catch (error) {
        console.error("Erreur d'enregistrement:", error);
        alert("Une erreur est survenue lors de l'enregistrement du produit.");
    } finally {
        saveBtn.disabled = false;
        uploadStatus.style.display = "none";
    }
});

// -------------------------------------------------------------
// UTILITAIRE : COMPRESSION D'IMAGE EN BASE64
// -------------------------------------------------------------
function compressImage(file, maxWidth = 800, quality = 0.7) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement("canvas");
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, width, height);

                const base64Data = canvas.toDataURL("image/jpeg", quality);
                resolve(base64Data);
            };
            img.onerror = (error) => reject(error);
        };
        reader.onerror = (error) => reject(error);
    });
}
