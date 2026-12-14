/**
 * Shane Janney — Portfolio
 * Main script: live clock, geolocation, scroll reveals
 */

(function () {
    'use strict';

    // ========================================
    // LIVE CLOCK
    // ========================================
    const metaTimeEl = document.getElementById('metaTime');

    function updateTime() {
        const now = new Date();
        let hours = now.getHours();
        const minutes = now.getMinutes().toString().padStart(2, '0');
        const ampm = hours >= 12 ? 'pm' : 'am';
        hours = hours % 12 || 12;
        if (metaTimeEl) {
            metaTimeEl.textContent = `${hours}:${minutes} ${ampm}`;
        }
    }

    updateTime();
    setInterval(updateTime, 1000);

    // ========================================
    // GEOLOCATION
    // ========================================
    const metaLocationEl = document.getElementById('metaLocation');

    async function fetchLocation() {
        if (!metaLocationEl) return;

        const cachedLocation = sessionStorage.getItem('userLocation');
        if (cachedLocation) {
            metaLocationEl.textContent = cachedLocation;
            return;
        }

        try {
            const response = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client');
            const data = await response.json();
            const city = data.city || data.locality || data.principalSubdivision || '';
            const region = data.principalSubdivisionCode || data.principalSubdivision || '';
            let regionShort = region;
            if (region.includes('-')) {
                regionShort = region.split('-').pop();
            }
            if (city && regionShort) {
                const locStr = `${city}, ${regionShort}`;
                metaLocationEl.textContent = locStr;
                sessionStorage.setItem('userLocation', locStr);
            } else if (city) {
                metaLocationEl.textContent = city;
                sessionStorage.setItem('userLocation', city);
            } else {
                metaLocationEl.textContent = 'location hidden';
            }
        } catch {
            metaLocationEl.textContent = 'location hidden';
        }
    }
    
    // Call immediately since IP location doesn't trigger browser prompts
    fetchLocation();

    // Only called on desktop if user clicks Allow in the custom popup
    async function fetchPreciseLocation() {
        if (!metaLocationEl) return;

        if ('geolocation' in navigator) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    try {
                        const response = await fetch(
                            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
                        );
                        const data = await response.json();
                        const city = data.city || data.locality || data.principalSubdivision || '';
                        const region = data.principalSubdivisionCode || data.principalSubdivision || '';
                        let regionShort = region;
                        if (region.includes('-')) {
                            regionShort = region.split('-').pop();
                        }
                        
                        if (city && regionShort) {
                            const locStr = `${city}, ${regionShort}`;
                            metaLocationEl.textContent = locStr;
                            sessionStorage.setItem('userLocation', locStr);
                        } else if (city) {
                            metaLocationEl.textContent = city;
                            sessionStorage.setItem('userLocation', city);
                        }
                    } catch (err) {
                        // Keep IP location if precise fails
                    }
                },
                () => {
                    // Keep IP location if denied or failed
                },
                { timeout: 8000, maximumAge: 300000 }
            );
        }
    }
    // fetchLocation(); // Deferred to custom popup logic

    // ========================================
    // SCROLL ANIMATIONS
    // ========================================
    const observerOptions = {
        root: null,
        rootMargin: '0px',
        threshold: 0.15
    };

    const scrollObserver = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('in-view');
            }
        });
    }, observerOptions) : null;

    document.querySelectorAll('.work-content').forEach(section => {
        if (scrollObserver) {
            scrollObserver.observe(section);
        } else {
            section.classList.add('in-view');
        }
    });

    // ========================================
    // CUSTOM PERMISSIONS POPUP
    // ========================================
    function initPermissions() {
        const hasPrompted = localStorage.getItem('permissionsPrompted');

        if (hasPrompted === 'true') {
            // Already allowed
            fetchPreciseLocation();
        } else if (hasPrompted === 'false') {
            // Previously denied via custom popup, do nothing
        } else {
            // Show custom popup after a short delay
            setTimeout(() => {
                const popup = document.createElement('div');
                popup.className = 'permission-popup';
                const popupText = "Allow access to location for precise local time?";
                    
                popup.innerHTML = `
                    <div class="permission-content">
                        <h3>Enhance your experience</h3>
                        <p>${popupText}</p>
                        <div class="permission-actions">
                            <button class="btn-deny" id="btnDenyPerm">Not Now</button>
                            <button class="btn-allow" id="btnAllowPerm">Allow</button>
                        </div>
                    </div>
                `;
                document.body.appendChild(popup);
                
                // Trigger reflow
                void popup.offsetWidth;
                popup.classList.add('show');
                
                document.getElementById('btnDenyPerm').addEventListener('click', () => {
                    localStorage.setItem('permissionsPrompted', 'false');
                    popup.classList.remove('show');
                    setTimeout(() => popup.remove(), 400);
                });
                
                document.getElementById('btnAllowPerm').addEventListener('click', () => {
                    localStorage.setItem('permissionsPrompted', 'true');
                    popup.classList.remove('show');
                    setTimeout(() => popup.remove(), 400);
                    fetchPreciseLocation();
                });
            }, 1500);
        }
    }

    initPermissions();

    // Load site-wide responsive and research polish after the base behavior is initialized.
    if (!document.querySelector('script[data-site-polish]')) {
        const sitePolishScript = document.createElement('script');
        sitePolishScript.src = 'assets/js/site-polish.js';
        sitePolishScript.defer = true;
        sitePolishScript.dataset.sitePolish = 'true';
        document.head.appendChild(sitePolishScript);
    }

})();
