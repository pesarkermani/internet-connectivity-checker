document.addEventListener('DOMContentLoaded', function () {
    const statusElement = document.getElementById('status-text');
    const lastCheckedElement = document.getElementById('last-checked');
    const ipElement = document.getElementById('ip-address');
    const pingElement = document.getElementById('ping-time');
    const viaElement = document.getElementById('via');
    const refreshButton = document.getElementById('refreshButton');

    // A 204 response means a real connection. A captive portal answers
    // with 200 + a login page instead, so it no longer counts as online.
    const PROBES = [
        { name: 'Google', url: 'https://www.google.com/generate_204', okStatus: 204 },
        { name: 'Cloudflare', url: 'https://cp.cloudflare.com/generate_204', okStatus: 204 },
        { name: 'ipify', url: 'https://api.ipify.org?format=json', okStatus: 200 }
    ];
    const PROBE_TIMEOUT_MS = 8000;
    const PING_TIMEOUT_MS = 5000;
    const ONLINE_REFRESH_MS = 30000;
    const RETRY_COUNTDOWN_S = 5;

    let refreshTimer = null;
    let retryTimer = null;
    let isChecking = false;

    function fetchWithTimeout(url, options, timeoutMs) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        return fetch(url, { ...options, signal: controller.signal })
            .finally(() => clearTimeout(timer));
    }

    async function probeEndpoint(probe) {
        try {
            const separator = probe.url.includes('?') ? '&' : '?';
            const res = await fetchWithTimeout(
                `${probe.url}${separator}cache_bust=${Math.random()}`,
                { cache: 'no-store' },
                PROBE_TIMEOUT_MS
            );
            return { name: probe.name, url: probe.url, ok: res.status === probe.okStatus, status: res.status };
        } catch {
            return { name: probe.name, url: probe.url, ok: false, status: 0 };
        }
    }

    // Resolves on the first successful probe; waits for all of them only
    // when none succeeds, so one slow endpoint cannot delay the result.
    function probeAll() {
        return new Promise((resolve) => {
            let settled = 0;
            let done = false;
            const results = [];
            PROBES.forEach((probe) => {
                probeEndpoint(probe).then((result) => {
                    results.push(result);
                    settled++;
                    if (result.ok && !done) {
                        done = true;
                        resolve(results);
                    } else if (settled === PROBES.length && !done) {
                        done = true;
                        resolve(results);
                    }
                });
            });
        });
    }

    async function getPublicIP() {
        try {
            const res = await fetchWithTimeout(
                'https://api.ipify.org?format=json',
                { cache: 'no-store' },
                PROBE_TIMEOUT_MS
            );
            const data = await res.json();
            return data.ip || null;
        } catch {
            return null;
        }
    }

    async function measurePing(url, attempts = 3) {
        const times = [];
        for (let i = 0; i < attempts; i++) {
            const start = performance.now();
            try {
                const separator = url.includes('?') ? '&' : '?';
                await fetchWithTimeout(
                    `${url}${separator}cache_bust=${Math.random()}`,
                    { cache: 'no-store' },
                    PING_TIMEOUT_MS
                );
                times.push(performance.now() - start);
            } catch {
                // A single failed attempt does not kill the measurement.
            }
        }
        if (!times.length) return null;
        return {
            min: Math.round(Math.min(...times)),
            avg: Math.round(times.reduce((a, b) => a + b, 0) / times.length)
        };
    }

    function updateIndicator(isOnline) {
        document.getElementById('indicator').style.backgroundColor = isOnline ? 'green' : 'red';
    }

    function clearTimers() {
        if (refreshTimer) { clearInterval(refreshTimer); refreshTimer = null; }
        if (retryTimer) { clearInterval(retryTimer); retryTimer = null; }
    }

    function scheduleOnlineRefresh() {
        if (refreshTimer) clearInterval(refreshTimer);
        refreshTimer = setInterval(checkConnection, ONLINE_REFRESH_MS);
    }

    function setLastChecked() {
        lastCheckedElement.textContent = `Last checked: ${new Date().toLocaleTimeString()}`;
    }

    async function checkConnection() {
        if (isChecking) return;
        isChecking = true;
        try {
            const results = await probeAll();
            const working = results.find((r) => r.ok);
            setLastChecked();

            if (working) {
                const [ip, pingResult] = await Promise.all([
                    getPublicIP(),
                    measurePing(working.url)
                ]);

                statusElement.textContent = 'You are online!';
                ipElement.textContent = `IP: ${ip || 'N/A'}`;
                pingElement.textContent = pingResult
                    ? `Ping: ${pingResult.min} ms (avg ${pingResult.avg} ms)`
                    : 'Ping: N/A';
                if (viaElement) viaElement.textContent = `Via: ${working.name}`;
                updateIndicator(true);
                clearTimers();
                scheduleOnlineRefresh();
            } else {
                handleDisconnection();
            }
        } catch {
            handleDisconnection();
        } finally {
            isChecking = false;
        }
    }

    function handleDisconnection() {
        clearTimers();
        setLastChecked();
        statusElement.textContent = 'Internet not available.';
        ipElement.textContent = 'IP: N/A';
        pingElement.textContent = 'Ping: N/A';
        if (viaElement) viaElement.textContent = '';
        updateIndicator(false);

        let countdown = RETRY_COUNTDOWN_S;
        retryTimer = setInterval(() => {
            statusElement.textContent = `Internet not available. Retrying in ${countdown}...`;
            countdown--;
            if (countdown < 1) {
                clearInterval(retryTimer);
                retryTimer = null;
                checkConnection();
            }
        }, 1000);
    }

    if (refreshButton) {
        refreshButton.addEventListener('click', () => {
            clearTimers();
            checkConnection();
        });
    }

    checkConnection();
});
