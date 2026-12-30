/**
 * Shane Janney — Portfolio
 * Main script: live clock, approximate location, scroll reveals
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
    // LOCATION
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
    
    // The city comes from the visitor's IP address, so the browser never has to ask for permission
    fetchLocation();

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

    // Load site-wide responsive and research polish after the base behavior is initialized.
    if (!document.querySelector('script[data-site-polish]')) {
        const sitePolishScript = document.createElement('script');
        sitePolishScript.src = 'assets/js/site-polish.js';
        sitePolishScript.defer = true;
        sitePolishScript.dataset.sitePolish = 'true';
        document.head.appendChild(sitePolishScript);
    }

})();
