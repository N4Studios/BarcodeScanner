
import {
    BrowserMultiFormatReader
} from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

import {
    BarcodeFormat,
    DecodeHintType
} from "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/+esm";


// HTML ELEMENTS

const video = document.getElementById("video");
const canvas = document.getElementById("overlay");
const ctx = canvas.getContext("2d");

const status = document.getElementById("status");
const zoomSlider = document.getElementById("zoomSlider");
const zoomValue = document.getElementById("zoomValue");
const copyButton = document.getElementById("copyButton");
const entries = document.getElementById("entries");


// CHECK ELEMENTS

if (
    !video || !canvas || !ctx || !status ||
    !zoomSlider || !zoomValue || !copyButton || !entries
) {
    throw new Error("One or more HTML elements are missing.");
}


// ZXING CONFIGURATION

const hints = new Map();

hints.set(DecodeHintType.TRY_HARDER, true);
hints.set(DecodeHintType.ALSO_INVERTED, true);

hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.CODE_39,
    BarcodeFormat.CODE_93,
    BarcodeFormat.CODE_128,
    BarcodeFormat.ITF,
    BarcodeFormat.CODABAR,
    BarcodeFormat.QR_CODE,
    BarcodeFormat.DATA_MATRIX,
    BarcodeFormat.PDF_417,
    BarcodeFormat.AZTEC
]);

const reader = new BrowserMultiFormatReader(hints);


// VARIABLES

let lastBarcode = "";
let lastScanTime = 0;
let videoTrack = null;


// START SCANNER

async function startScanner() {

    try {

        status.textContent = "Finding camera...";

        const devices =
            await BrowserMultiFormatReader.listVideoInputDevices();

        if (!devices.length) {
            throw new Error("No camera found.");
        }

        const camera = devices[0];

        status.textContent = "Starting camera...";

        await reader.decodeFromVideoDevice(
            camera.deviceId,
            video,
            async (scan, error) => {

                // Wait for camera dimensions
                if (!video.videoWidth || !video.videoHeight) {
                    return;
                }

                // Match canvas resolution to camera
                if (
                    canvas.width !== video.videoWidth ||
                    canvas.height !== video.videoHeight
                ) {
                    canvas.width = video.videoWidth;
                    canvas.height = video.videoHeight;
                }

                // Clear previous detection box
                ctx.clearRect(
                    0,
                    0,
                    canvas.width,
                    canvas.height
                );

                // No barcode detected
                if (!scan) return;


                // BARCODE DETECTION

                const barcode = scan.getText();
                const now = Date.now();

                // Get detection points
                const points = scan.getResultPoints();


                // DRAW DETECTION BOX

                if (points && points.length > 0) {

                    const xs = points.map(p => p.getX());
                    const ys = points.map(p => p.getY());

                    const minX = Math.min(...xs);
                    const maxX = Math.max(...xs);

                    const minY = Math.min(...ys);
                    const maxY = Math.max(...ys);

                    const padding = 25;

                    ctx.strokeStyle = "#00ff00";
                    ctx.lineWidth = 4;

                    ctx.strokeRect(
                        minX - padding,
                        minY - padding,
                        maxX - minX + padding * 2,
                        maxY - minY + padding * 2
                    );
                }


                // PREVENT DUPLICATES

                if (
                    barcode === lastBarcode &&
                    now - lastScanTime < 1500
                ) {
                    return;
                }

                lastBarcode = barcode;
                lastScanTime = now;


                // ENABLE COPY BUTTON

                copyButton.disabled = false;


                // AUTOMATIC CLIPBOARD COPY

                try {

                    await navigator.clipboard.writeText(barcode);

                    status.textContent = "Copied: " + barcode;

                } catch (error) {

                    status.textContent = "Detected: " + barcode;

                    console.warn("Clipboard error:", error);
                }


                // ADD TO HISTORY

                addEntry(barcode);


                // DEBUG INFORMATION

                console.log("[ZXING] Detected:", barcode);
                console.log("[ZXING] Format:", scan.getBarcodeFormat());
                console.log("[ZXING] Points:", points);

            }
        );


        // GET CAMERA TRACK

        videoTrack = video.srcObject.getVideoTracks()[0];


        // CONFIGURE ZOOM

        setupZoom();

        status.textContent = "Camera active";

    } catch (error) {

        status.textContent = "Camera error: " + error.message;

        console.error("[ZXING]", error);
    }
}


// CONFIGURE ZOOM

function setupZoom() {

    const capabilities = videoTrack.getCapabilities();

    if (!capabilities.zoom) {

        zoomSlider.disabled = true;
        zoomValue.textContent = "Unsupported";

        return;
    }


    // SLIDER LIMITS

    zoomSlider.min = capabilities.zoom.min;
    zoomSlider.max = capabilities.zoom.max;

    // Less-sensitive increments
    zoomSlider.step = Math.max(
        capabilities.zoom.step || 0.1,
        0.5
    );


    // STARTING ZOOM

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
        `${currentTime.toLocaleString()} → ${barcode}`;

    entries.prepend(entry);
}


// START SCANNER

startScanner();
