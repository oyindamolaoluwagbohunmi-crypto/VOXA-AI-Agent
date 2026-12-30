/* =========================================================
   VOXA: COMPLETE FRONTEND APPLICATION
   The voice that works for you.

   Authentication: DEMO ONLY
   Payments: NOT YET CONNECTED
   Automatic VAD: DISABLED
   Voice interruption: MANUAL
========================================================= */


/* =========================================================
   1. CONFIGURATION
========================================================= */

// Port 5500 is the separate local page server. Otherwise the backend
// served this page, so the API is at the same address.
const API_URL = location.port === "5500" ? "http://127.0.0.1:8000" : location.origin;

const STORAGE_KEYS = {
    theme: "voxa-theme",
    profile: "voxa-profile",
    preferences: "voxa-preferences",
    session: "voxa-session-id",
    usage: "voxa-usage",
    selectedPlan: "voxa-selected-plan"
};

const DEFAULT_PROFILE = {
    name: "",
    email: "",
    language: "en-US"
};

const DEFAULT_PREFERENCES = {
    interfaceLanguage: "en-US",
    speakingLanguage: "en-US",
    voiceLanguage: "en-US",
    language: "en-US",
    voiceRate: 1,
    voiceName: "Microsoft Zira - English (United States)",
    darkMode: true,
    autoLanguage: true,
    languageSwitch: true,
    notifications: true,
    sound: true,
    saveHistory: true,
    personalisation: true
};


/* =========================================================
   2. APPLICATION STATE
========================================================= */

let sessionId = localStorage.getItem(STORAGE_KEYS.session);

let recognition = null;

let isListening = false;
let isSpeaking = false;
let isThinking = false;

let speechQueue = [];
let speechGeneration = 0;

let selectedLanguage = "en-US";
let interfaceLanguage = "en-US";
let speakingLanguage = "en-US";
let voiceLanguage = "en-US";
let selectedVoice = null;

let currentView = "home";
let billingPeriod = "monthly";

let currentProfile = {
    ...DEFAULT_PROFILE,
    ...loadStoredObject(STORAGE_KEYS.profile)
};

let currentPreferences = {
    ...DEFAULT_PREFERENCES,
    ...loadStoredObject(STORAGE_KEYS.preferences)
};

let conversationCount = 0;
let taskCount = 0;


/* =========================================================
   3. DOM HELPERS
========================================================= */

const $ = (selector, parent = document) =>
    parent.querySelector(selector);

const $$ = (selector, parent = document) =>
    [...parent.querySelectorAll(selector)];


function setText(selector, value) {

    const element = $(selector);

    if (element) {
        element.textContent = value;
    }

}


function loadStoredObject(key) {

    try {
        return JSON.parse(
            localStorage.getItem(key) || "{}"
        );

    } catch {
        return {};
    }

}


function saveStoredObject(key, value) {

    localStorage.setItem(
        key,
        JSON.stringify(value)
    );

}


function getInputValue(form, selectors) {

    for (const selector of selectors) {

        const input = $(selector, form);

        if (input?.value?.trim()) {
            return input.value.trim();
        }

    }

    return "";

}


/* =========================================================
   4. USAGE TRACKING
========================================================= */

function loadUsage() {

    const usage = loadStoredObject(
        STORAGE_KEYS.usage
    );

    conversationCount = Number(
        usage.conversations || 0
    );

    taskCount = Number(
        usage.tasks || 0
    );

    updateUsageDisplay();

}


function saveUsage() {

    saveStoredObject(
        STORAGE_KEYS.usage,
        {
            conversations: conversationCount,
            tasks: taskCount
        }
    );

    updateUsageDisplay();

}


function updateUsageDisplay() {

    setText(
        "#usageConversations",
        conversationCount
    );

    setText(
        "#usageTasks",
        taskCount
    );

}


/* =========================================================
   5. TOAST NOTIFICATIONS
========================================================= */

function showToast(message, type = "success") {

    let container =
        $("#toastContainer") ||
        $(".toast-container");

    if (!container) {

        container = document.createElement("div");

        container.className = "toast-container";

        document.body.appendChild(container);

    }

    const toast = document.createElement("div");

    toast.className = `toast ${type}`;

    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3500);

}


/* =========================================================
   6. WEBSITE / AUTH / DASHBOARD VISIBILITY
========================================================= */

