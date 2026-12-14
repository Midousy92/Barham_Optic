// c:\Users\MIDOU\Desktop\Barham-Optic-html\js\cart.js

import { auth, db } from "./firebase-init.js";
import { collection, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";
import { escapeHTML, sanitizeImageSrc, parsePrice } from "./utils.js";

// Initialisation globale pour que le panier soit accessible depuis le stockage local
let cart = JSON.parse(localStorage.getItem("barham_cart")) || [];
cart = cart.map((item) => ({
    id: item.id || `${item.nom || ""}_${item.marque || ""}_${item.image || ""}`,
    nom: item.nom || "Article",
    marque: item.marque || "",
    prix: parsePrice(item.prix),
    image: item.image || "",
    quantite: Math.max(1, parseInt(item.quantite || 1, 10))
}));

const WHATSAPP_NUMBER = "221775197241";

function initCart() {
    // 1. Injecter le HTML du panier flottant si non présent
    if (!document.getElementById("cart-floating-btn")) {
        const cartHTML = `
            <button type="button" id="cart-floating-btn" class="cart-floating-btn" aria-label="Ouvrir mon panier">
                <i class='bx bx-shopping-bag' aria-hidden="true"></i>
                <span id="cart-count">0</span>
            </button>

            <aside id="cart-sidebar" class="cart-sidebar" aria-label="Panier d'achat">
                <div class="cart-header">
                    <h2>Mon Panier</h2>
                    <button type="button" id="close-cart" class="cart-close-btn" aria-label="Fermer le panier">
                        <i class='bx bx-x' aria-hidden="true"></i>
                    </button>
                </div>
                <div class="cart-items" id="cart-items-container"></div>
                <div class="cart-footer">
                    <div class="cart-total-row">
                        <span>Total</span>
                        <span id="cart-total-amount">0 FCFA</span>
                    </div>
                    <button type="button" id="send-whatsapp-btn" class="whatsapp-btn">
                        <i class='bx bxl-whatsapp' aria-hidden="true"></i> Commander sur WhatsApp
                    </button>
                </div>
            </aside>

            <div id="cart-overlay" class="cart-overlay"></div>
        `;
        document.body.insertAdjacentHTML("beforeend", cartHTML);
    }

    const cartBtn = document.getElementById("cart-floating-btn");
    const cartSidebar = document.getElementById("cart-sidebar");
    const closeCart = document.getElementById("close-cart");
    const cartOverlay = document.getElementById("cart-overlay");
    const itemsContainer = document.getElementById("cart-items-container");

    function toggleCart(forceOpen) {
        const shouldOpen = typeof forceOpen === "boolean" ? forceOpen : !cartSidebar.classList.contains("open");
        cartSidebar.classList.toggle("open", shouldOpen);
        cartOverlay.classList.toggle("open", shouldOpen);
        if (shouldOpen) updateCartUI();
    }

    cartBtn.addEventListener("click", () => toggleCart());
    closeCart.addEventListener("click", () => toggleCart(false));
    cartOverlay.addEventListener("click", () => toggleCart(false));

    // 3. Ajout au panier (délégation d'événements pour éléments statiques & dynamiques)
    document.body.addEventListener("click", (e) => {
        const addBtn = e.target.closest(".add-to-cart-btn");
        if (addBtn) {
            e.preventDefault();
            const nom = addBtn.getAttribute("data-nom") || "Article";
            const marque = addBtn.getAttribute("data-marque") || "";
            const prix = parsePrice(addBtn.getAttribute("data-prix"));
            const image = addBtn.getAttribute("data-image") || "";
            const id = addBtn.getAttribute("data-id") || `${nom}_${marque}_${image}`;

            ajouterAuPanier({ id, nom, marque, prix, image });

            if (!addBtn.dataset.originalHtml) {
                addBtn.dataset.originalHtml = addBtn.innerHTML;
            }
            addBtn.innerHTML = "<i class='bx bx-check'></i> Ajouté";
            addBtn.style.backgroundColor = "#ffd401";
            addBtn.style.color = "#183153";
            addBtn.style.borderColor = "#ffd401";

            clearTimeout(addBtn._cartFeedbackTimer);
            addBtn._cartFeedbackTimer = setTimeout(() => {
                addBtn.innerHTML = addBtn.dataset.originalHtml;
                addBtn.style.backgroundColor = "";
                addBtn.style.color = "";
                addBtn.style.borderColor = "";
            }, 1000);
        }
    });

    // Délégation pour quantités (+/-) et suppression dans le panier
    itemsContainer.addEventListener("click", (e) => {
        const removeBtn = e.target.closest(".remove-item-btn");
        if (removeBtn) {
            const index = parseInt(removeBtn.getAttribute("data-index"), 10);
            if (!Number.isNaN(index)) {
                cart.splice(index, 1);
                sauvegarderPanier();
                updateCartUI();
            }
            return;
        }

        const qtyBtn = e.target.closest(".cart-qty-btn");
        if (qtyBtn) {
            const index = parseInt(qtyBtn.getAttribute("data-index"), 10);
            const delta = parseInt(qtyBtn.getAttribute("data-delta"), 10);
            if (!Number.isNaN(index) && cart[index]) {
                cart[index].quantite += delta;
                if (cart[index].quantite <= 0) {
                    cart.splice(index, 1);
                }
                sauvegarderPanier();
                updateCartUI();
            }
        }
    });

    function ajouterAuPanier(produit) {
        const index = cart.findIndex((p) => p.id === produit.id);
        if (index === -1) {
            cart.push({ ...produit, quantite: 1 });
        } else {
            cart[index].quantite += 1;
        }

        sauvegarderPanier();
        updateCartUI();

        cartBtn.classList.add("bounce");
        setTimeout(() => cartBtn.classList.remove("bounce"), 500);
    }

    function getTotalItems() {
        return cart.reduce((sum, item) => sum + (item.quantite || 1), 0);
    }

    function getTotalPrix() {
        return cart.reduce((sum, item) => sum + (item.prix || 0) * (item.quantite || 1), 0);
    }

    function updateCartUI() {
        document.getElementById("cart-count").textContent = String(getTotalItems());
        const totalEl = document.getElementById("cart-total-amount");
        if (totalEl) {
            totalEl.textContent = `${getTotalPrix().toLocaleString("fr-FR")} FCFA`;
        }

        itemsContainer.innerHTML = "";

        if (cart.length === 0) {
            itemsContainer.innerHTML = "<p class='empty-cart-msg'>Votre panier est vide.</p>";
            return;
        }

        cart.forEach((produit, index) => {
            const safeImg = sanitizeImageSrc(produit.image);
            const safeNom = escapeHTML(produit.nom);
            const safeMarque = escapeHTML(produit.marque);
            const qty = produit.quantite || 1;
            const lineTotal = (produit.prix || 0) * qty;

            itemsContainer.insertAdjacentHTML(
                "beforeend",
                `
                <div class="cart-item">
                    <img src="${safeImg}" alt="${safeNom}">
                    <div class="cart-item-info">
                        <h4>${safeNom}</h4>
                        <p>${safeMarque}</p>
                        <span class="cart-item-price">${lineTotal.toLocaleString("fr-FR")} FCFA</span>
                        <div class="cart-qty-controls">
                            <button type="button" class="cart-qty-btn" data-index="${index}" data-delta="-1" aria-label="Diminuer la quantité">-</button>
                            <span class="cart-qty-value">${qty}</span>
                            <button type="button" class="cart-qty-btn" data-index="${index}" data-delta="1" aria-label="Augmenter la quantité">+</button>
                        </div>
                    </div>
                    <button type="button" class="remove-item-btn" data-index="${index}" aria-label="Supprimer ${safeNom}">
                        <i class='bx bx-trash' aria-hidden="true"></i>
                    </button>
                </div>
                `
            );
        });
    }

    function sauvegarderPanier() {
        localStorage.setItem("barham_cart", JSON.stringify(cart));
    }

    document.getElementById("send-whatsapp-btn").addEventListener("click", async () => {
        if (cart.length === 0) {
            alert("Votre panier est vide !");
            return;
        }

        const sendBtn = document.getElementById("send-whatsapp-btn");
        const initialBtnText = sendBtn.innerHTML;
        sendBtn.innerHTML = "<i class='bx bx-loader-alt bx-spin'></i> Traitement...";
        sendBtn.disabled = true;

        const orderSnapshot = cart.map((item) => ({ ...item }));
        const totalPrix = getTotalPrix();
        const totalItems = getTotalItems();

        try {
            const user = auth.currentUser;
            if (user) {
                await addDoc(collection(db, "commandes"), {
                    userId: user.uid,
                    date: serverTimestamp(),
                    articles: orderSnapshot,
                    totalItems: totalItems,
                    totalPrix: totalPrix,
                    status: "En attente"
                });
            }
        } catch (error) {
            console.error("Erreur lors de la sauvegarde de la commande :", error);
        }

        let message = "Bonjour Barham Optic, je souhaite commander les articles de ma sélection :%0A%0A";
        orderSnapshot.forEach((p, i) => {
            const qty = p.quantite || 1;
            const sousTotal = (p.prix || 0) * qty;
            message += `${i + 1}. *${encodeURIComponent(p.nom)}* (${encodeURIComponent(p.marque)}) ×${qty} - ${sousTotal} FCFA%0A`;
        });
        message += `%0A*Total estimé : ${totalPrix} FCFA*%0A%0AMerci de m'informer de leur disponibilité.`;

        cart = [];
        sauvegarderPanier();
        updateCartUI();
        toggleCart(false);

        sendBtn.innerHTML = initialBtnText;
        sendBtn.disabled = false;

        const url = `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`;
        window.location.href = url;
    });

    updateCartUI();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCart);
} else {
    initCart();
}
