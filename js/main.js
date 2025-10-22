// Import Firebase services from your config file
import {
  db,
  auth,
  signInAnonymously,
  signInWithCustomToken,
} from "./firebase-config.js";
// Import Firestore functions we will need
import {
  collection,
  doc,
  setDoc,
  onSnapshot,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

// --- 1. DOM ELEMENT REFERENCES ---
const mapElement = document.getElementById("map");
const infoPanel = document.getElementById("info-panel");
const permissionModal = document.getElementById("permission-modal");
const grantPermissionBtn = document.getElementById("grant-permission-btn");
const inviteLinkInput = document.getElementById("inviteLink");
const copyButton = document.getElementById("copyButton");
const copyFeedback = document.getElementById("copyFeedback");

// --- 2. GLOBAL STATE VARIABLES ---
let map;
let userId;
let channelId;
const markers = {}; // Object to store user markers: { userId: marker }
// Detect if we are in a secure context (HTTPS or localhost)
const isSecureOrigin =
  (typeof window !== "undefined" && window.isSecureContext === true) ||
  ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname);

// --- 3. CHANNEL MANAGEMENT ---
function handleChannel() {
  const urlParams = new URLSearchParams(window.location.search);
  let currentChannel = urlParams.get("channel");

  if (!currentChannel) {
    currentChannel = Math.random().toString(36).substring(2, 10);
    const newUrl = `${window.location.pathname}?channel=${currentChannel}`;
    history.replaceState({}, "", newUrl);
  }

  channelId = currentChannel;
  inviteLinkInput.value = window.location.href;
}

// --- 4. AUTHENTICATION ---
async function setupAuth() {
  try {
    await signInAnonymously(auth); // Simple anonymous sign-in
    userId = auth.currentUser.uid;
    infoPanel.classList.remove("hidden");

    // Initialize the map with a default view immediately after auth
    initializeMap(51.505, -0.09); // Default to London, for example

    startLocationTracking(); // Proceed to track location
  } catch (error) {
    console.error("Authentication failed:", error);
    mapElement.innerHTML = `<div class="p-4 text-center text-red-500">Could not authenticate. Location sharing is disabled.</div>`;
  }
}

// --- 5. MAP INITIALIZATION ---
function initializeMap(lat, lon) {
  // Prevent re-initializing the map
  if (map) return;

  map = L.map("map").setView([lat, lon], 13); // Start with a wider zoom
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  }).addTo(map);
  listenForLocations(); // Start listening for updates from Firestore
}

// --- 6. LOCATION TRACKING & FIRESTORE ---
function startLocationTracking() {
  // Block geolocation on insecure origins with actionable guidance
  if (!isSecureOrigin) {
    alert(
      "This app requires a secure origin to access your location.\n\nDo one of the following:\n• Run locally at http://localhost:8000\n• Open the site over HTTPS (e.g., GitHub Pages, Netlify, Vercel)\n• On mobile, ensure the link starts with https://"
    );
    // Initialize map with a default view so the app is still usable for viewing others
    if (!map) {
      initializeMap(51.505, -0.09);
    }
    return;
  }

  navigator.geolocation.watchPosition(
    (position) => {
      const { latitude, longitude } = position.coords;

      // Map is already initialized, just update the view
      map.setView([latitude, longitude], 15);

      // Update location in Firestore
      updateLocationInDb(latitude, longitude);
    },
    (error) => {
      console.error("Error getting location:", error);
      if (!map) {
        initializeMap(51.505, -0.09); // Fallback on error
      }
      let msg = "";
      switch (error.code) {
        case error.PERMISSION_DENIED:
          if (/Only secure origins/i.test(error.message)) {
            msg =
              "Location is blocked on insecure origins. Use HTTPS or localhost.";
          } else {
            msg =
              "Permission denied. Check your browser's site settings to allow location access.";
          }
          break;
        case error.POSITION_UNAVAILABLE:
          msg =
            "Position unavailable. Try moving to an open area or check your device's GPS settings.";
          break;
        case error.TIMEOUT:
          msg = "Location request timed out. Try again.";
          break;
        default:
          msg = `Unexpected error: ${error.message}`;
      }
      alert(msg);
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
  );
}

async function updateLocationInDb(lat, lon) {
  if (!userId || !channelId) return;
  try {
    const locationRef = doc(db, `channels/${channelId}/locations/${userId}`);
    await setDoc(locationRef, {
      lat: lat,
      lng: lon,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error writing location to Firestore:", error);
  }
}

function listenForLocations() {
  if (!channelId) return;
  const locationsCol = collection(db, `channels/${channelId}/locations`);

  onSnapshot(locationsCol, (snapshot) => {
    snapshot.docChanges().forEach((change) => {
      const docData = change.doc.data();
      const docId = change.doc.id;
      const isSelf = docId === userId;

      const iconColor = isSelf ? "#2563EB" : "#DC2626";
      const customIcon = L.divIcon({
        className: "custom-div-icon",
        html: `<div style="background-color:${iconColor};" class="w-4 h-4 rounded-full border-2 border-white shadow-lg ${
          isSelf ? "" : "animate-pulse"
        }"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });

      const newLatLng = [docData.lat, docData.lng];

      if (markers[docId]) {
        markers[docId].setLatLng(newLatLng);
      } else {
        markers[docId] = L.marker(newLatLng, { icon: customIcon }).addTo(map);
      }

      const popupText = isSelf
        ? "<b>This is you!</b>"
        : `User: ${docId.substring(0, 6)}...`;
      markers[docId].bindPopup(popupText);
    });
  });
}

// --- 7. EVENT LISTENERS ---
grantPermissionBtn.addEventListener("click", () => {
  permissionModal.style.display = "none";
  setupAuth();
});

copyButton.addEventListener("click", () => {
  const text = inviteLinkInput.value;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        copyFeedback.textContent = "Link copied!";
        setTimeout(() => (copyFeedback.textContent = ""), 2000);
      })
      .catch(() => {
        inviteLinkInput.select();
        document.execCommand("copy");
        copyFeedback.textContent = "Link copied!";
        setTimeout(() => (copyFeedback.textContent = ""), 2000);
      });
  } else {
    inviteLinkInput.select();
    document.execCommand("copy");
    copyFeedback.textContent = "Link copied!";
    setTimeout(() => (copyFeedback.textContent = ""), 2000);
  }
});

// --- 8. INITIALIZE APP ---
handleChannel();
