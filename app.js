// =====================================
// RUNOVA - FIREBASE + GPS MAIN JAVASCRIPT
// =====================================

import { initializeApp } from
    "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    signOut,
    onAuthStateChanged,
    updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    collection,
    addDoc,
    getDocs,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

// =====================================
// FIREBASE CONFIGURATION
// =====================================

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBh1pKQX3ZhR2OMF_AvaS_Q8QzpbuqoDgE",
  authDomain: "runova-57074.firebaseapp.com",
  projectId: "runova-57074",
  storageBucket: "runova-57074.firebasestorage.app",
  messagingSenderId: "477636689280",
  appId: "1:477636689280:web:09ec2a4e3bae40c35e1565",
  measurementId: "G-0TZGYRY8YB"
};

const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);

// =====================================
// GLOBAL VARIABLES
// =====================================

let currentUser = null;

let map = null;
let routeLine = null;
let currentMarker = null;

let watchId = null;
let currentRouteCoordinates = [];
let timerInterval = null;
let startTime = null;
let lastPosition = null;

let totalDistance = 0;
let isRunning = false;
let currentActivityType = "Run";
let activities = [];

let authLoading = false;

// =====================================
// ELEMENTS
// =====================================

const authPage = document.getElementById("authPage");
const appShell = document.getElementById("appShell");

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const resetForm = document.getElementById("resetForm");

const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");

const signupName = document.getElementById("signupName");
const signupEmail = document.getElementById("signupEmail");
const signupPassword = document.getElementById("signupPassword");
const confirmPassword = document.getElementById("confirmPassword");

const resetEmail = document.getElementById("resetEmail");

const authMessage = document.getElementById("authMessage");

const forgotPasswordBtn =
    document.getElementById("forgotPasswordBtn");

const backToLoginBtn =
    document.getElementById("backToLoginBtn");

const logoutBtn = document.getElementById("logoutBtn");

const distanceDisplay = document.getElementById("distance");
const durationDisplay = document.getElementById("duration");
const paceDisplay = document.getElementById("pace");
const gpsStatus = document.getElementById("gpsStatus");

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");

// =====================================
// AUTHENTICATION DISPLAY
// =====================================

function showAuthMessage(message) {
    if (authMessage) {
        authMessage.textContent = message;
        authMessage.hidden = false;
    }
}

function clearAuthMessage() {
    if (authMessage) {
        authMessage.textContent = "";
        authMessage.hidden = true;
    }
}

function showAuthScreen() {
    if (authPage) authPage.hidden = false;
    if (appShell) appShell.hidden = true;

    document.querySelectorAll(".bottom-nav").forEach(nav => {
        nav.hidden = true;
    });
}

function showAppScreen() {
    if (authPage) authPage.hidden = true;
    if (appShell) appShell.hidden = false;

    document.querySelectorAll(".bottom-nav").forEach(nav => {
        nav.hidden = false;
    });

    showPage("homePage");

    setTimeout(() => {
        if (map) map.invalidateSize();
    }, 200);
}


// =====================================
// AUTHENTICATION VIEW SWITCHING
// =====================================

function showAuthView(view) {
    clearAuthMessage();

    const loginSection = document.getElementById("loginSection");
    const signupSection = document.getElementById("signupSection");
    const resetSection = document.getElementById("resetSection");

    if (!loginSection || !signupSection || !resetSection) {
        console.error("RUNOVA: Authentication sections not found.");
        return;
    }

    loginSection.hidden = view !== "login";
    signupSection.hidden = view !== "signup";
    resetSection.hidden = view !== "reset";
}

// =====================================
// AUTHENTICATION VIEW BUTTONS
// =====================================

const showSignupBtn = document.getElementById("showSignupBtn");
const showLoginBtn = document.getElementById("showLoginBtn");

if (showSignupBtn) {
    showSignupBtn.addEventListener("click", () => {
        showAuthView("signup");
    });
}

