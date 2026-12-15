
import {
    BrowserMultiFormatReader
} from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

import {
    BarcodeFormat,
    DecodeHintType
} from "https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/+esm";

// Elements
const video = document.getElementById("video");
const canvas = document.getElementById("overlay");
const ctx = canvas.getContext("2d");
const result = document.getElementById("result");

// ZXing configuration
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

let lastCopied = "";

// Start scanner
async function startScanner() {
    try {
        result.textContent = "Finding camera...";

        const devices =
            await BrowserMultiFormatReader.listVideoInputDevices();

        console.log("[ZXING] Cameras:", devices);

        if (!devices.length) {
            throw new Error("No camera found");
        }

        const camera = devices[0];

        console.log("[ZXING] Selected camera:", camera.label);

        result.textContent = "Starting camera...";

        await reader.decodeFromVideoDevice(
            camera.deviceId,
            video,
            (scanResult, error) => {

                // Wait for camera dimensions
                if (!video.videoWidth || !video.videoHeight) {
                    return;
                }

                // Match canvas resolution to video
                if (
                    canvas.width !== video.videoWidth ||
                    canvas.height !== video.videoHeight
                ) {
                    canvas.width = video.videoWidth;
                    canvas.height = video.videoHeight;
                }

                // Clear previous detection box
                ctx.clearRect(0, 0, canvas.width, canvas.height);

                if (scanResult) {
                    const barcode = scanResult.getText();
                    const points = scanResult.getResultPoints();

                    console.log("[ZXING] Detected:", barcode);
                    console.log("[ZXING] Format:", scanResult.getBarcodeFormat());
                    console.log("[ZXING] Points:", points);

                    result.textContent = "Detected: " + barcode;

                    // Draw approximate detection box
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

                    // Copy barcode only once
                    if (barcode !== lastCopied) {
                        lastCopied = barcode;

                        navigator.clipboard.writeText(barcode)
                            .then(() => {
                                console.log("[CLIPBOARD] Copied:", barcode);
                            })
                            .catch(err => {
                                console.warn("[CLIPBOARD]", err);
                            });
                    }
                }
            }
        );

        console.log("[ZXING] Scanner started successfully.");

    } catch (err) {
        console.error("[ZXING] Startup error:", err);
        result.textContent = "Error: " + err.message;
    }
}

startScanner();