function showPublicWebsite() {

    $("#publicSite")?.classList.remove("hidden");

    $("#authArea")?.classList.add("hidden");

    $("#appArea")?.classList.add("hidden");

    document.body.classList.remove("dashboard-open");

    closePublicMenu();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


function showAuthentication() {

    $("#publicSite")?.classList.add("hidden");

    $("#authArea")?.classList.remove("hidden");

    $("#appArea")?.classList.add("hidden");

    document.body.classList.remove("dashboard-open");

    closePublicMenu();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


function showDashboard() {

    $("#publicSite")?.classList.add("hidden");

    $("#authArea")?.classList.add("hidden");

    $("#appArea")?.classList.remove("hidden");

    document.body.classList.add("dashboard-open");

    showPage("home");

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


/* =========================================================
   7. THEME MANAGEMENT
========================================================= */

const THEME_KEY = "voxa-theme-choice";

function initializeTheme() {

    // theme-init.js already chose: saved choice, else system setting.
    applyTheme(document.documentElement.dataset.theme || "dark");

}


function applyTheme(theme, remember = false) {

    const isLight = theme === "light";

    document.documentElement.dataset.theme = isLight ? "light" : "dark";

    document.body.classList.toggle("light-mode", isLight);

    if (remember) {

        localStorage.setItem(THEME_KEY, theme);

    }

    currentPreferences.darkMode = !isLight;

    updateThemeButtons(isLight);

}


function updateThemeButtons(isLight) {

    [
        "#themeToggle",
        "#settingsThemeToggle",
        "#appearanceToggle",
        "#darkModeSetting"
    ].forEach(selector => {

        const button = $(selector);

        if (!button) return;

        if (
            button.type === "checkbox" ||
            button.type === "switch"
        ) {

            button.checked = isLight;

        } else {

            button.setAttribute(
                "aria-label",
                isLight
                    ? "Switch to dark mode"
                    : "Switch to light mode"
            );

        }

    });

}


function toggleTheme() {

    const currentlyLight =
        document.body.classList.contains("light-mode");

    applyTheme(
        currentlyLight ? "dark" : "light",
        true
    );

}


function initializeThemeControls() {

    $$("[data-theme-toggle]").forEach(button => {
        button.addEventListener("click", toggleTheme);
    });

    [
        "#themeToggle",
        "#settingsThemeToggle",
        "#appearanceToggle"
    ].forEach(selector => {

        $(selector)?.addEventListener(
            "click",
            toggleTheme
        );

    });

    $("#darkModeSetting")?.addEventListener(
        "change",
        event => {

            applyTheme(
                event.target.checked
                    ? "light"
                    : "dark",
                true
            );

        }
    );

}


/* =========================================================
   8. DASHBOARD NAVIGATION
========================================================= */

const PAGE_TITLES = {

    home: "Home",
    conversations: "Conversations",
    tasks: "Tasks",
    reminders: "Reminders",
    projects: "Projects",
    "voice-library": "Voice Library",
    analytics: "Analytics",
    settings: "Settings",
    profile: "My Profile",
    usage: "Usage & Billing",
    billing: "Billing",
    help: "Help & Support"

};


function showPage(pageName) {

    const target = $(
        `.dashboard-view[data-view="${pageName}"]`
    );

    if (!target) {

        console.warn(
            `VOXA: Dashboard page "${pageName}" was not found.`
        );

        return;

    }

    $$(".dashboard-view").forEach(page => {

        page.classList.remove("active");

    });

    target.classList.add("active");

    $$(
        ".sidebar-link[data-view], .nav-link[data-view]"
    ).forEach(item => {

        item.classList.toggle(
            "active",
            item.dataset.view === pageName
        );

    });

    currentView = pageName;

    $("#appArea").dataset.page = pageName;

    setText(
        "#pageTitle",
        PAGE_TITLES[pageName] || pageName
    );

    closeMobileSidebar();

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


function initializeNavigation() {

    const navigationButtons = $$(
        [
            "#sidebar [data-view]",
            ".topbar [data-view]",
            ".sidebar-link[data-view]",
            ".nav-link[data-view]"
        ].join(",")
    );

    navigationButtons.forEach(item => {

        item.addEventListener("click", event => {

            event.preventDefault();

            const view = item.dataset.view;

            if (view) {
                showPage(view);
            }

        });

    });

    $$("[data-goto]").forEach(button => {

        button.addEventListener("click", () => {

            const destination = button.dataset.goto;

            if (destination) {
                showPage(destination);
            }

        });

    });

}


/* =========================================================
   9. MOBILE SIDEBAR
========================================================= */

function openMobileSidebar() {

    $("#sidebar")?.classList.add("open");

    $("#sidebarOverlay")?.classList.add("active");

    document.body.style.overflow = "hidden";

}


function closeMobileSidebar() {

    $("#sidebar")?.classList.remove("open");

    $("#sidebarOverlay")?.classList.remove("active");

    document.body.style.overflow = "";

}


function initializeMobileSidebar() {

    $("#menuToggle")?.addEventListener(
        "click",
        openMobileSidebar
    );

    $("#sidebarClose")?.addEventListener(
        "click",
        closeMobileSidebar
    );

    $("#sidebarOverlay")?.addEventListener(
        "click",
        closeMobileSidebar
    );

}


/* =========================================================
   10. PUBLIC WEBSITE NAVIGATION
========================================================= */

function closePublicMenu() {

    $(".public-nav-links")?.classList.remove("open");

}


function initializePublicNavigation() {

    const menuButton = $("#publicMenuToggle");

    const navLinks = $(".public-nav-links");

    if (menuButton && navLinks) {

        menuButton.addEventListener("click", () => {

            navLinks.classList.toggle("open");

        });

        $$("a", navLinks).forEach(link => {

            link.addEventListener("click", closePublicMenu);

        });

    }

    $$("[data-scroll]").forEach(button => {

        button.addEventListener("click", () => {

            const target = document.getElementById(
                button.dataset.scroll
            );

            target?.scrollIntoView({
                behavior: "smooth"
            });

            closePublicMenu();

        });

    });

}


/* =========================================================
   11. AUTHENTICATION NAVIGATION
========================================================= */

function showAuthScreen(screenName) {

    const authArea = $("#authArea");

    if (!authArea) return;

    const screenMap = {

        signin: "signinView",
        signup: "signupView",
        forgot: "forgotView",
        "forgot-password": "forgotView"

    };

    const targetId =
        screenMap[screenName] || screenName;

    const target = $(`#${targetId}`);

    if (!target) {

        console.warn(
            `VOXA: Authentication screen "${screenName}" not found.`
        );

        return;

    }

    $$(".auth-form-view", authArea).forEach(view => {

        view.classList.add("hidden");

    });

    target.classList.remove("hidden");

    showAuthentication();

}


function initializeAuthNavigation() {

    $$("[data-auth]").forEach(button => {

        button.addEventListener("click", event => {

            event.preventDefault();

            const destination = button.dataset.auth;

            if (
                destination === "signin" ||
                destination === "signup"
            ) {

                showAuthScreen(destination);

            }

        });

    });

    $$("[data-auth-view]").forEach(button => {

        button.addEventListener("click", event => {

            event.preventDefault();

            showAuthScreen(
                button.dataset.authView
            );

        });

    });

    $("#backToWebsite")?.addEventListener(
        "click",
        event => {

            event.preventDefault();

            showPublicWebsite();

        }
    );

    $$("[data-toggle-password]").forEach(button => {

        button.addEventListener("click", () => {

            const input = $(
                button.dataset.togglePassword
            );

            if (!input) return;

            input.type =
                input.type === "password"
                    ? "text"
                    : "password";

            button.textContent =
                input.type === "password"
                    ? "Show"
                    : "Hide";

        });

    });

}


/* =========================================================
   12. DEMO AUTHENTICATION
========================================================= */

function enterDemoDashboard(form, formType) {

    // Online, only a verified Google account can use VOXA.
    if (VOXA_ONLINE) {
        showToast("Please use Continue with Google to sign in.", "error");
        return;
    }

    let name = "";
    let email = "";

    if (formType === "signup") {

        name = getInputValue(form, [
            "#signupName",
            "#signupFullName",
            'input[name="name"]',
            'input[name="fullName"]',
            'input[autocomplete="name"]'
        ]);

        email = getInputValue(form, [
            "#signupEmail",
            'input[name="email"]',
            'input[type="email"]'
        ]);

    } else {

        email = getInputValue(form, [
            "#signinEmail",
            'input[name="email"]',
            'input[type="email"]'
        ]);

        name = currentProfile.name;

    }

    if (email) {
        currentProfile.email = email;
    }

    if (name) {
        currentProfile.name = name;
    }

    if (!currentProfile.name) {

        currentProfile.name =
            email
                ? email.split("@")[0]
                : "VOXA User";

    }

    currentProfile.picture = "";

    saveStoredObject(
        STORAGE_KEYS.profile,
        currentProfile
    );

    localStorage.setItem("voxa-auth", "demo");

    updateProfileDisplay();

    showDashboard();

    showToast(
        "Welcome to VOXA! You're viewing the dashboard in demo mode."
    );

}


function initializeAuthForms() {

    const signinForm = $("#signinForm");
    const signupForm = $("#signupForm");
    const forgotForm = $("#forgotForm");

    signinForm?.addEventListener("submit", event => {

        event.preventDefault();

        if (!signinForm.reportValidity()) return;

        enterDemoDashboard(signinForm, "signin");

    });

    signupForm?.addEventListener("submit", event => {

        event.preventDefault();

        if (!signupForm.reportValidity()) return;

        enterDemoDashboard(signupForm, "signup");

    });

    forgotForm?.addEventListener("submit", event => {

        event.preventDefault();

        if (!forgotForm.reportValidity()) return;

        showToast(
            "Password recovery will be available when authentication is connected.",
            "info"
        );

    });

}


/* =========================================================
   13. PRICING
========================================================= */

function initializePricingToggle() {

    const monthlyButton = $("#monthlyBilling");
    const yearlyButton = $("#yearlyBilling");

    monthlyButton?.addEventListener("click", () => {

        billingPeriod = "monthly";

        monthlyButton.classList.add("active");

        yearlyButton?.classList.remove("active");

        updatePricingDisplay();

    });

    yearlyButton?.addEventListener("click", () => {

        billingPeriod = "yearly";

        yearlyButton.classList.add("active");

        monthlyButton?.classList.remove("active");

        updatePricingDisplay();

    });

    updatePricingDisplay();

}


function updatePricingDisplay() {

    $$("[data-monthly], [data-yearly]").forEach(element => {

        const value =
            billingPeriod === "yearly"
                ? element.dataset.yearly
                : element.dataset.monthly;

        if (value !== undefined) {
            element.textContent = value;
        }

    });

    $$("[data-monthly-price]").forEach(element => {

        const value =
            billingPeriod === "yearly"
                ? element.dataset.yearlyPrice
                : element.dataset.monthlyPrice;

        if (value !== undefined) {
            element.textContent = value;
        }

    });

    $$("[data-price-period], [data-billing-period]").forEach(element => {

        element.textContent =
            billingPeriod === "yearly"
                ? "billed yearly"
                : "billed monthly";

    });

}


function initializePlanButtons() {

    $$("[data-plan]").forEach(button => {

        button.addEventListener("click", () => {

            const selectedPlan = button.dataset.plan;

            localStorage.setItem(
                STORAGE_KEYS.selectedPlan,
                selectedPlan
            );

            showToast(
                `${selectedPlan} plan selected. Payment processing will be connected later.`,
                "info"
            );

        });

    });

}


/* =========================================================
   14. SETTINGS TABS
========================================================= */

function initializeSettingsTabs() {

    const tabs = $$("[data-settings-tab]");

    const panels = $$("[data-settings-panel]");

    tabs.forEach(tab => {

        tab.addEventListener("click", () => {

            const targetName = tab.dataset.settingsTab;

            tabs.forEach(item => {
                item.classList.remove("active");
            });

            panels.forEach(panel => {
                panel.classList.remove("active");
            });

            tab.classList.add("active");

            const target = $(
                `[data-settings-panel="${targetName}"]`
            );

            target?.classList.add("active");

        });

    });

}


/* =========================================================
   15. PROFILE MANAGEMENT
========================================================= */

function saveProfile() {

    const name =
        $("#profileName")?.value?.trim() ||
        $("#profileDisplayName")?.value?.trim() ||
        "";

    const email =
        $("#profileEmail")?.value?.trim() ||
        $("#profileDisplayEmail")?.value?.trim() ||
        "";

    if (name) {
        currentProfile.name = name;
    }

    if (email) {
        currentProfile.email = email;
    }

    saveStoredObject(
        STORAGE_KEYS.profile,
        currentProfile
    );

    updateProfileDisplay();

    showToast(
        "Profile information saved on this device."
    );

}


function updateProfileDisplay() {

    const name =
        currentProfile.name || "VOXA User";

    const email =
        currentProfile.email || "Add your email address";

    [
        "#profileDisplayName",
        "#topbarUserName",
        "#sidebarUserName",
        ".topbar-user-name"
    ].forEach(selector => {

        setText(selector, name);

    });

    [
        "#profileDisplayEmail",
        "#sidebarUserEmail"
    ].forEach(selector => {

        setText(selector, email);

    });

    const initials = name
        .split(" ")
        .filter(Boolean)
        .map(part => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    [
        "#profileAvatar",
        "#topbarAvatar",
        "#sidebarAvatar",
        ".profile-avatar"
    ].forEach(selector => {

        $$(selector).forEach(element => {
            element.textContent = initials || "V";

            if (currentProfile.picture) {

                const photo = document.createElement("img");

                photo.src = currentProfile.picture;
                photo.alt = "";
                photo.referrerPolicy = "no-referrer";

                element.replaceChildren(photo);

            }
        });

    });

    if ($("#profileName")) {
        $("#profileName").value = currentProfile.name;
    }

    if ($("#profileEmail")) {
        $("#profileEmail").value = currentProfile.email;
    }

}


function initializeProfile() {

    updateProfileDisplay();

    $("#saveProfile")?.addEventListener(
        "click",
        saveProfile
    );

    $("#profileForm")?.addEventListener(
        "submit",
        event => {

            event.preventDefault();

            saveProfile();

        }
    );

}


/* =========================================================
   16. PREFERENCES
========================================================= */

function loadPreferences() {

    currentPreferences = {
        ...DEFAULT_PREFERENCES,
        ...loadStoredObject(STORAGE_KEYS.preferences)
    };

    interfaceLanguage =
        currentPreferences.interfaceLanguage || "en-US";

    speakingLanguage =
        currentPreferences.speakingLanguage ||
        currentPreferences.language ||
        "en-US";

    voiceLanguage =
        currentPreferences.voiceLanguage ||
        speakingLanguage;

    selectedLanguage = speakingLanguage;

    const preferredLanguage = $("#preferredLanguage");

    if (preferredLanguage) {

        const languageMap = {
            "en-US": "en",
            "en-NG": "en",
            "yo-NG": "yo",
            "pcm-NG": "pcm",
            "ig-NG": "ig",
            "ha-NG": "ha"
        };

        const savedLanguage = currentPreferences.autoLanguage
    ? "auto"
    : (
        languageMap[speakingLanguage] ||
        speakingLanguage.split("-")[0]
    );

        if (
            [...preferredLanguage.options].some(
                option => option.value === savedLanguage
            )
        ) {
            preferredLanguage.value = savedLanguage;
        }

    }

    const voiceSpeed = $("#voiceSpeed");

    if (voiceSpeed) {
        voiceSpeed.value = currentPreferences.voiceRate;
    }

    const switchPreferences = {

        darkModeSetting: !currentPreferences.darkMode,
        autoLanguageSetting: currentPreferences.autoLanguage,
        languageSwitchSetting: currentPreferences.languageSwitch,
        notificationsSetting: currentPreferences.notifications,
        soundSetting: currentPreferences.sound,
        saveHistorySetting: currentPreferences.saveHistory,
        personalisationSetting: currentPreferences.personalisation

    };

    Object.entries(switchPreferences).forEach(([id, value]) => {

        const element = document.getElementById(id);

        if (element) {
            element.checked = Boolean(value);
        }

    });

}


function savePreferences() {

    const languageValue =
        $("#preferredLanguage")?.value || "en";

    const languageMap = {
        en: "en-US",
        yo: "yo-NG",
        pcm: "pcm-NG",
        ig: "ig-NG",
        ha: "ha-NG",
        fr: "fr",
        es: "es",
        pt: "pt",
        ar: "ar",
        hi: "hi",
        zh: "zh"
    };

    currentPreferences.autoLanguage =
    languageValue === "auto";

if (languageValue !== "auto") {

    speakingLanguage =
        languageMap[languageValue] || languageValue;

}

    selectedLanguage = speakingLanguage;

    voiceLanguage = speakingLanguage;

    const rate =
        Number($("#voiceSpeed")?.value) ||
        currentPreferences.voiceRate;

    const voice =
        $("#voiceSelection")?.value ||
        currentPreferences.voiceName;

    currentPreferences = {

        ...currentPreferences,

        speakingLanguage,
        voiceLanguage,
        language: speakingLanguage,
        voiceRate: rate,
        voiceName: voice

    };

    saveStoredObject(
        STORAGE_KEYS.preferences,
        currentPreferences
    );

    selectPreferredVoice();

    showToast(
        "Your preferences have been saved."
    );

}


function initializePreferenceSwitches() {

    const switchSettings = {

        darkModeSetting: value => {
            currentPreferences.darkMode = !value;
            applyTheme(value ? "light" : "dark", true);
        },

        autoLanguageSetting: value => {
            currentPreferences.autoLanguage = value;
        },

        languageSwitchSetting: value => {
            currentPreferences.languageSwitch = value;
        },

        notificationsSetting: value => {
            currentPreferences.notifications = value;
        },

        soundSetting: value => {
            currentPreferences.sound = value;
        },

        saveHistorySetting: value => {
            currentPreferences.saveHistory = value;
        },

        personalisationSetting: value => {
            currentPreferences.personalisation = value;
        }

    };

    Object.entries(switchSettings).forEach(([id, callback]) => {

        const element = document.getElementById(id);

        if (!element) return;

        element.addEventListener("change", () => {

            callback(element.checked);

            saveStoredObject(
                STORAGE_KEYS.preferences,
                currentPreferences
            );

        });

    });

}


function initializePreferences() {

    $("#preferredLanguage")?.addEventListener(
        "change",
        event => {

            const languageMap = {
                en: "en-US",
                yo: "yo-NG",
                pcm: "pcm-NG",
                ig: "ig-NG",
                ha: "ha-NG",
                fr: "fr",
                es: "es",
                pt: "pt",
                ar: "ar",
                hi: "hi",
                zh: "zh"
            };

            currentPreferences.autoLanguage =
                event.target.value === "auto";

            if (!currentPreferences.autoLanguage) {

                speakingLanguage =
                    languageMap[event.target.value] ||
                    event.target.value;

                selectedLanguage = speakingLanguage;
                voiceLanguage = speakingLanguage;

                selectPreferredVoice();

            }

            saveStoredObject(
                STORAGE_KEYS.preferences,
                currentPreferences
            );

        }
    );

}


/* =========================================================
   17. VOICE LIBRARY
========================================================= */

function initializeVoiceLibrary() {

    if (!("speechSynthesis" in window)) {
        return;
    }

    const loadVoices = () => {

        const voices = speechSynthesis.getVoices();

        if (!voices.length) return;

        const selectors = [
            "#voiceSelection",
            "#settingsVoiceSelection",
            "#voiceSelect",
            "#preferredVoice"
        ].map(selector => $(selector)).filter(Boolean);

        selectors.forEach(selector => {

            const previousValue = selector.value;

            selector.innerHTML = "";

            voices.forEach(voice => {

                const option = document.createElement("option");

                option.value = voice.name;

                option.textContent =
                    `${voice.name} (${voice.lang})`;

                selector.appendChild(option);

            });

            if (
                previousValue &&
                [...selector.options].some(
                    option => option.value === previousValue
                )
            ) {
                selector.value = previousValue;
            }

        });

       const preferences = {
    ...DEFAULT_PREFERENCES,
    ...loadStoredObject(STORAGE_KEYS.preferences)
};

const savedVoiceName =
    preferences.voiceName || "Microsoft Zira - English (United States)";

if (voices.some(voice => voice.name === savedVoiceName)) {

    selectors.forEach(selector => {
        selector.value = savedVoiceName;
    });

}

        selectPreferredVoice();

    };

    loadVoices();

    speechSynthesis.onvoiceschanged = loadVoices;

    [
        "#previewVoice",
        "#previewVoiceButton"
    ].forEach(selector => {

        $(selector)?.addEventListener("click", () => {

            const voiceSelector =
                $("#voiceSelection") ||
                $("#settingsVoiceSelection") ||
                $("#voiceSelect");

            const selectedName = voiceSelector?.value;

            selectedVoice = speechSynthesis
                .getVoices()
                .find(voice => voice.name === selectedName);

            speakText(
                "Hello! I'm VOXA. The voice that works for you.",
                false
            );

        });

    });

    [
        "#voiceSelection",
        "#settingsVoiceSelection",
        "#voiceSelect",
        "#preferredVoice"
    ].forEach(selector => {

        $(selector)?.addEventListener("change", event => {

            selectedVoice = speechSynthesis
                .getVoices()
                .find(voice => voice.name === event.target.value);

            currentPreferences.voiceName =
                event.target.value;

            saveStoredObject(
                STORAGE_KEYS.preferences,
                currentPreferences
            );

        });

    });

}



/* =========================================================
   18. VOICE SELECTION
========================================================= */

function selectPreferredVoice() {

    if (!("speechSynthesis" in window)) {
        return;
    }

    const voices = speechSynthesis.getVoices();

    if (!voices.length) return;

    const preferences = {
        ...DEFAULT_PREFERENCES,
        ...loadStoredObject(STORAGE_KEYS.preferences)
    };

    const savedVoiceName =
        preferences.voiceName ||
        "Microsoft Zira - English (United States)";

    const savedVoice = voices.find(
        voice => voice.name === savedVoiceName
    );

    if (savedVoice) {

        selectedVoice = savedVoice;

        console.log(
            "VOXA selected saved voice:",
            selectedVoice.name,
            selectedVoice.lang
        );

        return;

    }

    const languageCode =
        selectedLanguage.split("-")[0].toLowerCase();

    const languageVoices = voices.filter(voice =>
        voice.lang.toLowerCase().startsWith(languageCode)
    );

    if (languageVoices.length) {

        selectedVoice =
            languageVoices.find(voice =>
                /female|zira|jenny|aria|samantha|ava/i.test(
                    voice.name
                )
            ) || languageVoices[0];

    } else {

        selectedVoice =
            voices.find(voice =>
                /zira|jenny|aria|samantha|ava/i.test(voice.name)
            ) ||
            voices.find(voice =>
                voice.lang.toLowerCase().startsWith("en")
            ) ||
            voices[0];

    }

    console.log(
        "VOXA selected voice:",
        selectedVoice.name,
        selectedVoice.lang
    );

}


/* =========================================================
   19. LANGUAGE DETECTION
========================================================= */

function detectLanguage(text) {

    const input = text.toLowerCase().trim();

    const yorubaPhrases = [
        "e kaaro",
        "e kaasan",
        "e kaale",
        "bawo ni",
        "bawo lo",
        "mo wa",
        "mo fe",
        "jowo ran mi",
        "ese pupo",
        "ki lo de",
        "se daadaa",
        "omo mi"
    ];

    const yorubaWords = [
        "bawo",
        "pele",
        "jowo",
        "nibo",
        "kini",
        "pelu",
        "oun",
        "awon",
        "mo",
        "emi"
    ];

    const pidginPhrases = [
        "how far",
        "no wahala",
        "na so",
        "make i",
        "wetin dey",
        "how you dey",
        "i no sabi",
        "you don chop",
        "abeg help me",
        "wetin happen"
    ];

    const pidginWords = [
        "wetin",
        "dey",
        "abeg",
        "wahala",
        "una",
        "sabi",
        "oga",
        "pikin",
        "na"
    ];

    const hasYorubaMarks =
        /[ẹọṣẸỌṢ]/.test(input);

  const containsWord = word => {
    const escapedWord = word.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
    );

    return new RegExp(
        "(^|\\s)" + escapedWord + "($|\\s)",
        "i"
    ).test(input);
};

    if (
        hasYorubaMarks ||
        yorubaPhrases.some(phrase => input.includes(phrase)) ||
        yorubaWords.some(containsWord)
    ) {
        return "yo-NG";
    }

    if (
        pidginPhrases.some(phrase => input.includes(phrase)) ||
        pidginWords.some(containsWord)
    ) {
        return "en-NG";
    }

    return selectedLanguage || "en-US";

}


/* =========================================================
   20. SPEECH RECOGNITION
========================================================= */

function initializeSpeechRecognition() {

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {

        console.warn(
            "Speech recognition is not supported in this browser."
        );

        return;

    }

    recognition = new SpeechRecognition();

    recognition.continuous = false;

    recognition.interimResults = true;

    recognition.maxAlternatives = 1;

recognition.lang = VoxaLang.recognitionCode();

    recognition.onstart = () => {

        isListening = true;

        setVoxaState("listening");

        if (!VOXA_PHONE) VoxaOrb.startMic();

    };

    recognition.onspeechstart = () => { if (VOXA_PHONE) VoxaOrb.hearing(true); };

    recognition.onspeechend = () => { if (VOXA_PHONE) VoxaOrb.hearing(false); };

    recognition.onresult = event => {

        let finalTranscript = "";
        let interimTranscript = "";

        for (
            let index = event.resultIndex;
            index < event.results.length;
            index++
        ) {

            const transcript =
                event.results[index][0].transcript;

            if (event.results[index].isFinal) {

                finalTranscript += transcript;

            } else {

                interimTranscript += transcript;

            }

        }

        if (interimTranscript) {
            updateInterimTranscript(interimTranscript);
        }

        if (finalTranscript.trim()) {

            clearInterimTranscript();

            isListening = false;

            handleUserMessage(finalTranscript.trim());

        }

    };

    recognition.onerror = event => {

        console.error(
            "VOXA speech recognition error:",
            event.error
        );

        isListening = false;

        if (event.error === "language-not-supported") {

            setReadyState();

            VoxaLang.unsupported();

            return;

        }

        if (event.error === "no-speech") {

            setReadyState();

            setText(
                "#dashboardTranscriptHint",
                "I didn't hear anything. Try again."
            );

            return;

        }

        if (["not-allowed", "service-not-allowed", "audio-capture"].includes(event.error)) {

            setVoxaState("error");

            showToast(
                `Microphone unavailable (${event.error}). Check microphone access in your browser.`,
                "error"
            );

            return;

        }

        setReadyState();

        if (event.error !== "aborted") {
            showToast(`VOXA could not hear you (${event.error}). Please try again.`, "error");
        }

    };

    recognition.onend = () => {

        VoxaOrb.stopMic();

        isListening = false;

        if (!isSpeaking && !isThinking) {
            setReadyState();
        }

    };

}


/* =========================================================
   21. START LISTENING
========================================================= */

function startListening() {

    // Yoruba is recorded and transcribed by the backend instead.
    if (VoxaLang.current().code === "yo-NG") {

        if (isSpeaking) interruptVoxaAndListen();
        else if (!isListening && !isThinking) VoxaRecorder.start();

        return;

    }

    if (!recognition) {

        showToast(
            "Speech recognition is unavailable. Try Chrome or Edge.",
            "error"
        );

        return;

    }

    if (isListening) return;

    if (isSpeaking) {

        interruptVoxaAndListen();

        return;

    }

    if (!VoxaLang.ready()) return;

    // iPhone can stop hearing after audio has played, so start fresh.
    if (VOXA_IOS) initializeSpeechRecognition();

    recognition.lang = VoxaLang.recognitionCode();

    try {

        recognition.start();

    } catch (error) {

        console.error(
            "Could not start microphone:",
            error
        );

    }

}



/* =========================================================
   22. MANUAL VOICE INTERRUPTION
========================================================= */

function interruptVoxaAndListen() {

    VoxaSpeaker.stop();

    speechGeneration++;

    speechQueue = [];

    isSpeaking = false;

    if ("speechSynthesis" in window) {
        speechSynthesis.cancel();
    }

    if (recognition && isListening) {

        try {
            recognition.stop();
        } catch (error) {
            console.warn("Could not stop recognition:", error);
        }

    }

    isListening = false;

    isThinking = false;

    clearInterimTranscript();

    setReadyState();

    setTimeout(() => {

        if (!isListening && !isSpeaking) {
            startListening();
        }

    }, 300);

}


/* =========================================================
   23. VOICE BUTTONS
========================================================= */

function initializeVoiceButton() {

    [
        "#startTalking",
        "#dashboardStartTalking",
        "#dashboardVoiceButton"
    ].forEach(selector => {

        const button = $(selector);

        if (!button) return;

        button.addEventListener("click", () => {

            if (VoxaRecorder.active()) {

                VoxaRecorder.stop();

                return;

            }

            if (isListening) {

    if (recognition) {

        try {
            recognition.stop();
        } catch (error) {
            console.warn("Could not stop recognition:", error);
        }

    }

    isListening = false;

    clearInterimTranscript();

    setReadyState();

    return;

}

            if (isSpeaking) {

                interruptVoxaAndListen();

                return;

            }

            startListening();

        });

    });

}


/* =========================================================
   24. VOICE STATUS
========================================================= */

function setVoxaState(state) {

    document.body.dataset.voxaState = state;

    const statusMessages = {

        ready: "VOXA is ready.",
        listening: "VOXA listening...",
        thinking: "VOXA thinking...",
        speaking: "VOXA speaking...",
        error: "Something went wrong."

    };

    const message =
        statusMessages[state] || statusMessages.ready;

    $$(".assistant-status").forEach(element => {
        element.textContent = message;
    });

    setText(".demo-status", message);

    setText("#startTalking", {
        listening: "Stop listening",
        thinking: "Thinking...",
        speaking: "Interrupt and speak"
    }[state] || "Start Talking");

    const active =
        ["listening", "thinking", "speaking"].includes(state);

    const labels = {

        ready: [
            "Start Talking",
            "Start a conversation"
        ],

        listening: [
            "Stop listening",
            "Stop listening"
        ],

        thinking: [
            "VOXA is thinking…",
            "VOXA is thinking…"
        ],

        speaking: [
            "Interrupt and speak",
            "Interrupt and speak"
        ],

        error: [
            "Try again",
            "Try again"
        ]

    };

    [
        "#dashboardStartTalking",
        "#dashboardVoiceButton"
    ].forEach((selector, index) => {

        const button = $(selector);

        if (!button) return;

        button.textContent =
            labels[state]?.[index] ||
            labels.ready[index];

        button.setAttribute(
            "aria-pressed",
            String(active)
        );

        button.disabled = state === "thinking";

    });

}


function setReadyState() {

    isListening = false;

    isThinking = false;

    isSpeaking = false;

    setVoxaState("ready");

}


/* =========================================================
   25. DASHBOARD LIVE TRANSCRIPT
========================================================= */

function updateInterimTranscript(message) {

    const interim = $("#dashboardInterimTranscript");

    if (interim) {

        interim.textContent = message;

        interim.classList.remove("hidden");

    }

    const emptyState = $("#transcriptEmptyState");

    emptyState?.classList.add("hidden");

}


function clearInterimTranscript() {

    const interim = $("#dashboardInterimTranscript");

    if (interim) {

        interim.textContent = "";

        interim.classList.add("hidden");

    }

}


function appendTranscriptMessage(role, message) {

    const transcript = $("#dashboardTranscript");

    if (!transcript) return;

    const emptyState = $("#transcriptEmptyState");

    emptyState?.classList.add("hidden");

    const messageElement = document.createElement("div");

    messageElement.className =
        role === "user"
            ? "transcript-message user-message"
            : "transcript-message assistant-message";

    const label = document.createElement("span");

    label.className = "transcript-speaker";

    label.textContent =
        role === "user" ? "You" : "VOXA";

    const paragraph = document.createElement("p");

    paragraph.textContent = message;

    messageElement.appendChild(label);

    messageElement.appendChild(paragraph);

    transcript.appendChild(messageElement);

    // Show the same message in the landing page voice demo.
    const landing = $("#landingTranscript");

    if (landing) {

        landing.appendChild(messageElement.cloneNode(true));

        landing.scrollTop = landing.scrollHeight;

    }

    transcript.scrollTop = transcript.scrollHeight;

    setText(
        "#dashboardTranscriptHint",
        "Your conversation with VOXA appears here."
    );

}


function updateUserMessage(message) {

    appendTranscriptMessage("user", message);

    clearInterimTranscript();

}


function updateAssistantMessage(message) {

    appendTranscriptMessage("assistant", message);

}


function clearDashboardTranscript() {

    const transcript = $("#dashboardTranscript");

    if (!transcript) return;

    transcript
        .querySelectorAll(".transcript-message")
        .forEach(element => element.remove());

    $("#transcriptEmptyState")?.classList.remove("hidden");

    clearInterimTranscript();

    setText(
        "#dashboardTranscriptHint",
        "Your conversation will appear here."
    );

}


function initializeTranscript() {

    $("#clearDashboardTranscript")?.addEventListener(
        "click",
        clearDashboardTranscript
    );

}


/* =========================================================
   26. CREATE VOXA SESSION
========================================================= */

async function createVoxaSession() {

    // Check whether the saved session still exists.
    if (sessionId) {

        const checkResponse = await fetch(
            `${API_URL}/sessions/${sessionId}`
        );

        if (checkResponse.ok) {
            return sessionId;
        }

        if (checkResponse.status !== 404) {
            throw new Error(
                `Could not verify VOXA session: ${checkResponse.status}`
            );
        }

        // The saved session no longer exists.
        sessionId = null;

        localStorage.removeItem(STORAGE_KEYS.session);

        localStorage.removeItem("voxa-counted-session-id");

    }

    // Create a fresh session.
    const response = await fetch(
        `${API_URL}/sessions?user_id=${encodeURIComponent(
            currentProfile.name || "VOXA User"
        )}`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                user_id: currentProfile.name || "VOXA User"
            })
        }
    );

    if (!response.ok) {
        throw new Error(
            `Session creation failed: ${response.status}`
        );
    }

    const data = await response.json();

    sessionId = data.session_id || data.id;

    if (!sessionId) {
        throw new Error(
            "The backend did not return a session ID."
        );
    }

    localStorage.setItem(
        STORAGE_KEYS.session,
        sessionId
    );

    console.log(
        "VOXA session created:",
        sessionId
    );

    return sessionId;

}


/* =========================================================
   27. SEND MESSAGE TO BACKEND
========================================================= */

async function sendMessageToBackend(message) {

  const activeSession = await createVoxaSession();
  const language = VoxaLang.backendValue();

const languageResponse = await fetch(
    `${API_URL}/sessions/${activeSession}/language`,
    {
        method: "PUT",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            language: language
        })
    }
);