if (showLoginBtn) {
    showLoginBtn.addEventListener("click", () => {
        showAuthView("login");
    });
}

if (forgotPasswordBtn) {
    forgotPasswordBtn.addEventListener("click", () => {
        showAuthView("reset");

        if (loginEmail && resetEmail) {
            resetEmail.value = loginEmail.value;
        }
    });
}

if (backToLoginBtn) {
    backToLoginBtn.addEventListener("click", () => {
        showAuthView("login");
    });
}


// =====================================
// CREATE RUNNER PROFILE
// =====================================

async function createRunnerProfile(user, name) {
    if (!user || !user.uid) {
        throw new Error("Invalid Firebase user.");
    }

    try {
        const profileRef = doc(db, "users", user.uid);
        const profileSnapshot = await getDoc(profileRef);

        if (!profileSnapshot.exists()) {
            await setDoc(profileRef, {
                name: name || user.displayName || "RUNNER",
                email: user.email || "",
                createdAt: serverTimestamp()
            });
        }
    } catch (error) {
        console.error("PROFILE FIRESTORE ERROR:", error);
        throw error;
    }
}
// =====================================
// SIGN UP
// =====================================

if (signupForm) {
    signupForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (authLoading) return;

        const name = signupName?.value.trim();
        const email = signupEmail?.value.trim();
        const password = signupPassword?.value;
        const confirmation = confirmPassword?.value;

        if (!name || !email || !password || !confirmation) {
            showAuthMessage("Please complete all fields.");
            return;
        }

        if (password.length < 6) {
            showAuthMessage(
                "Password must contain at least 6 characters."
            );
            return;
        }

        if (password !== confirmation) {
            showAuthMessage("Passwords do not match.");
            return;
        }

        try {
            authLoading = true;

            const credential =
                await createUserWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

            await updateProfile(credential.user, {
                displayName: name
            });

            await createRunnerProfile(credential.user, name);

            showAuthMessage("Account created successfully!");

        } catch (error) {
            console.error(error);

            const messages = {
                "auth/email-already-in-use":
                    "This email is already registered.",
                "auth/invalid-email":
                    "Please enter a valid email address.",
                "auth/weak-password":
                    "Please choose a stronger password.",
                "auth/network-request-failed":
                    "Network error. Please check your internet."
            };

            showAuthMessage(
                messages[error.code] ||
                "Unable to create account. Please try again."
            );

        } finally {
            authLoading = false;
        }
    });
}

// =====================================
// LOGIN
// =====================================

if (loginForm) {
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (authLoading) return;

        const email = loginEmail?.value.trim();
        const password = loginPassword?.value;

        if (!email || !password) {
            showAuthMessage("Enter your email and password.");
            return;
        }

        try {
            authLoading = true;

            await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            showAuthMessage("Login successful!");

        } catch (error) {
            console.error(error);

            const messages = {
                "auth/invalid-credential":
                    "Incorrect email or password.",
                "auth/user-not-found":
                    "Account not found.",
                "auth/wrong-password":
                    "Incorrect email or password.",
                "auth/invalid-email":
                    "Please enter a valid email.",
                "auth/too-many-requests":
                    "Too many attempts. Please try again later.",
                "auth/network-request-failed":
                    "Network error. Check your connection."
            };

            showAuthMessage(
                messages[error.code] ||
                "Unable to login. Please try again."
            );

        } finally {
            authLoading = false;
        }
    });
}

// =====================================
// FORGOT PASSWORD
// =====================================

if (resetForm) {
    resetForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (authLoading) return;

        const email = resetEmail?.value.trim();

        if (!email) {
            showAuthMessage("Enter your registered email.");
            return;
        }

        try {
            authLoading = true;

            await sendPasswordResetEmail(auth, email);

            showAuthMessage(
                "If the account exists, a password reset email has been sent."
            );

        } catch (error) {
            console.error(error);

            showAuthMessage(
                error.code === "auth/invalid-email"
                    ? "Please enter a valid email."
                    : "Unable to send reset email. Please try again."
            );

        } finally {
            authLoading = false;
        }
    });
}

