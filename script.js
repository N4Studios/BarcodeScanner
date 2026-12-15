
import {
    BrowserMultiFormatReader
} from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

// HTML elements
const video = document.getElementById("video");
const status = document.getElementById("status");

const zoomSlider = document.getElementById("zoomSlider");
const zoomValue = document.getElementById("zoomValue");
const copyButton = document.getElementById("copyButton");
const entries = document.getElementById("entries");

// Check HTML elements
if (!video || !status || !zoomSlider ||
    !zoomValue || !copyButton || !entries) {
    throw new Error("One or more HTML elements are missing.");
}

// Barcode reader
const reader = new BrowserMultiFormatReader();

// Variables
let lastBarcode = "";
let lastScanTime = 0;
let videoTrack = null;


// START SCANNER
async function startScanner() {
    try {
        await reader.decodeFromVideoDevice(
            undefined,
            video,
            async (scan, error) => {

                if (!scan) return;

                const barcode = scan.getText();
                const now = Date.now();

                // Prevent duplicate scans
                if (
                    barcode === lastBarcode &&
                    now - lastScanTime < 1500
                ) return;

                // Save barcode
                lastBarcode = barcode;
                lastScanTime = now;

                // Enable copy button
                copyButton.disabled = false;

                // Automatically copy barcode
                try {
                    await navigator.clipboard.writeText(lastBarcode);
                    status.textContent = "Copied: " + lastBarcode;

                } catch (error) {
                    status.textContent = "Clipboard error: " + error.message;
                }

                // Add to history
                addEntry(lastBarcode);
            }
        );

        // Get camera track
        videoTrack = video.srcObject.getVideoTracks()[0];

        // Configure zoom
        setupZoom();

        status.textContent = "Camera active";

    } catch (error) {
        status.textContent = "Camera error: " + error.message;
        console.error(error);
    }
}


// CONFIGURE ZOOM
function setupZoom() {

    const capabilities = videoTrack.getCapabilities();

    // Check zoom support
    if (!capabilities.zoom) {
        zoomSlider.disabled = true;
        zoomValue.textContent = "Unsupported";
        return;
    }

    // Set slider limits
    zoomSlider.min = capabilities.zoom.min;
    zoomSlider.max = capabilities.zoom.max;
    zoomSlider.step = capabilities.zoom.step || 0.1;

    // Set starting zoom
    zoomSlider.value =
        videoTrack.getSettings().zoom ?? capabilities.zoom.min;

    zoomSlider.disabled = false;

    zoomValue.textContent =
        Number(zoomSlider.value).toFixed(1) + "x";
}


// APPLY ZOOM
zoomSlider.addEventListener("input", async () => {

    if (!videoTrack) return;

    const zoom = Number(zoomSlider.value);

    try {
        await videoTrack.applyConstraints({
            advanced: [{ zoom: zoom }]
        });

        zoomValue.textContent = zoom.toFixed(1) + "x";

    } catch (error) {
        console.error("Zoom error:", error);
        zoomValue.textContent = "Zoom error";
    }
});


// MANUAL COPY BUTTON
copyButton.addEventListener("click", async () => {

    if (!lastBarcode) return;

    try {
        await navigator.clipboard.writeText(lastBarcode);

        status.textContent = "Copied: " + lastBarcode;

    } catch (error) {
        status.textContent = "Clipboard error: " + error.message;
    }
});


// ADD SCAN HISTORY
function addEntry(barcode) {

    const currentTime = new Date();

    const entry = document.createElement("li");

    entry.textContent =
        `${currentTime.toLocaleString()} -> ${barcode}`;

    entries.appendChild(entry);
}


// START
startScanner();
