let html5QrCode = null;
let isTorchOn = false;
let cameras = [];
let selectedCameraId = null;
let errorPaused = false;
let buffer = "";
let lastKeyTime = Date.now();

let returnsQrCode = null;
let returnsScannerActive = false;

document.addEventListener('keydown', (e) => {
    try {
        if (!document.activeElement || ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
        const currentTime = Date.now();
        if (currentTime - lastKeyTime > 100) { buffer = ""; }
        lastKeyTime = currentTime;
        if (e.key === "Enter") {
            if (buffer.length >= 3) {
                const secRet = document.getElementById('section-returns-tab');
                if (secRet && !secRet.classList.contains('hidden')) {
                    processReturnBarcode(buffer);
                } else {
                    processBarcode(buffer);
                }
                buffer = "";
                e.preventDefault();
                const logBox = document.getElementById('live-scan-log');
                if(logBox) logBox.innerHTML = `<p class="text-indigo-600 font-bold border-b border-indigo-100 py-1">⚠️ تنبيه: تم التقاط باركود عبر جهاز خارجي دون الضغط داخل المربع.</p>` + logBox.innerHTML;
            }
        } else if (e.key && e.key.length === 1 && !e.ctrlKey && !e.altKey) {
            buffer += e.key;
        }
    } catch (err) { console.error("Keydown scanner buffer error:", err); }
});

function initCamera() {
    try {
        Html5Qrcode.getCameras().then(devices => {
            if (devices && devices.length) {
                cameras = devices;
                const select = document.getElementById('camera-select');
                if (select) {
                    select.innerHTML = '<option value="">-- كاميرا الافتراضية (الخلفية) --</option>';
                    devices.forEach(d => {
                        const opt = document.createElement('option');
                        opt.value = d.id;
                        opt.text = d.label || `Camera ${d.id}`;
                        select.appendChild(opt);
                    });
                }
            }
        }).catch(err => console.log("خطأ في جلب الكاميرات: ", err));
    } catch (e) {}
}

function restartScannerWithSelectedCamera() {
    try {
        const select = document.getElementById('camera-select');
        if (!select) return;
        selectedCameraId = select.value;
        stopScanning().then(() => startScanning());
    } catch (e) {}
}

async function startScanning() {
    try {
        if (!html5QrCode) html5QrCode = new Html5Qrcode("reader");
        const config = { fps: 15, qrbox: { width: 280, height: 180 }, aspectRatio: 1.333333 };
        if (selectedCameraId) {
            await html5QrCode.start(selectedCameraId, config, onScanSuccess, () => {});
        } else {
            await html5QrCode.start({ facingMode: "environment" }, config, onScanSuccess, () => {});
        }
        checkTorchAvailability();
    } catch (err) {
        console.error("أمر الماسح:", err);
    }
}

function checkTorchAvailability() {
    if (html5QrCode) {
        try {
            const capabilities = html5QrCode.getRunningTrackCameraCapabilities();
            const torchBtn = document.getElementById('torch-btn');
            if (torchBtn) {
                if (capabilities.torchFeature().isSupported()) torchBtn.classList.remove('hidden');
                else torchBtn.classList.add('hidden');
            }
        } catch (e) {}
    }
}

function toggleTorch() {
    if (!html5QrCode) return;
    try {
        const torchFeature = html5QrCode.getRunningTrackCameraCapabilities().torchFeature();
        if (torchFeature.isSupported()) {
            isTorchOn = !isTorchOn;
            torchFeature.apply(isTorchOn);
            const btn = document.getElementById('torch-btn');
            if (btn) btn.className = isTorchOn ? "bg-amber-400 text-slate-900 p-2.5 rounded-xl shadow-inner font-extrabold" : "bg-slate-100 hover:bg-slate-200 text-slate-700 p-2.5 rounded-xl";
        }
    } catch (e) {}
}

async function stopScanning() {
    if (html5QrCode && html5QrCode.isScanning) {
        try { await html5QrCode.stop(); isTorchOn = false; }
        catch (err) {}
    }
}

function onScanSuccess(decodedText) {
    if (errorPaused) return;
    processBarcode(decodedText);
}

// ================= كاميرا ومحرك إسكان المرتجعات الفوري (Returns Mini Scanner) =================
async function startReturnsScanner() {
    try {
        if (!returnsQrCode) returnsQrCode = new Html5Qrcode("returns-reader");
        const config = { fps: 10, qrbox: { width: 220, height: 140 }, aspectRatio: 1.333333 };
        await returnsQrCode.start({ facingMode: "environment" }, config, onReturnsScanSuccess, () => {});
        returnsScannerActive = true;
        const startBtn = document.getElementById('btn-start-ret-scan');
        const stopBtn = document.getElementById('btn-stop-ret-scan');
        if (startBtn) startBtn.classList.add('hidden');
        if (stopBtn) stopBtn.classList.remove('hidden');
    } catch (err) {
        console.error("خطأ تشغيل ماسح المرتجعات:", err);
        showNotification("⚠️ لم نتمكن من الوصول لكاميرا المرتجعات");
    }
}

async function stopReturnsScanner() {
    if (returnsQrCode && returnsQrCode.isScanning) {
        try {
            await returnsQrCode.stop();
            returnsScannerActive = false;
            const startBtn = document.getElementById('btn-start-ret-scan');
            const stopBtn = document.getElementById('btn-stop-ret-scan');
            if (startBtn) startBtn.classList.remove('hidden');
            if (stopBtn) stopBtn.classList.add('hidden');
        } catch (e) {}
    }
}

function onReturnsScanSuccess(decodedText) {
    processReturnBarcode(decodedText);
}

async function processReturnBarcode(barcode) {
    try {
        if (!barcode) return;
        const safeBarcode = String(barcode).trim().toLowerCase();
        if (!safeBarcode) return;

        const validReturns = Array.isArray(returnsList) ? returnsList : [];
        const retIdx = validReturns.findIndex(r => r && ((r.trackingNumber && String(r.trackingNumber).toLowerCase() === safeBarcode) || (r.orderId && String(r.orderId).toLowerCase() === safeBarcode)));
        const logBox = document.getElementById('returns-scan-log');

        if (retIdx !== -1) {
            const targetRet = validReturns[retIdx];
            if (targetRet.status === 'Shipped') {
                playSirenAlarm(0.5);
                vibrateDevice([200, 100, 200]);
                showNotification("⚠️ هذا المرتجع تم مسحه واستلامه مسبقاً!");
                if (logBox) logBox.innerHTML = `<p class="text-amber-600 font-bold border-b border-slate-100 py-1 text-[11px]">⚠️ مكرر: (${targetRet.orderId || '—'}) مستلم بالفعل</p>` + (logBox.innerHTML || '');
            } else {
                if (database && targetRet.trackingNumber) {
                    await database.ref(`artifacts/${appId}/returns/${targetRet.trackingNumber}`).update({ status: 'Shipped', scanTime: getFormattedTimestamp(), scannedBy: workerName });
                }
                playTone(900, 'triangle', 200);
                vibrateDevice([100, 50, 100]);
                showNotification(`✓ تم استلام المرتجع بنجاح: ${targetRet.orderId || '—'}`);
                if (logBox) logBox.innerHTML = `<p class="text-emerald-600 font-bold border-b border-slate-100 py-1 text-[11px]">✓ تم الاستلام: (${targetRet.orderId || '—'}) | ${targetRet.trackingNumber}</p>` + (logBox.innerHTML || '');
            }
            return;
        }

        playBuzzSound();
        vibrateDevice([400, 100, 400]);
        showNotification("❌ الباركود غير مسجل بقائمة المرتجعات!");
        if (logBox) logBox.innerHTML = `<p class="text-rose-600 font-bold border-b border-slate-100 py-1 text-[11px]">❌ خطأ: (${barcode}) غير مسجل بالمرتجعات</p>` + (logBox.innerHTML || '');
    } catch (err) {
        console.error("Error processing return barcode:", err);
    }
}

function simulateReturnsScanAction() {
    try {
        const inp = document.getElementById('ret-sim-input');
        const val = inp ? inp.value.trim() : "";
        if (!val) return;
        processReturnBarcode(val);
        inp.value = "";
    } catch(e) {}
}

function triggerOverlay(id, isError = false) {
    try {
        const el = document.getElementById(id);
        if (!el) return;
        el.classList.add('overlay-active');
        if (!isError) {
            setTimeout(() => { if(el) el.classList.remove('overlay-active'); }, 1500);
        }
    } catch (e) {}
}

function resumeScanningAfterError() {
    try {
        const errOl = document.getElementById('overlay-error');
        if (errOl) errOl.classList.remove('overlay-active');
        errorPaused = false;
    } catch (e) {}
}

function initAudio() {
    try {
        if (!audioCtx && typeof (window.AudioContext || window.webkitAudioContext) !== 'undefined') {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AudioContext();
        }
    } catch (e) {}
}

function playTone(freq = 800, type = 'sine', duration = 150) {
    try {
        initAudio();
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + (duration / 1000));
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + (duration / 1000));
    } catch (e) {}
}