if (!languageResponse.ok) {
    throw new Error("Could not update VOXA's language preference.");
}

const response = await fetch(
        `${API_URL}/sessions/${activeSession}/chat`,
        {
            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                message
            })

        }
    );

    if (!response.ok) {

        const errorText = await response.text();

        throw new Error(
            `VOXA backend error (${response.status}): ${errorText}`
        );

    }

    const data = await response.json();
    const countedSessionId = localStorage.getItem(
    "voxa-counted-session-id"
);

if (countedSessionId !== activeSession) {

    conversationCount++;

    saveUsage();

    localStorage.setItem(
        "voxa-counted-session-id",
        activeSession
    );

}

    return (
        data.response ||
        data.message ||
        "I couldn't generate a response."
    );

}


/* =========================================================
   28. HANDLE USER MESSAGE
========================================================= */

async function handleUserMessage(message) {

    if (!message) return;

    isThinking = true;

    isListening = false;

    setVoxaState("thinking");

    updateUserMessage(message);


    selectedLanguage = VoxaLang.current().speech;

    try {

        const response =
            await sendMessageToBackend(message);

        isThinking = false;

        updateAssistantMessage(response);

        speakText(response, true);

    } catch (error) {

        console.error(
            "VOXA request failed:",
            error
        );

        isThinking = false;

        setVoxaState("error");

        const errorMessage =
            "I'm having trouble connecting right now. Please try again in a moment.";

        updateAssistantMessage(errorMessage);

        showToast(
            "VOXA could not reach the backend. Check that the server is running.",
            "error"
        );

        speakText(errorMessage, true);

    }

}


