// c:\Users\MIDOU\Desktop\Barham-Optic-html\js\produits.js

import { db } from "./firebase-init.js";
import { collection, getDocs } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { escapeHTML, sanitizeImageSrc, parsePrice } from "./utils.js";

// Fonction principale pour récupérer et afficher les lunettes
async function chargerProduits() {
    try {
        const produitsRef = collection(db, "produits");
        const snapshot = await getDocs(produitsRef);

        const conteneurHTML = document.querySelector(".products-container");
        if (!conteneurHTML) {
            console.error("Erreur : Impossible de trouver la zone .products-container dans le HTML.");
            return;
        }

        const filterContainer = document.querySelector(".filter-container");
        const existingFilters = new Set();

        if (filterContainer) {
            filterContainer.querySelectorAll(".filter-btn").forEach((btn) => {
                existingFilters.add(btn.getAttribute("data-filter").toLowerCase());
            });
        }

        snapshot.forEach((docSnap) => {
            const produit = docSnap.data();

            // Si le produit est masqué, on ne le génère pas
            if (produit.status === "masque") return;

            const safeNom = escapeHTML(produit.nom);
            const safeMarque = escapeHTML(produit.marque);
            const safeCategorie = escapeHTML(produit.categorie || "Mixte");
            const safeImage = sanitizeImageSrc(produit.image);
            const safeId = escapeHTML(docSnap.id);
            const numericPrix = parsePrice(produit.prix);

            let badgeHtml = "";
            let btnDisabledAttr = "";
            let btnText = "<i class='bx bx-cart-add'></i> Ajouter au panier";
            let btnStyle = "";

            if (produit.status === "epuise") {
                badgeHtml = `<span class="badge" style="background: #e74c3c; color: white; padding: 5px 10px; border-radius: 5px; position: absolute; top: 10px; left: 10px; font-size: 12px; font-weight: bold; z-index: 10;">Rupture de Stock</span>`;
                btnDisabledAttr = "disabled";
                btnText = "Rupture de Stock";
                btnStyle = "background-color: #bdc3c7; cursor: not-allowed; color: #fff; box-shadow: none;";
            }

            // Création de bouton de filtre si la marque n'existe pas encore
            if (produit.marque && filterContainer) {
                const marqueLower = produit.marque.toLowerCase().trim();
                if (!existingFilters.has(marqueLower)) {
                    const btnHtml = `<button class="filter-btn" data-filter="${escapeHTML(marqueLower)}">${safeMarque}</button>`;
                    filterContainer.insertAdjacentHTML("beforeend", btnHtml);
                    existingFilters.add(marqueLower);
                }
            }

            const carteHTML = `
                <div class="product-card" style="position: relative;">
                    ${badgeHtml}
                    <div class="product-image">
                        <img src="${safeImage}" alt="${safeNom}" loading="lazy">
                    </div>
                    <div class="product-info">
                        <h3>${safeNom}</h3>
                        <p class="brand">${safeMarque}</p>
                        <p class="category" style="font-size: 12px; color: gray; margin-bottom: 5px;">${safeCategorie}</p>
                        <div class="price">
                            <span class="new-price">${numericPrix} FCFA</span>
                        </div>
                        <button class="product-btn add-to-cart-btn" style="${btnStyle}" ${btnDisabledAttr}
                            data-id="${safeId}" data-nom="${safeNom}" data-marque="${safeMarque}" data-prix="${numericPrix}" data-image="${safeImage}">
                            ${btnText}
                        </button>
                    </div>
                </div>
            `;

            conteneurHTML.insertAdjacentHTML("beforeend", carteHTML);
        });
    } catch (erreur) {
        console.error("Erreur lors de la récupération des données :", erreur);
    }
}

chargerProduits();

// =========================================================
// LOGIQUE DE FILTRES ET RECHERCHE AVANCÉE
// =========================================================
document.addEventListener("DOMContentLoaded", () => {
    const searchInput = document.getElementById("search-input");
    const priceDropdown = document.getElementById("price-dropdown");
    const categoryDropdown = document.getElementById("category-dropdown");
    const filterContainer = document.querySelector(".filter-container");
    const productsContainer = document.querySelector(".products-container");

    function applyAllFilters() {
        if (!productsContainer) return;

        const searchText = searchInput ? searchInput.value.toLowerCase().trim() : "";
        const priceValue = priceDropdown ? priceDropdown.value : "tous";
        const categoryValue = categoryDropdown ? categoryDropdown.value.toLowerCase() : "toutes";

        const activeBtn = document.querySelector(".filter-btn.active");
        const activeBrand = activeBtn ? activeBtn.getAttribute("data-filter").toLowerCase().trim() : "toutes";

        const products = document.querySelectorAll(".product-card");

        products.forEach((product) => {
            const titleElement = product.querySelector("h3");
            const brandElement = product.querySelector(".brand");
            const priceElement = product.querySelector(".new-price");

            let matchesSearch = true;
            if (searchText !== "") {
                const titleText = titleElement ? titleElement.textContent.toLowerCase() : "";
                const brandText = brandElement ? brandElement.textContent.toLowerCase() : "";
                matchesSearch = titleText.includes(searchText) || brandText.includes(searchText);
            }

            let matchesBrand = true;
            if (activeBrand !== "toutes") {
                const brandText = brandElement ? brandElement.textContent.toLowerCase().trim() : "";
                matchesBrand = brandText.includes(activeBrand);
            }

            let matchesPrice = true;
            if (priceValue !== "tous" && priceElement) {
                const priceMatch = priceElement.textContent.replace(/\s+/g, "").match(/\d+/);
                if (priceMatch) {
                    const price = parseInt(priceMatch[0], 10);
                    if (priceValue === "under_50000" && price >= 50000) matchesPrice = false;
                    if (priceValue === "50000_150000" && (price < 50000 || price > 150000)) matchesPrice = false;
                    if (priceValue === "above_150000" && price <= 150000) matchesPrice = false;
                }
            }

            let matchesCategory = true;
            if (categoryValue !== "toutes") {
                const categoryElement = product.querySelector(".category");
                const catText = categoryElement ? categoryElement.textContent.toLowerCase() : "mixte";
                if (!catText.includes(categoryValue)) {
                    matchesCategory = false;
                }
            }

            product.style.display = matchesSearch && matchesBrand && matchesPrice && matchesCategory ? "block" : "none";
        });
    }

    if (searchInput) searchInput.addEventListener("input", applyAllFilters);
    if (priceDropdown) priceDropdown.addEventListener("change", applyAllFilters);
    if (categoryDropdown) categoryDropdown.addEventListener("change", applyAllFilters);

    if (filterContainer) {
        filterContainer.addEventListener("click", (e) => {
            if (e.target.classList.contains("filter-btn")) {
                document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
                e.target.classList.add("active");
                applyAllFilters();
            }
        });
    }

    if (productsContainer) {
        const observer = new MutationObserver(() => applyAllFilters());
        observer.observe(productsContainer, { childList: true });
    }
});
