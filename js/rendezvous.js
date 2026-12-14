// c:\Users\MIDOU\Desktop\Barham-Optic-html\js\rendezvous.js

import { db, auth } from "./firebase-init.js";
import {
    collection,
    addDoc,
    serverTimestamp,
    getDocs,
    query,
    where,
    doc,
    runTransaction
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

document.addEventListener("DOMContentLoaded", () => {
    const rdvForm = document.getElementById("rdv-form");
    const dateInput = document.getElementById("rdv-date");
    const heureSelect = document.getElementById("rdv-heure");
    const msgContainer = document.getElementById("msg-container");
    const btnSubmit = document.getElementById("btn-submit");

    if (!rdvForm) return;

    function formatLocalDate(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        return `${y}-${m}-${day}`;
    }

    // 1. Restriction de Date : Minimum aujourd'hui, maximum +3 mois
    const today = new Date();
    const minDate = formatLocalDate(today);

    const maxDateObj = new Date();
    maxDateObj.setMonth(maxDateObj.getMonth() + 3);
    const maxDate = formatLocalDate(maxDateObj);

    dateInput.setAttribute("min", minDate);
    dateInput.setAttribute("max", maxDate);

    // Les créneaux horaires configurables (Pause entre 13h00 et 14h30)
    const horaires = [
        "09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30",
        "14:30", "15:00", "15:30", "16:00", "16:30", "17:00"
    ];

    function showFormMessage(type, text) {
        msgContainer.innerHTML = "";
        const div = document.createElement("div");
        div.className = `firebase-msg ${type}`;
        div.textContent = text;
        msgContainer.appendChild(div);
    }

    // 2. Comportement dynamique des créneaux (lit uniquement la collection publique anonyme "creneaux")
    dateInput.addEventListener("change", async (e) => {
        const selectedDateStr = e.target.value;
        if (!selectedDateStr) return;

        // Parse en heure locale pour éviter tout décalage UTC
        const selectedDate = new Date(`${selectedDateStr}T00:00:00`);
        const dayOfWeek = selectedDate.getDay(); // 0 = Dimanche

        heureSelect.innerHTML = "";

        if (dayOfWeek === 0) {
            heureSelect.disabled = true;
            heureSelect.innerHTML = `<option value="" disabled selected>Fermé le Dimanche</option>`;
            dateInput.setCustomValidity("Nous sommes fermés le Dimanche. Veuillez choisir un autre jour.");
            dateInput.reportValidity();
            return;
        }

        dateInput.setCustomValidity("");
        heureSelect.disabled = true;
        heureSelect.innerHTML = `<option value="" disabled selected>Vérification des disponibilités...</option>`;

        try {
            const q = query(collection(db, "creneaux"), where("date", "==", selectedDateStr));
            const querySnapshot = await getDocs(q);

            const rdvCount = {};
            querySnapshot.forEach((docSnap) => {
                const data = docSnap.data();
                if (data.heure) {
                    rdvCount[data.heure] = data.count || 0;
                }
            });

            const now = new Date();
            const isToday = selectedDateStr === formatLocalDate(now);
            const currentMinutes = now.getHours() * 60 + now.getMinutes();

            heureSelect.innerHTML = `<option value="" disabled selected>Sélectionnez une heure...</option>`;
            heureSelect.disabled = false;

            horaires.forEach((heure) => {
                const opt = document.createElement("option");
                opt.value = heure;

                const [hh, mm] = heure.split(":").map(Number);
                const slotMinutes = hh * 60 + mm;

                if (isToday && slotMinutes <= currentMinutes) {
                    opt.textContent = `${heure} - Passé`;
                    opt.disabled = true;
                } else if ((rdvCount[heure] || 0) >= 2) {
                    opt.textContent = `${heure} - Complet`;
                    opt.disabled = true;
                } else {
                    opt.textContent = heure;
                }

                heureSelect.appendChild(opt);
            });
        } catch (error) {
            console.error("Erreur lors de la vérification des disponibilités :", error);
            heureSelect.innerHTML = `<option value="" disabled selected>Erreur de réseau</option>`;
        }
    });

    // 3. Soumission du Formulaire
    rdvForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        // Anti-spam Honeypot
        const botcheck = document.getElementById("botcheck");
        if (botcheck && botcheck.checked) {
            showFormMessage("success", "✅ Votre rendez-vous a été enregistré.");
            rdvForm.reset();
            return;
        }

        const inputNom = document.getElementById("rdv-nom").value.trim();
        const inputTel = document.getElementById("rdv-tel").value.trim();
        const inputEmail = document.getElementById("rdv-email").value.trim();
        const inputMotif = document.getElementById("rdv-motif").value;
        const inputDate = dateInput.value;
        const inputHeure = heureSelect.value;
        const inputNotes = document.getElementById("rdv-notes").value.trim();

        if (!inputNom || !inputTel || !inputMotif || !inputDate || !inputHeure) {
            showFormMessage("error", "❌ Erreur : Veuillez remplir tous les champs obligatoires pour valider votre rendez-vous.");
            return;
        }

        btnSubmit.disabled = true;
        btnSubmit.innerText = "Traitement en cours...";
        msgContainer.innerHTML = "";

        const rdvData = {
            nom: inputNom,
            telephone: inputTel,
            email: inputEmail || "Non fourni",
            motif: inputMotif,
            date: inputDate,
            heure: inputHeure,
            notes: inputNotes || "Pas de note",
            statut: "En attente",
            dateCreation: serverTimestamp(),
            userId: auth.currentUser ? auth.currentUser.uid : "Non connecté"
        };

        const slotRef = doc(db, "creneaux", `${inputDate}_${inputHeure}`);

        try {
            // Transaction atomique sur le compteur du créneau (empêche le dépassement de capacité)
            await runTransaction(db, async (transaction) => {
                const slotSnap = await transaction.get(slotRef);
                const currentCount = slotSnap.exists() ? (slotSnap.data().count || 0) : 0;
                if (currentCount >= 2) {
                    throw new Error("SLOT_FULL");
                }
                transaction.set(slotRef, {
                    date: inputDate,
                    heure: inputHeure,
                    count: currentCount + 1
                });
            });

            await addDoc(collection(db, "rendezvous"), rdvData);

            // Alerte Email via Web3Forms (ne bloque pas la confirmation en cas d'échec email)
            try {
                await fetch("https://api.web3forms.com/submit", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Accept": "application/json"
                    },
                    body: JSON.stringify({
                        access_key: "efd60bae-b1ca-4a1c-8507-7ea626936474",
                        subject: `Nouveau Rendez-vous : ${rdvData.nom}`,
                        from_name: "Site Barham Optic",
                        message: `Bonjour,\n\nVous avez un nouveau rendez-vous depuis le site internet :\nClient : ${rdvData.nom}\nTéléphone : ${rdvData.telephone}\nEmail : ${rdvData.email}\nMotif : ${rdvData.motif}\nDate : ${rdvData.date}\nHeure : ${rdvData.heure}\nNotes : ${rdvData.notes}\n\nConnectez-vous à votre Espace Administrateur pour le gérer.`
                    })
                });
            } catch (mailError) {
                console.warn("Alerte email Web3Forms non envoyée :", mailError);
            }

            showFormMessage("success", `✅ Votre rendez-vous a été enregistré pour le ${rdvData.date} à ${rdvData.heure}. Nous vous attendons avec impatience !`);

            rdvForm.reset();
            heureSelect.innerHTML = `<option value="" disabled selected>Sélectionnez d'abord la date</option>`;
            heureSelect.disabled = true;
        } catch (error) {
            console.error("Erreur lors de la réservation:", error);
            if (error.message === "SLOT_FULL") {
                showFormMessage("error", "❌ Ce créneau vient d'être complété. Veuillez choisir une autre heure.");
                dateInput.dispatchEvent(new Event("change"));
            } else {
                showFormMessage("error", `❌ Impossible d'enregistrer le rendez-vous (${error.message}).`);
            }
        } finally {
            btnSubmit.disabled = false;
            btnSubmit.innerText = "Confirmer le Rendez-vous";
            window.scrollTo({ top: msgContainer.offsetTop - 100, behavior: "smooth" });
        }
    });
});