// =====================================
// LOGOUT
// =====================================

if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
        if (isRunning) {
            alert("Please finish your current run before logging out.");
            return;
        }

        try {
            await signOut(auth);
        } catch (error) {
            console.error(error);
            alert("Unable to logout. Please try again.");
        }
    });
}

// =====================================
// FIREBASE AUTH STATE
// =====================================

onAuthStateChanged(auth, async user => {
    currentUser = user;

    if (!user) {
        activities = [];
        showAuthScreen();
        showAuthView("login");
        return;
    }

    try {
        await createRunnerProfile(user);
        await loadActivities();

        showAppScreen();
        updateRunnerProfile();
        renderActivities();

    } catch (error) {
        console.error("Account loading error:", error);

        showAuthScreen();
        showAuthMessage(
            "Unable to load your account data. Check your internet and Firestore rules."
        );
    }
});

// =====================================
// FIRESTORE ACTIVITY STORAGE
// =====================================

function getActivityCollection() {
    if (!currentUser) {
        throw new Error("No authenticated user.");
    }

    return collection(
        db,
        "users",
        currentUser.uid,
        "activities"
    );
}


async function saveActivity(activity) {
    if (!currentUser) {
        throw new Error("Please login before saving an activity.");
    }
    
    try {
        console.log("Saving activity...");
        
        await addDoc(getActivityCollection(), {
            type: activity.type || "Run",
            date: activity.date,
            distance: Number(activity.distance || 0),
            duration: Number(activity.duration || 0),
            route: currentRouteCoordinates,
            createdAt: serverTimestamp()
        });
        
        console.log("Activity saved successfully!");
        
        await loadActivities();
        
        console.log("Activities loaded successfully!");
        
    } catch (error) {
        console.error("SAVE ACTIVITY ERROR:", error);
        throw error;
    }
}


async function loadActivities() {
    if (!currentUser) return;

    try {
        const snapshot = await getDocs(
            getActivityCollection()
        );

        activities = snapshot.docs.map(document => ({
            id: document.id,
            ...document.data()
        }));

        activities.sort((a, b) => {
            const dateA = a.createdAt?.toMillis?.() || 0;
            const dateB = b.createdAt?.toMillis?.() || 0;

            return dateB - dateA;
        });

        renderActivities();
        updateRunnerProfile();

    } catch (error) {
        console.error("ACTIVITY FIRESTORE ERROR:", error);
        throw error;
    }
}


// =====================================
// MAP
// =====================================

function initializeMap() {
    const mapElement = document.getElementById("map");

    if (!mapElement || typeof L === "undefined") return;

    if (map) return;

    map = L.map("map").setView(
        [14.5995, 120.9842],
        13
    );

    L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution: "&copy; OpenStreetMap contributors"
        }
    ).addTo(map);

    routeLine = L.polyline([], {
    color: "#2196F3",
    weight: 5,
    opacity: 0.9
}).addTo(map);
}

initializeMap();

// =====================================
// NAVIGATION
// =====================================

function showPage(pageId) {
    document.querySelectorAll(".app-page").forEach(page => {
        page.hidden = page.id !== pageId;
    });

    document.querySelectorAll(".nav-btn").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === pageId
        );
    });

    if (pageId === "homePage" && map) {
        setTimeout(() => map.invalidateSize(), 100);
    }
}

document.querySelectorAll(".nav-btn").forEach(button => {
    button.addEventListener("click", () => {
        showPage(button.dataset.page);
    });
});

// =====================================
// DISTANCE CALCULATION
// =====================================

function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const rad = value => value * Math.PI / 180;

    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);

    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(lat1)) *
        Math.cos(rad(lat2)) *
        Math.sin(dLon / 2) ** 2;

    return R * 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a)
    );
}

