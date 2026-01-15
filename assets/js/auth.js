import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signInWithPopup,
    GoogleAuthProvider,
    GithubAuthProvider,
    signOut,
    onAuthStateChanged,
    sendEmailVerification,
    sendPasswordResetEmail,
    updateProfile
} from "firebase/auth";
import { auth } from "./firebase.js";


// --- UI Logic (Preserved) ---
window.switchTab = function (tab) {
    const loginToggle = document.getElementById('login-toggle');
    const signupToggle = document.getElementById('signup-toggle');

    // Safety check if elements exist on this page
    if (loginToggle) loginToggle.classList.toggle('active', tab === 'login');
    if (signupToggle) signupToggle.classList.toggle('active', tab === 'signup');

    const loginForm = document.getElementById('login-form');
    const signupForm = document.getElementById('signup-form');

    if (loginForm && signupForm) {
        if (tab === 'login') {
            signupForm.classList.remove('active');
            setTimeout(() => {
                loginForm.classList.add('active');
                loginForm.style.animation = 'none';
                loginForm.offsetHeight;
                loginForm.style.animation = 'fadeIn 0.4s ease forwards';
            }, 50);
        } else {
            loginForm.classList.remove('active');
            setTimeout(() => {
                signupForm.classList.add('active');
                signupForm.style.animation = 'none';
                signupForm.offsetHeight;
                signupForm.style.animation = 'fadeIn 0.4s ease forwards';
            }, 50);
        }
    }
};

// --- Auth Functions ---

// 1. Google Sign-In
window.handleGoogleLogin = async function () {
    const provider = new GoogleAuthProvider();
    try {
        const result = await signInWithPopup(auth, provider);
        console.log("Google Sign-In Success:", result.user);
        // Redirect handled by onAuthStateChanged
    } catch (error) {
        if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
            console.warn("Google Sign-In cancelled by user.");
            return; // Silently ignore
        }
        console.error("Google Sign-In Error:", error.message);
        alert("Google Sign-In failed: " + error.message);
    }
};

// 2. GitHub Sign-In
window.handleGithubLogin = async function () {
    const provider = new GithubAuthProvider();
    try {
        const result = await signInWithPopup(auth, provider);
        console.log("GitHub Sign-In Success:", result.user);
        // Redirect handled by onAuthStateChanged
    } catch (error) {
        if (error.code === 'auth/cancelled-popup-request' || error.code === 'auth/popup-closed-by-user') {
            console.warn("GitHub Sign-In cancelled by user.");
            return; // Silently ignore
        }
        console.error("GitHub Sign-In Error:", error.message);
        alert("GitHub Sign-In failed: " + error.message);
    }
};

// 2. Email Sign-Up + Verification
window.handleSignup = async function (e) {
    if (e) e.preventDefault();

    const name = document.getElementById('signup-name').value;
    const email = document.getElementById('signup-email').value;
    const password = document.getElementById('signup-password').value;

    if (!email || !password) {
        alert("Please enter email and password");
        return;
    }

    const btn = e.target.querySelector('button[type="submit"]');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Signing Up...';
    btn.disabled = true;

    try {
        // Create user
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        console.log("User created:", user.uid);

        // Update profile with name
        if (name) {
            await updateProfile(user, { displayName: name });
        }

        // Send verification email
        await sendEmailVerification(user);
        console.log("Verification email sent");
        alert("Account created! Please check your email to verify your account before logging in.");

    } catch (error) {
        console.error("Sign-Up Error:", error);
        alert("Sign-Up failed: " + error.message);
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
};

// 3. Login
window.handleLogin = async function (e) {
    if (e) e.preventDefault();

    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
        alert("Please enter email and password");
        return;
    }

    const btn = e.target.querySelector('button[type="submit"]');
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Signing In...';
    btn.disabled = true;

    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        console.log("Logged in:", userCredential.user.uid);
        // Redirect handled by onAuthStateChanged
    } catch (error) {
        console.error("Login Error:", error);
        alert("Login failed: " + error.message);
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
};

// 4. Logout (Global helper) - Complete session cleanup
window.handleLogout = async function () {
    try {
        await signOut(auth);
        // Clear all local storage and session data
        localStorage.clear();
        sessionStorage.clear();
        console.log("Logged out - all sessions cleared");
        // Redirect to landing page
        window.location.href = 'index.html';
    } catch (error) {
        console.error("Logout Error:", error);
        alert("Logout failed: " + error.message);
    }
};

