import { db } from "./firebase-init.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { escapeHTML, sanitizeImageSrc, parsePrice } from "./utils.js";

async function afficherDernierProduit() {
    try {
        const produitsRef = collection(db, "produits");
        const snapshot = await getDocs(produitsRef);

        let dernierProduit = null;
        let lastTimestamp = 0;
        let dernierProduitSansTimestamp = null;

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();

            // Ignorer les produits masqués ou épuisés pour la page d'accueil
            if (data.status === "masque" || data.status === "epuise") return;

            dernierProduitSansTimestamp = data;
            if (data.createdAt && data.createdAt > lastTimestamp) {
                lastTimestamp = data.createdAt;
                dernierProduit = data;
            }
        });

        if (!dernierProduit && dernierProduitSansTimestamp) {
            dernierProduit = dernierProduitSansTimestamp;
        }

        if (dernierProduit) {
            const card = document.getElementById("nouveau-produit-card");
            if (card) {
                const safeNom = escapeHTML(dernierProduit.nom);
                const safeMarque = escapeHTML(dernierProduit.marque);
                const safeImage = sanitizeImageSrc(dernierProduit.image);
                const numericPrix = parsePrice(dernierProduit.prix);

                card.innerHTML = `
                    <span class="badge">Nouveau</span>
                    <div class="product-image">
                        <img src="${safeImage}" alt="${safeNom}" loading="lazy">
                    </div>
                    <div class="product-info">
                        <h3>${safeNom}</h3>
                        <p class="brand">${safeMarque}</p>
                        <div class="price">
                            <span class="new-price">${numericPrix} FCFA</span>
                        </div>
                        <a href="Produits.html" class="product-btn">Voir le produit</a>
                    </div>
                `;
            }
        }
    } catch (error) {
        console.error("Erreur lors de la récupération du dernier produit :", error);
    }
}

document.addEventListener("DOMContentLoaded", afficherDernierProduit);