// =====================================
// TIME FORMAT
// =====================================

function formatTime(seconds) {
    const safeSeconds = Math.max(0, Number(seconds) || 0);

    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const secs = Math.floor(safeSeconds % 60);

    return [hours, minutes, secs]
        .map(number => String(number).padStart(2, "0"))
        .join(":");
}

function getElapsedSeconds() {
    if (!startTime) return 0;

    return Math.floor((Date.now() - startTime) / 1000);
}

// =====================================
// UPDATE RUNNING STATS
// =====================================


function updateStats() {
    const elapsed = getElapsedSeconds();

    if (durationDisplay) {
        durationDisplay.textContent = formatTime(elapsed);
    }

    if (distanceDisplay) {
        distanceDisplay.textContent =
            `${totalDistance.toFixed(2)} KM`;
    }

    if (paceDisplay) {
        if (totalDistance > 0) {
            const pace = elapsed / 60 / totalDistance;
            const minutes = Math.floor(pace);
            const seconds = Math.floor((pace - minutes) * 60);

            paceDisplay.textContent =
                `${minutes}:${String(seconds).padStart(2, "0")}`;
        } else {
            paceDisplay.textContent = "--:--";
        }
    }
}


// =====================================
// GPS TRACKING
// =====================================



function trackPosition(position) {
    if (!isRunning) return;

    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;
    const accuracy = position.coords.accuracy;

    if (
        !Number.isFinite(accuracy) ||
        accuracy > 30
    ) {
        if (gpsStatus) {
            gpsStatus.textContent = "GPS signal is weak";
        }
        return;
    }

    const current = [latitude, longitude];

// Save GPS point for activity history
currentRouteCoordinates.push(current);

    if (lastPosition) {
        const distance = calculateDistance(
            lastPosition[0],
            lastPosition[1],
            latitude,
            longitude
        );

        if (!Number.isFinite(distance)) return;

        if (distance > 0.2) {
            if (gpsStatus) {
                gpsStatus.textContent = "GPS jump detected";
            }
            return;
        }

        if (distance > 0) {
            totalDistance += distance;

            if (routeLine) {
                routeLine.addLatLng(current);
            }
        }
    } else if (routeLine) {
        routeLine.addLatLng(current);
    }

    lastPosition = current;

    if (currentMarker) {
        currentMarker.setLatLng(current);
    }

    if (map) {
        map.setView(current, 17);
    }

    if (gpsStatus) {
        gpsStatus.textContent =
            `${currentActivityType} GPS Active`;
    }

    updateStats();
}




// =====================================
// START RUN
// =====================================

function startRun() {
    if (!currentUser) {
        alert("Please login first.");
        return;
    }

    if (!navigator.geolocation) {
        alert("GPS is not supported by this browser.");
        return;
    }

    if (!window.isSecureContext) {
        alert("GPS requires HTTPS or localhost.");
        return;
    }

    if (isRunning) return;

    const activityMode =
        document.getElementById("activityMode")?.value || "Run";

    if (gpsStatus) {
        gpsStatus.textContent = "Getting GPS location...";
    }

    navigator.geolocation.getCurrentPosition(
        position => {
            totalDistance = 0;
lastPosition = null;
currentRouteCoordinates = [];

startTime = Date.now();
isRunning = true;

            // Save selected activity
            currentActivityType = activityMode;

            const latitude = position.coords.latitude;
            const longitude = position.coords.longitude;
            const current = [latitude, longitude];

            if (map) {
                map.setView(current, 17);

                if (routeLine) {
                    routeLine.setLatLngs([]);
                }

                if (currentMarker) {
                    map.removeLayer(currentMarker);
                }

                currentMarker = L.marker(current).addTo(map);
            }

            const activitySelect =
                document.getElementById("activityMode");

            if (activitySelect) {
                activitySelect.disabled = true;
            }

            if (startBtn) startBtn.disabled = true;
            if (stopBtn) stopBtn.disabled = false;

            if (gpsStatus) {
                gpsStatus.textContent =
                    `${currentActivityType} GPS Active`;
            }

            updateStats();

            timerInterval = setInterval(updateStats, 1000);

            watchId = navigator.geolocation.watchPosition(
                trackPosition,
                error => {
                    if (gpsStatus) {
                        gpsStatus.textContent = "GPS signal issue";
                    }

                    console.error(error.message);
                },
                {
                    enableHighAccuracy: true,
                    maximumAge: 0,
                    timeout: 15000
                }
            );
        },
        error => {
            if (gpsStatus) {
                gpsStatus.textContent = "Location access unavailable";
            }

            alert("Please allow location access and try again.");
            console.error(error.message);
        },
        {
            enableHighAccuracy: true,
            timeout: 15000
        }
    );
}



