/**
 * Contact form: sends to Formspree in the background, then goes to the
 * thank-you page. Without JavaScript the form still posts normally.
 */
(function () {
    'use strict';

    const form = document.getElementById('contactForm');
    const button = document.getElementById('submitBtn');
    const status = document.getElementById('formStatus');
    if (!form || !button || !status) return;

    const label = button.textContent;

    function showError() {
        status.className = 'contact-status is-error';
        status.innerHTML = 'couldn\'t send. try again, or email <a href="mailto:shanej97809@gmail.com">shanej97809@gmail.com</a>.';
    }

    form.addEventListener('submit', async event => {
        event.preventDefault();
        button.disabled = true;
        button.textContent = 'sending…';
        status.className = 'contact-status';
        status.textContent = '';

        try {
            const response = await fetch(form.action, {
                method: 'POST',
                body: new FormData(form),
                headers: { Accept: 'application/json' }
            });
            if (!response.ok) throw new Error(`Form service responded ${response.status}`);
            form.reset();
            window.location.href = 'success.html';
        } catch {
            showError();
            button.disabled = false;
            button.textContent = label;
        }
    });
})();