/* =========================================================
   29. CLEAN TEXT FOR SPEECH
========================================================= */

function cleanTextForSpeech(text) {

    return String(text)

        .replace(/```[\s\S]*?```/g, "")

        .replace(/`([^`]+)`/g, "$1")

        .replace(/\*\*(.*?)\*\*/g, "$1")

        .replace(/\*(.*?)\*/g, "$1")

        .replace(/#{1,6}\s?/g, "")

        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")

        .replace(/https?:\/\/\S+/g, "")

        .replace(/\bVOXA\b/g, "Voksa")

        .replace(/\s+/g, " ")

        .trim();

}


/* =========================================================
   30. SPLIT LONG SPEECH
========================================================= */

// Phone browsers can cut a long sentence group off, so they get shorter pieces.
function splitSpeechIntoChunks(text, maxLength = VOXA_PHONE ? 140 : 220) {

    const sentences =
        text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];

    const chunks = [];

    let currentChunk = "";

    sentences.forEach(sentence => {

        const cleanSentence = sentence.trim();

        if (!cleanSentence) return;

        if (
            (currentChunk + " " + cleanSentence).length >
            maxLength
        ) {

            if (currentChunk) {
                chunks.push(currentChunk.trim());
            }

            currentChunk = cleanSentence;

        } else {

            currentChunk += " " + cleanSentence;

        }

    });

    if (currentChunk.trim()) {
        chunks.push(currentChunk.trim());
    }

    return chunks;

}


/* =========================================================
   31. SPEECH SYNTHESIS
========================================================= */

function speakText(text, updateStatus = true, deviceOnly = false) {

    if (!("speechSynthesis" in window)) {

        showToast(
            "Speech synthesis is not supported in this browser.",
            "error"
        );

        setReadyState();

        return;

    }

    const cleanedText = cleanTextForSpeech(text);

    if (!cleanedText) {

        setReadyState();

        return;

    }

    // A backend voice may still be playing from the previous reply.
    VoxaSpeaker.stop();

    // English and Pidgin use a natural voice made by the backend. Signed-out
    // visitors and failures use the device voice below.
    const code = VoxaLang.current().code;
    const signedIn = !VOXA_ONLINE || localStorage.getItem("voxa-auth");

    if ((code === "en-NG" || code === "pcm-NG") && !window.voxaMuted && !deviceOnly && signedIn) {

        const saved = loadStoredObject(STORAGE_KEYS.preferences).voicePitch;
        let voice = VOXA_VOICES[saved] || "en-female";

        // Pidgin always sounds Nigerian; the female or male choice stays.
        if (code === "pcm-NG") voice = voice.replace("en-", "ng-");

        speechGeneration++;
        speechQueue = [];
        window.speechSynthesis.cancel();

        VoxaSpeaker.natural(cleanedText, voice,
            () => speakText(text, updateStatus, true));

        return;

    }

    // Yoruba is spoken with a voice made by the backend.
    if (VoxaLang.current().code === "yo-NG" && !window.voxaMuted) {

        speechSynthesis.cancel();

        VoxaSpeaker.speak(cleanedText);

        return;

    }

    if (window.voxaMuted || !VoxaLang.canSpeak()) {

        setReadyState();

        return;

    }

    selectedLanguage = VoxaLang.current().speech;

    speechGeneration++;

    const currentGeneration = speechGeneration;

    speechQueue = splitSpeechIntoChunks(cleanedText);

    speechSynthesis.cancel();

    isSpeaking = true;

    if (updateStatus) {
        setVoxaState("speaking");
    }

    selectPreferredVoice();

    speakNextChunk(currentGeneration);

}


/* =========================================================
   32. PLAY SPEECH QUEUE
========================================================= */

/* =========================================================
   32. PLAY SPEECH QUEUE
========================================================= */

// Android writes "en_US", other browsers "en-US".
function englishVoice(language) {

    const lang = voice => voice.lang.replace("_", "-");
    const nigerian = language === "en-NG";
    const suits = voice => nigerian
        ? lang(voice) === "en-NG"
        : lang(voice).startsWith("en") && lang(voice) !== "en-NG";

    // The voice chosen in Settings wins if it has the right accent.
    if (selectedVoice && suits(selectedVoice)) return selectedVoice;

    const voices = speechSynthesis.getVoices().filter(suits);

    // A voice stored on the device starts sooner than an online one.
    return voices.find(voice => lang(voice) === language && voice.localService)
        || voices.find(voice => lang(voice) === language)
        || voices[0];

}

function speakNextChunk(generation) {

    if (generation !== speechGeneration) return;

    if (!speechQueue.length) {

        isSpeaking = false;

        setReadyState();

        return;
    }

    let text = speechQueue.shift();

    // Remove formatting that should never be spoken.
    text = text
        .replace(/```[\s\S]*?```/g, " ")
        .replace(/`+/g, "")
        .replace(/(\*{1,3}|_{1,3}|~{2})/g, "")
        .replace(/^\s{0,3}#{1,6}\s*/gm, "")
        .replace(/^\s*\p{Pd}{3,}\s*$/gmu, "")
        .replace(/^\s*[-*+]\s+/gm, "")
        .replace(/^\s*\d+[.)]\s+/gm, "")
        .replace(/\s*\p{Pd}{3,}\s*/gu, " ")
        .replace(/[ \t]{2,}/g, " ")
        .replace(/\n{2,}/g, ". ")
        .trim();

    // Skip empty chunks instead of speaking them.
    if (!text) {

        speakNextChunk(generation);

        return;
    }

    const utterance =
        new SpeechSynthesisUtterance(text);

    const preferences =
        loadStoredObject(STORAGE_KEYS.preferences);

    utterance.rate =
        Number(preferences.voiceRate) || 1;

    utterance.pitch =
        Number(preferences.voicePitch) || 1.12;

    utterance.volume = 1;

    utterance.lang = selectedLanguage;

    // English and Pidgin need the right accent, not just any English voice.
    if (selectedLanguage === "en-US" || selectedLanguage === "en-NG") {

        const accentVoice = englishVoice(selectedLanguage);

        if (accentVoice) utterance.voice = accentVoice;

    } else if (selectedVoice) {

        const languageCode =
            selectedLanguage.split("-")[0].toLowerCase();

        if (
            selectedVoice.lang
                .toLowerCase()
                .startsWith(languageCode)
        ) {

            utterance.voice = selectedVoice;

        } else {

            const matchingVoice =
                speechSynthesis.getVoices().find(voice =>
                    voice.lang
                        .toLowerCase()
                        .startsWith(languageCode)
                );

            if (matchingVoice) {
                utterance.voice = matchingVoice;
            }
        }
    }

    utterance.onend = () => {

        if (generation !== speechGeneration) return;

        speakNextChunk(generation);
    };

    utterance.onerror = event => {

        console.error(
            "VOXA speech synthesis error:",
            event.error
        );

        if (generation !== speechGeneration) return;

        speechQueue = [];

        isSpeaking = false;

        setReadyState();
    };

    // Keep a reference: Chrome can discard an utterance early, and then
    // "onend" never fires and the rest of the reply is not spoken.
    window.voxaUtterance = utterance;

    // Browsers report word positions, not audio, for their own voices.
    utterance.onboundary = () => VoxaOrb.pulse();

    speechSynthesis.speak(utterance);
}