// ====================================
// FINISH RUN
// ====================================

async function finishRun() {
    if (!isRunning) return;

    isRunning = false;

    const elapsed = getElapsedSeconds();

    if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
    }

    clearInterval(timerInterval);
    timerInterval = null;

    if (startBtn) startBtn.disabled = false;
    if (stopBtn) stopBtn.disabled = true;

    const activitySelect =
        document.getElementById("activityMode");

    if (activitySelect) {
        activitySelect.disabled = false;
    }

    if (gpsStatus) {
        gpsStatus.textContent = "Saving your activity...";
    }

    const activity = {
        type: currentActivityType || "Run",
        date: new Date().toLocaleString(),
        distance: Number(totalDistance.toFixed(2)),
        duration: elapsed
    };

    try {
        await saveActivity(activity);

        if (gpsStatus) {
            gpsStatus.textContent =
                `${activity.type} saved successfully!`;
        }

    } catch (error) {
        console.error("Activity save error:", error);

        if (gpsStatus) {
            gpsStatus.textContent = "Unable to save activity";
        }

        alert(
            "Your activity could not be saved to Firebase. Please check your internet connection."
        );
    }

    startTime = null;
lastPosition = null;

// RESET CURRENT DISTANCE
totalDistance = 0;

if (distanceDisplay) {
    distanceDisplay.textContent = "0.00 KM";
}

updateStats();
renderActivities();
updateRunnerProfile();
}

// =====================================
// DISPLAY ACTIVITIES
// =====================================


function createActivityCard(activity) {
    const card = document.createElement("div");
    card.className = "activity-card";
    card.style.cursor = "pointer";
    
    // ACTIVITY TYPE
    const type = document.createElement("h3");
    type.className = "activity-type";
    type.textContent = activity.type || "Run";
    
    // DATE
    const date = document.createElement("p");
    date.textContent = activity.date || "Running activity";
    
    // DISTANCE
    const distance = document.createElement("h2");
    distance.textContent =
        `${Number(activity.distance || 0).toFixed(2)} KM`;
    
    // DURATION
    const duration = document.createElement("p");
    duration.textContent =
        `Duration: ${formatTime(activity.duration)}`;
    
    // VIEW DETAILS
    const hint = document.createElement("small");
    hint.textContent = "VIEW ACTIVITY DETAILS →";
    hint.style.color = "#2196F3";
    
    card.append(type, date, distance, duration, hint);
    
    // OPEN DETAILS WINDOW
    card.addEventListener("click", () => {
        openActivityDetails(activity);
    });
    
    return card;
}


let activityDetailMap = null;