function playSirenAlarm(durationSec = 2) {
    try {
        initAudio();
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(600, now);
        for (let i = 0; i < durationSec * 4; i++) {
            osc.frequency.linearRampToValueAtTime(1200, now + (i * 0.25) + 0.125);
            osc.frequency.linearRampToValueAtTime(600, now + ((i + 1) * 0.25));
        }
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.linearRampToValueAtTime(0.01, now + durationSec);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + durationSec);
    } catch (e) {}
}

function playBuzzSound() {
    try {
        initAudio();
        if (!audioCtx) return;
        const now = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.setValueAtTime(120, now + 0.1);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.linearRampToValueAtTime(0.01, now + 0.3);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
    } catch (e) {}
}

function vibrateDevice(pattern) {
    if ("vibrate" in navigator) {
        try { navigator.vibrate(pattern); } catch(e) {}
    }
}

async function processBarcode(barcode) {
    try {
        if (!barcode) return;
        const safeBarcode = String(barcode).trim().toLowerCase();
        if (!safeBarcode) return;
        
        const validOrders = Array.isArray(orders) ? orders : [];
        const orderIdx = validOrders.findIndex(o => o && ((o.trackingNumber && String(o.trackingNumber).toLowerCase() === safeBarcode) || (o.orderId && String(o.orderId).toLowerCase() === safeBarcode)));
        if (orderIdx !== -1) {
            const target = validOrders[orderIdx];
            const isLeoActive = Boolean(target && (target.isLeo === true || target.isLeo === 'true'));
            if (isLeoActive) {
                playSirenAlarm(1.0);
                vibrateDevice([300, 100, 300, 100, 300]);
                triggerOverlay('overlay-leo', true);
                const logBox = document.getElementById('live-scan-log');
                if (logBox) logBox.innerHTML = `<p class="text-amber-700 font-extrabold border-b border-slate-100 py-1">⚠️ تم حظر إسكان الأوردر (${target.orderId || '—'}) - عليه علامة LEO!</p>` + logBox.innerHTML;
                return;
            }
            if (target.status === 'Shipped') { 
                playSirenAlarm(0.5); 
                vibrateDevice([200, 100, 200]); 
                const dupId = document.getElementById('overlay-duplicate-id');
                if(dupId) dupId.textContent = `تم الشحن بواسطة (${target.scannedBy || 'الموظف'})`; 
                triggerOverlay('overlay-duplicate'); 
            } else {
                if (database && target.trackingNumber) {
                    await database.ref(`artifacts/${appId}/orders/${target.trackingNumber}`).update({ status: 'Shipped', scanTime: getFormattedTimestamp(), scannedBy: workerName });
                }
                const succTitle = document.getElementById('success-title-text'); if (succTitle) succTitle.textContent = "أوردر صحيح!"; 
                const succId = document.getElementById('overlay-success-id'); if (succId) succId.textContent = `رقم الأوردر: ${target.orderId}`;
                triggerOverlay('overlay-success'); 
                playTone(800, 'sine', 150); 
                vibrateDevice([100]);
            } 
            return;
        }

        const validReturns = Array.isArray(returnsList) ? returnsList : [];
        const retIdx = validReturns.findIndex(r => r && ((r.trackingNumber && String(r.trackingNumber).toLowerCase() === safeBarcode) || (r.orderId && String(r.orderId).toLowerCase() === safeBarcode)));
        if (retIdx !== -1) {
            const targetRet = validReturns[retIdx];
            if (targetRet.status === 'Shipped') { 
                playSirenAlarm(0.5); 
                vibrateDevice([200, 100, 200]); 
                const dupId = document.getElementById('overlay-duplicate-id');
                if (dupId) dupId.textContent = `مرتجعات: مستلم من (${targetRet.scannedBy || 'الموظف'})`; 
                triggerOverlay('overlay-duplicate'); 
            } else {
                if (database && targetRet.trackingNumber) {
                    await database.ref(`artifacts/${appId}/returns/${targetRet.trackingNumber}`).update({ status: 'Shipped', scanTime: getFormattedTimestamp(), scannedBy: workerName });
                }
                const succTitle = document.getElementById('success-title-text'); if(succTitle) succTitle.textContent = "مرتجع مؤهل!"; 
                const succId = document.getElementById('overlay-success-id'); if(succId) succId.textContent = `تم استلام مرتجع: ${targetRet.orderId}`;
                triggerOverlay('overlay-success'); 
                playTone(900, 'triangle', 200); 
                vibrateDevice([100, 50, 100]);
            } 
            return;
        }

        errorPaused = true;
        playBuzzSound();
        vibrateDevice([400, 100, 400]);
        triggerOverlay('overlay-error', true);
        const logBox = document.getElementById('live-scan-log');
        if (logBox) logBox.innerHTML = `<p class="text-rose-600 font-bold border-b border-slate-100 py-1 text-[11px]">❌ خطأ: (${barcode}) غير مسجل بقاعدة البيانات.</p>` + logBox.innerHTML;
    } catch (err) {
        console.error("Error processing barcode:", err);
    }
}

function simulateScanAction() {
    try {
        const inp = document.getElementById('sim-input');
        const val = inp ? inp.value.trim() : "";
        if (!val) return;
        processBarcode(val);
        inp.value = "";
    } catch(e) {}
}