/* =========================================================
   33. STOP SPEECH
========================================================= */

function stopSpeech() {

    VoxaSpeaker.stop();

    speechGeneration++;

    speechQueue = [];

    isSpeaking = false;

    if ("speechSynthesis" in window) {
        speechSynthesis.cancel();
    }

    setReadyState();

}


/* =========================================================
   34. END SESSION
========================================================= */

function endVoxaSession() {

    VoxaRecorder.cancel();

    stopSpeech();

    if (recognition && isListening) {

        try {
            recognition.stop();
        } catch {}

    }

    isListening = false;

    isThinking = false;

    isSpeaking = false;

    sessionId = null;
    localStorage.removeItem("voxa-counted-session-id");

    localStorage.removeItem(
        STORAGE_KEYS.session
    );

    clearInterimTranscript();

    setReadyState();

}


function initializeEndSessionButton() {

    [
        "#endSession",
        "#endVoiceSession"
    ].forEach(selector => {

        $(selector)?.addEventListener(
            "click",
            endVoxaSession
        );

    });

}


/* =========================================================
   35. BILLING INTERACTIONS
========================================================= */

function initializeBilling() {

    $$("[data-billing-action]").forEach(button => {

        button.addEventListener("click", () => {

            const action = button.dataset.billingAction;

            const messages = {

                "add-payment":
                    "Payment method management will be connected to the billing backend.",

                "change-plan":
                    "Plan changes will be connected to subscription management.",

                "cancel-plan":
                    "Subscription cancellation will be connected to billing management.",

                "download-invoice":
                    "Invoices will become available after billing integration."

            };

            showToast(
                messages[action] ||
                "This billing feature will be connected during backend integration.",
                "info"
            );

        });

    });

}