function openActivityDetails(activity) {
    const modal = document.getElementById(
        "activityDetailsModal"
    );

    if (!modal) return;

    document.getElementById("detailActivityType").textContent =
        activity.type || "Run";

    document.getElementById("detailActivityDate").textContent =
        activity.date || "Unknown date";

    const distance = Number(activity.distance || 0);
    const duration = Number(activity.duration || 0);

    document.getElementById("detailDistance").textContent =
        distance.toFixed(2) + " KM";

    document.getElementById("detailDuration").textContent =
        formatTime(duration);

    document.getElementById("detailPace").textContent =
        distance > 0
            ? formatTime(Math.round(duration / distance))
            : "--:--";

    modal.hidden = false;

    const coordinates = Array.isArray(activity.route)
        ? activity.route
        : [];

    setTimeout(() => {
        if (activityDetailMap) {
            activityDetailMap.remove();
            activityDetailMap = null;
        }

        activityDetailMap = L.map("activityDetailMap");

        L.tileLayer(
            "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                attribution: "&copy; OpenStreetMap contributors"
            }
        ).addTo(activityDetailMap);

        const message = document.getElementById(
            "detailMapMessage"
        );

        if (coordinates.length > 0) {
            const route = L.polyline(coordinates, {
                color: "#2196F3",
                weight: 5,
                opacity: 0.9
            }).addTo(activityDetailMap);

            activityDetailMap.fitBounds(
                route.getBounds(),
                { padding: [20, 20] }
            );

            message.textContent = "Your recorded GPS route.";
        } else {
            activityDetailMap.setView([14.5995, 120.9842], 13);

            message.textContent =
                "No GPS route was saved for this activity.";
        }

        setTimeout(() => {
            activityDetailMap.invalidateSize();
        }, 100);

    }, 100);
}

const closeActivityDetails = document.getElementById(
    "closeActivityDetails"
);

const activityDetailsModal = document.getElementById(
    "activityDetailsModal"
);

if (closeActivityDetails) {
    closeActivityDetails.addEventListener("click", () => {
        activityDetailsModal.hidden = true;

        if (activityDetailMap) {
            activityDetailMap.remove();
            activityDetailMap = null;
        }
    });
}


function renderActivities() {
    const activitiesList =
        document.getElementById("activitiesList");

    const homeHistory =
        document.getElementById("history");

    if (activitiesList) {
        activitiesList.replaceChildren();

        if (activities.length === 0) {
            activitiesList.textContent = "No activities yet.";
        } else {
            activities.forEach(activity => {
                activitiesList.appendChild(
                    createActivityCard(activity)
                );
            });
        }
    }

    if (homeHistory) {
        homeHistory.replaceChildren();

        if (activities.length === 0) {
            homeHistory.textContent = "No activities yet.";
        } else {
            activities.slice(0, 3).forEach(activity => {
                homeHistory.appendChild(
                    createActivityCard(activity)
                );
            });
        }
    }
}


// =====================================
// PROFILE SUMMARY
// =====================================

function updateRunnerProfile() {
    const runnerName =
        document.getElementById("runnerName");

    const headerRunnerName =
        document.getElementById("headerRunnerName");

    const totalRunsDisplay =
        document.getElementById("totalRuns");

    const totalDistanceDisplay =
        document.getElementById("totalDistance");

    const name =
        currentUser?.displayName || "RUNNER";

    const totalRuns = activities.length;

    const totalKilometers = activities.reduce(
        (sum, activity) =>
            sum + Number(activity.distance || 0),
        0
    );

    if (runnerName) {
        runnerName.textContent = name;
    }

    if (headerRunnerName) {
        headerRunnerName.textContent = name;
    }

    if (totalRunsDisplay) {
        totalRunsDisplay.textContent = totalRuns;
    }

    if (totalDistanceDisplay) {
        totalDistanceDisplay.textContent =
            `${totalKilometers.toFixed(2)} KM`;
    }
}

// =====================================
// BUTTON EVENTS
// =====================================

if (startBtn) {
    startBtn.addEventListener("click", startRun);
}

if (stopBtn) {
    stopBtn.addEventListener("click", finishRun);
    stopBtn.disabled = true;
}

// =====================================
// INITIAL STATE
// =====================================

showAuthScreen();
