// c:\Users\MIDOU\Desktop\Barham-Optic-html\js\auth.js

import { auth, db } from "./firebase-init.js";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    GoogleAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/12.11.0/firebase-firestore.js";

function showAuthMessage(formElement, color, text) {
    const ancienMsg = formElement.querySelector(".firebase-msg");
    if (ancienMsg) ancienMsg.remove();

    const p = document.createElement("p");
    p.className = "firebase-msg";
    p.style.color = color;
    p.style.marginBottom = "10px";
    p.style.fontWeight = "bold";
    p.style.textAlign = "center";
    p.textContent = text;

    const btnSubmit = formElement.querySelector(".btn");
    if (btnSubmit) {
        btnSubmit.insertAdjacentElement("beforebegin", p);
    }
}

// --- GESTION DE L'INSCRIPTION (Register) ---
const registerForm = document.querySelector(".form-box.register form");

if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const usernameInput = registerForm.querySelector('input[type="text"]').value.trim();
        const emailInput = registerForm.querySelector('input[type="email"]').value.trim();
        const passwordInput = registerForm.querySelector('input[type="password"]').value;

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, emailInput, passwordInput);
            const user = userCredential.user;

            await setDoc(doc(db, "utilisateurs", user.uid), {
                username: usernameInput,
                email: emailInput,
                dateCreation: new Date()
            });

            showAuthMessage(registerForm, "#007bff", "🎉 Compte créé avec succès ! Vous pouvez maintenant vous connecter.");
            registerForm.reset();
        } catch (error) {
            console.error("Erreur lors de l'inscription:", error);
            let msg = "❌ Erreur : impossible de créer le compte.";
            if (error.code === "auth/email-already-in-use") {
                msg = "❌ Cette adresse email est déjà associée à un compte.";
            } else if (error.code === "auth/weak-password") {
                msg = "❌ Le mot de passe doit contenir au moins 6 caractères.";
            } else if (error.code === "auth/invalid-email") {
                msg = "❌ Adresse email invalide.";
            }
            showAuthMessage(registerForm, "red", msg);
        }
    });
}

// --- GESTION DE LA CONNEXION (Login) ---
const loginForm = document.querySelector(".form-box.login form");

if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const emailInput = loginForm.querySelector('input[type="email"]').value.trim();
        const passwordInput = loginForm.querySelector('input[type="password"]').value;

        try {
            await signInWithEmailAndPassword(auth, emailInput, passwordInput);
            showAuthMessage(loginForm, "#007bff", "✅ Connexion réussie ! Redirection...");
            loginForm.reset();

            setTimeout(() => {
                window.location.href = "index.html";
            }, 1500);
        } catch (error) {
            console.error("Erreur lors de la connexion:", error);
            showAuthMessage(loginForm, "red", "❌ Email ou mot de passe incorrect.");
        }
    });
}

// --- GESTION DE L'OUBLI DE MOT DE PASSE ---
const forgotPasswordBtn = document.querySelector(".forgot-link a");

if (forgotPasswordBtn && loginForm) {
    forgotPasswordBtn.addEventListener("click", async (e) => {
        e.preventDefault();

        let emailInput = loginForm.querySelector('input[type="email"]').value.trim();
        if (!emailInput) {
            emailInput = prompt("Veuillez entrer votre adresse email pour réinitialiser votre mot de passe :");
            if (!emailInput) return;
            emailInput = emailInput.trim();
        }

        try {
            await sendPasswordResetEmail(auth, emailInput);
            showAuthMessage(loginForm, "#007bff", "✅ Email de réinitialisation envoyé ! Vérifiez votre boîte de réception.");
        } catch (error) {
            console.error("Erreur lors de la réinitialisation:", error);
            let errorMessage = "❌ Erreur lors de l'envoi.";
            if (error.code === "auth/user-not-found" || error.code === "auth/invalid-email") {
                errorMessage = "❌ Adresse email incorrecte ou introuvable.";
            }
            showAuthMessage(loginForm, "red", errorMessage);
        }
    });
}

// --- GESTION DE LA CONNEXION AVEC GOOGLE ---
const googleLoginBtn = document.getElementById("btn-google-login");
const googleRegisterBtn = document.getElementById("btn-google-register");

async function handleGoogleLogin(e, formElement) {
    e.preventDefault();
    const provider = new GoogleAuthProvider();
    try {
        const result = await signInWithPopup(auth, provider);
        const user = result.user;

        const userDoc = await getDoc(doc(db, "utilisateurs", user.uid));
        if (!userDoc.exists()) {
            await setDoc(doc(db, "utilisateurs", user.uid), {
                username: user.displayName || "Utilisateur Google",
                email: user.email,
                dateCreation: new Date()
            });
        }

        showAuthMessage(formElement, "#007bff", "✅ Connexion Google réussie ! Redirection...");
        setTimeout(() => {
            window.location.href = "index.html";
        }, 1500);
    } catch (error) {
        console.error("Erreur connexion Google:", error);
        showAuthMessage(formElement, "red", "❌ Erreur lors de la connexion avec Google.");
    }
}

if (googleLoginBtn && loginForm) {
    googleLoginBtn.addEventListener("click", (e) => handleGoogleLogin(e, loginForm));
}
if (googleRegisterBtn && registerForm) {
    googleRegisterBtn.addEventListener("click", (e) => handleGoogleLogin(e, registerForm));
}