/* =========================================================
   36. HELP & SUPPORT
========================================================= */

function initializeHelp() {

    $$("[data-help-action]").forEach(button => {

        button.addEventListener("click", () => {

            showToast(
                "Help centre content will be connected soon.",
                "info"
            );

        });

    });

    const supportForm = $("#supportForm");

    supportForm?.addEventListener("submit", event => {

        event.preventDefault();

        const subject =
            $("#supportSubject")?.value.trim();

        const message =
            $("#supportMessage")?.value.trim();

        if (!subject || !message) {

            setText(
                "#supportFormMessage",
                "Please complete both fields."
            );

            return;

        }

        setText(
            "#supportFormMessage",
            "Your message has been prepared. Support submission will be connected soon."
        );

        supportForm.reset();

        showToast(
            "Support form received locally. Online submission is not yet connected.",
            "info"
        );

    });

}


/* =========================================================
   37. SIGN OUT
========================================================= */

function initializeSignOut() {

    const logoutButton =
        $("#logoutButton") ||
        $("[data-signout]");

    logoutButton?.addEventListener("click", () => {

        const confirmed = window.confirm(
            "Are you sure you want to sign out?"
        );

        if (!confirmed) return;

        endVoxaSession();
        voxaSignOut();

        localStorage.removeItem("voxa-auth");

        window.google?.accounts?.id?.disableAutoSelect();

        showAuthentication();

        showAuthScreen("signin");

        showToast(
            "You have been signed out."
        );

    });

}


