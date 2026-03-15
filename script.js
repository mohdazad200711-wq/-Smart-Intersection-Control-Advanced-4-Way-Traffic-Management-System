document.addEventListener('DOMContentLoaded', () => {
    // Light Element References
    const lights = {
        ns: { // North-South
            container: [document.getElementById('light-north'), document.getElementById('light-south')],
            timers: [
                document.querySelector('#light-north .timer'),
                document.querySelector('#light-south .timer')
            ]
        },
        ew: { // East-West
            container: [document.getElementById('light-east'), document.getElementById('light-west')],
            timers: [
                document.querySelector('#light-east .timer'),
                document.querySelector('#light-west .timer')
            ]
        }
    };

    // UI Panel References
    const currentPhaseDisplay = document.getElementById('current-phase');
    const systemStatusDisplay = document.getElementById('system-status');
    const modeToggle = document.getElementById('mode-toggle');
    const modeText = document.getElementById('mode-text');
    const manualControls = document.getElementById('manual-controls');
    
    // Density Controls
    const nsDensitySlider = document.getElementById('ns-density');
    const ewDensitySlider = document.getElementById('ew-density');
    const nsCountLabel = document.getElementById('ns-n-val');
    const ewCountLabel = document.getElementById('ew-n-val');
    const activeEquation = document.getElementById('active-equation');
    const laneNS = document.querySelector('.lane-ns');
    const laneEW = document.querySelector('.lane-ew');

    // Mic & Dataset References
    const micBtn = document.getElementById('mic-btn');
    const micStatusText = document.getElementById('mic-status-text');
    const voiceLog = document.getElementById('voice-log');
    const poetOverlay = document.getElementById('visual-poet-layer');
    const datasetList = document.getElementById('dataset-list');

    const btnNSFlow = document.getElementById('btn-ns-flow');
    const btnEWFlow = document.getElementById('btn-ew-flow');
    const btnAllRed = document.getElementById('btn-all-red');

    // Configuration
    const API_URL = '/api/timing';
    const DATASET_URL = '/api/dataset';
    const YELLOW_DURATION = 5;

    // State Machine
    let currentState = 'NS_GREEN'; 
    let timeRemaining = 30; 
    let autoMode = true;
    let mainTimerInterval;

    // Initialize System
    function init() {
        setupDensityEvents();
        setupMicSystem();
        syncDataset();
        renderTraffic();
        setLightsVisuals();
        startTimer();
    }

    // --- Dataset System ---
    async function syncDataset() {
        try {
            const response = await fetch(DATASET_URL);
            const data = await response.json();
            updateDatasetUI(data);
        } catch (error) {
            console.error('Dataset sync failed:', error);
        }
    }

    function updateDatasetUI(data) {
        if (!data || data.length === 0) return;
        
        datasetList.innerHTML = '';
        data.slice().reverse().forEach(entry => {
            const row = document.createElement('div');
            row.className = 'dataset-entry';
            row.innerHTML = `
                <span class="time">${entry.timestamp.split(' ')[1]}</span>
                <span class="data">n:${entry.vehicleCount} → ${entry.greenDuration}s</span>
            `;
            datasetList.appendChild(row);
        });
    }

    // --- Visual Poet Implementation ---
    function triggerPoetBadge(text, x, y) {
        const badge = document.createElement('div');
        badge.className = 'data-badge';
        badge.textContent = text;
        badge.style.left = x + 'px';
        badge.style.top = y + 'px';
        poetOverlay.appendChild(badge);
        setTimeout(() => badge.remove(), 2500);
    }

    // --- Backend Integration ---
    async function getTimingFromBackend(count, direction) {
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ vehicleCount: count })
            });
            const data = await response.json();
            if (data.success) {
                console.log(`Backend calculation: ${data.equation} = ${data.greenDuration}s`);
                activeEquation.textContent = data.equation;
                
                // Visual Poet
                const rect = (direction === 'NS') 
                    ? document.getElementById('light-north').getBoundingClientRect() 
                    : document.getElementById('light-east').getBoundingClientRect();
                triggerPoetBadge(`n:${count} → Gd:${data.greenDuration}s`, rect.left, rect.top - 20);
                
                // Sync Dataset after calculation
                syncDataset();
                
                return data.greenDuration;
            }
        } catch (error) {
            console.error('Backend Fallback:', error);
            return 10 + (count * 2);
        }
    }

    // --- Core Timing Loop ---
    function startTimer() {
        clearInterval(mainTimerInterval);
        mainTimerInterval = setInterval(() => {
            if (!autoMode) return;
            timeRemaining--;
            updateTimersDisplay();
            if (timeRemaining <= 0) transitionState();
        }, 1000);
    }

    async function transitionState() {
        switch (currentState) {
            case 'NS_GREEN':
                currentState = 'NS_YELLOW'; timeRemaining = YELLOW_DURATION;
                break;
            case 'NS_YELLOW':
                currentState = 'EW_GREEN';
                timeRemaining = await getTimingFromBackend(ewDensitySlider.value, 'EW');
                break;
            case 'EW_GREEN':
                currentState = 'EW_YELLOW'; timeRemaining = YELLOW_DURATION;
                break;
            case 'EW_YELLOW':
                currentState = 'NS_GREEN';
                timeRemaining = await getTimingFromBackend(nsDensitySlider.value, 'NS');
                break;
        }
        setLightsVisuals();
    }

    function setLightsVisuals() {
        resetAllLights();
        let nsColor, ewColor;
        switch (currentState) {
            case 'NS_GREEN': nsColor = 'green'; ewColor = 'red'; currentPhaseDisplay.textContent = "NS Flow"; break;
            case 'NS_YELLOW': nsColor = 'yellow'; ewColor = 'red'; currentPhaseDisplay.textContent = "NS Clearing"; break;
            case 'EW_GREEN': nsColor = 'red'; ewColor = 'green'; currentPhaseDisplay.textContent = "EW Flow"; break;
            case 'EW_YELLOW': nsColor = 'red'; ewColor = 'yellow'; currentPhaseDisplay.textContent = "EW Clearing"; break;
            case 'ALL_RED': nsColor = 'red'; ewColor = 'red'; currentPhaseDisplay.textContent = "EMERGENCY"; timeRemaining = 0; break;
        }
        lights.ns.container.forEach(el => {
            el.querySelector(`.${nsColor}`).classList.add('active');
            updateTimerColor(el.querySelector('.timer'), nsColor);
        });
        lights.ew.container.forEach(el => {
            el.querySelector(`.${ewColor}`).classList.add('active');
            updateTimerColor(el.querySelector('.timer'), ewColor);
        });
        updateTimersDisplay();
    }

    function resetAllLights() {
        document.querySelectorAll('.light').forEach(b => b.classList.remove('active'));
    }

    function updateTimerColor(timerEl, color) {
        timerEl.className = `timer ${color}-text`;
    }

    function updateTimersDisplay() {
        const timerText = timeRemaining >= 0 ? padZero(timeRemaining) : '00';
        let nsTimerText = timerText, ewTimerText = timerText;
        if (currentState === 'NS_GREEN') ewTimerText = padZero(timeRemaining + YELLOW_DURATION);
        else if (currentState === 'EW_GREEN') nsTimerText = padZero(timeRemaining + YELLOW_DURATION);
        else if (currentState === 'NS_YELLOW') ewTimerText = padZero(timeRemaining);
        else if (currentState === 'EW_YELLOW') nsTimerText = padZero(timeRemaining);
        else if (currentState === 'ALL_RED') { nsTimerText = '!!'; ewTimerText = '!!'; }
        lights.ns.timers.forEach(t => t.textContent = nsTimerText);
        lights.ew.timers.forEach(t => t.textContent = ewTimerText);
    }

    function padZero(num) {
        return Math.max(0, parseInt(num)).toString().padStart(2, '0');
    }

    // --- Mic System Implementation ---
    function setupMicSystem() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            micStatusText.textContent = "Voice Not Supported";
            micBtn.style.opacity = '0.5'; micBtn.disabled = true;
            return;
        }
        const recognition = new SpeechRecognition();
        recognition.onstart = () => { micBtn.classList.add('listening'); micStatusText.textContent = "Listening..."; };
        recognition.onresult = (event) => {
            const command = event.results[0][0].transcript.toLowerCase();
            voiceLog.textContent = `Saw: "${command}"`;
            handleVoiceCommand(command);
        };
        recognition.onend = () => { micBtn.classList.remove('listening'); micStatusText.textContent = "Click to Speak"; };
        micBtn.addEventListener('click', () => recognition.start());
    }

    function handleVoiceCommand(cmd) {
        if (cmd.includes('automatic') || cmd.includes('smart')) { if (!modeToggle.checked) modeToggle.click(); }
        else if (cmd.includes('manual')) { if (modeToggle.checked) modeToggle.click(); }
        else if (cmd.includes('north') || cmd.includes('south')) { if (!modeToggle.checked) btnNSFlow.click(); }
        else if (cmd.includes('east') || cmd.includes('west')) { if (!modeToggle.checked) btnEWFlow.click(); }
        else if (cmd.includes('emergency') || cmd.includes('stop')) { btnAllRed.click(); }
    }

    // --- Density Logic ---
    function setupDensityEvents() {
        nsDensitySlider.addEventListener('input', (e) => { nsCountLabel.textContent = e.target.value; renderTraffic(); });
        ewDensitySlider.addEventListener('input', (e) => { ewCountLabel.textContent = e.target.value; renderTraffic(); });
    }

    function renderTraffic() {
        laneNS.innerHTML = '';
        for(let i=0; i<nsDensitySlider.value; i++) {
            const v = document.createElement('div'); v.className = 'vehicle';
            v.style.animationDelay = `${i * 0.1}s`; laneNS.appendChild(v);
        }
        laneEW.innerHTML = '';
        for(let i=0; i<ewDensitySlider.value; i++) {
            const v = document.createElement('div'); v.className = 'vehicle';
            v.style.animationDelay = `${i * 0.1}s`; laneEW.appendChild(v);
        }
    }

    modeToggle.addEventListener('change', (e) => {
        autoMode = e.target.checked;
        if (autoMode) {
            modeText.textContent = "Automatic (Smart Timing)";
            manualControls.classList.add('disabled');
            btnNSFlow.disabled = btnEWFlow.disabled = btnAllRed.disabled = true;
            if(currentState === 'ALL_RED') { currentState = 'NS_GREEN'; timeRemaining = 30; }
            startTimer();
        } else {
            modeText.textContent = "Manual Override";
            manualControls.classList.remove('disabled');
            btnNSFlow.disabled = btnEWFlow.disabled = btnAllRed.disabled = false;
            clearInterval(mainTimerInterval);
        }
    });

    btnNSFlow.addEventListener('click', () => { currentState = 'NS_GREEN'; timeRemaining = 30; setLightsVisuals(); });
    btnEWFlow.addEventListener('click', () => { currentState = 'EW_GREEN'; timeRemaining = 30; setLightsVisuals(); });
    btnAllRed.addEventListener('click', () => { currentState = 'ALL_RED'; setLightsVisuals(); });

    init();
});