// 5. Forgot Password
window.handleForgotPassword = async function (e) {
    if (e) e.preventDefault();

    const emailInput = document.getElementById('forgot-email');
    const email = emailInput ? emailInput.value : '';

    if (!email) {
        alert("Please enter your email address");
        return;
    }

    const btn = e ? e.target.querySelector('button[type="submit"]') : null;
    let originalText = '';

    if (btn) {
        originalText = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Sending...';
        btn.disabled = true;
    }

    try {
        await sendPasswordResetEmail(auth, email);
        console.log("Password reset email sent to:", email);

        if (btn) {
            btn.innerHTML = '<i class="fa-solid fa-check"></i> Email Sent!';
            btn.style.background = 'linear-gradient(135deg, #10B981 0%, #059669 100%)';
        }

        // Close modal and reset after success
        setTimeout(() => {
            const modal = document.getElementById('forgot-password-modal');
            if (modal) modal.classList.remove('active');

            if (btn) {
                btn.innerHTML = 'Send Reset Link <i class="fa-solid fa-paper-plane"></i>';
                btn.style.background = '';
                btn.disabled = false;
            }
            if (emailInput) emailInput.value = '';
        }, 1500);

    } catch (error) {
        console.error("Password Reset Error:", error);
        alert("Failed to send password reset email: " + error.message);

        if (btn) {
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    }
};

// --- Profile UI Helper ---
function getAuthProvider(user) {
    if (!user.providerData || user.providerData.length === 0) {
        return 'email';
    }
    const provider = user.providerData[0].providerId;
    if (provider.includes('google')) return 'google';
    if (provider.includes('github')) return 'github';
    return 'email';
}

function updateProfileUI(user) {
    if (!user) return;

    const provider = getAuthProvider(user);
    let displayName = user.displayName;

    // Logic for GitHub Username
    if (provider === 'github') {
        // Attempt to get the GitHub username (screenName) which is often stored in reloadUserInfo
        if (user.reloadUserInfo && user.reloadUserInfo.screenName) {
            displayName = user.reloadUserInfo.screenName;
        } else if (user.reloadUserInfo && user.reloadUserInfo.providerUserInfo && user.reloadUserInfo.providerUserInfo.length > 0) {
            // Fallback deep check
            const ghInfo = user.reloadUserInfo.providerUserInfo.find(p => p.providerId === 'github.com');
            if (ghInfo && ghInfo.screenName) displayName = ghInfo.screenName;
        }
    }

    // Fallback if no specific display name found
    if (!displayName) {
        displayName = user.email?.split('@')[0] || 'User';
    }

    const email = user.email || '';
    const initial = displayName.charAt(0).toUpperCase();

    // Update avatar
    const avatar = document.getElementById('user-avatar');
    if (avatar) {
        if (user.photoURL) {
            avatar.innerHTML = `<img src="${user.photoURL}" alt="Profile" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">`;
        } else {
            avatar.innerHTML = initial; // Ensure it's not sticking if image fails, though InnerHTML replaces content.
            avatar.style.backgroundColor = 'var(--primary-color)'; // Ensure background is set
            avatar.style.color = 'white';
        }
    }

    // Update dropdown info
    const nameEl = document.getElementById('user-name');
    const emailEl = document.getElementById('user-email');
    const providerEl = document.getElementById('user-provider');

    if (nameEl) nameEl.textContent = displayName;
    if (emailEl) emailEl.textContent = email;
    if (providerEl) {
        const providerLabels = {
            'google': '<i class="fa-brands fa-google"></i> Google',
            'github': '<i class="fa-brands fa-github"></i> GitHub',
            'email': '<i class="fa-solid fa-envelope"></i> Email'
        };
        providerEl.innerHTML = providerLabels[provider] || '<i class="fa-solid fa-envelope"></i> Email';
    }

    console.log(`Profile UI updated: ${displayName} (${provider})`);
}

// --- Auth State Observer ---
onAuthStateChanged(auth, (user) => {
    const currentPath = window.location.pathname;

    if (user) {
        console.log("User is signed in:", user.email);

        // Update profile UI on dashboard
        if (currentPath.includes('dashboard.html')) {
            updateProfileUI(user);

            // Show Dashboard Content & Hide Loader
            const loader = document.getElementById('auth-loader');
            const navbar = document.getElementById('glassNavbar');
            const appContainer = document.getElementById('app-container');

            if (loader) loader.style.display = 'none';
            if (navbar) navbar.style.display = 'block'; // Or flex, depending on CSS
            if (appContainer) appContainer.style.display = 'flex'; // app-container is usually flex
        }

        // If on public auth pages (login/register), redirect to dashboard
        if (currentPath.includes('login.html') || currentPath.includes('register.html')) {
            window.location.href = 'dashboard.html';
        }

    } else {
        console.log("User is signed out");
        // If on protected dashboard, redirect to login
        if (currentPath.includes('dashboard.html')) {
            window.location.href = 'login.html';
        }
    }
});

// Setup Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    // Google Buttons
    const googleBtns = document.querySelectorAll('.social-btn');
    googleBtns.forEach(btn => {
        if (btn.innerText.includes('Google') || btn.innerHTML.includes('google')) {
            btn.addEventListener('click', window.handleGoogleLogin);
        }
    });

    // Check for floating label state on load (Preserved)
    document.querySelectorAll('.form-field').forEach(input => {
        if (input.value) {
            input.setAttribute('value', input.value);
        }
    });
});