/* =========================================================
   38. KEYBOARD CONTROLS
========================================================= */

function initializeKeyboardControls() {

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {

            closeMobileSidebar();

            closePublicMenu();

        }

    });

}


/* =========================================================
   39. APPLICATION INITIALIZATION
========================================================= */

function initializeVoxa() {

    console.log("VOXA frontend initialized.");

    initializeTheme();

    initializeThemeControls();

    initializeNavigation();

    initializeMobileSidebar();

    initializePublicNavigation();

    initializeAuthNavigation();

    initializeAuthForms();

    initializePricingToggle();

    initializePlanButtons();

    initializeSettingsTabs();

    initializeProfile();

    loadUsage();

    initializePreferences();

    initializeVoiceLibrary();

    initializeSpeechRecognition();

    initializeVoiceButton();

    initializeTranscript();

    initializeEndSessionButton();

    initializeBilling();

    initializeHelp();

    initializeSignOut();

    initializeKeyboardControls();

    selectPreferredVoice();

    setReadyState();

    if (localStorage.getItem("voxa-auth")) {
        showDashboard();
    } else {
        showPublicWebsite();
    }

    console.log("VOXA frontend setup completed.");

    console.log(
        "Automatic voice interruption is disabled."
    );

}


/* =========================================================
   40. START APPLICATION
========================================================= */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeVoxa
    );

} else {

    initializeVoxa();

}