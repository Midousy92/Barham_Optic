// c:\Users\MIDOU\Desktop\Barham-Optic-html\js\contact.js

const contactForm = document.querySelector(".contact-form form");

if (contactForm) {
    contactForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const nom = contactForm.querySelector('input[placeholder="Votre nom"]').value.trim();
        const email = contactForm.querySelector('input[placeholder="Votre email"]').value.trim();
        const sujet = contactForm.querySelector('input[placeholder="Sujet"]').value.trim();
        const message = contactForm.querySelector('textarea[placeholder="Votre message"]').value.trim();

        const ACCESS_KEY = "efd60bae-b1ca-4a1c-8507-7ea626936474";
        const submitBtn = contactForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;

        submitBtn.textContent = "Envoi en cours...";
        submitBtn.disabled = true;

        const showContactMsg = (color, text) => {
            const ancienMsg = contactForm.querySelector(".firebase-msg");
            if (ancienMsg) ancienMsg.remove();

            const p = document.createElement("p");
            p.className = "firebase-msg";
            p.style.color = color;
            p.style.marginBottom = "10px";
            p.style.fontWeight = "bold";
            p.style.textAlign = "center";
            p.textContent = text;
            submitBtn.insertAdjacentElement("beforebegin", p);
        };

        try {
            const response = await fetch("https://api.web3forms.com/submit", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({
                    access_key: ACCESS_KEY,
                    subject: `Site Web - Nouveau message de : ${nom} (${sujet || "Sans sujet"})`,
                    from_name: nom,
                    email: email,
                    message: message
                })
            });

            const result = await response.json();

            if (result.success) {
                showContactMsg("#183153", "✅ Message envoyé avec succès à barhamoptic70@gmail.com !");
                contactForm.reset();
            } else {
                showContactMsg("red", "❌ Impossible d'envoyer le message.");
            }
        } catch (error) {
            console.error("Erreur avec l'envoi du formulaire:", error);
            showContactMsg("red", "❌ Une erreur technique est survenue lors de l'envoi.");
        } finally {
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }
    });
}
