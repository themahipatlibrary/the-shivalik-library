const header = document.querySelector('.site-header');
const menuToggle = document.querySelector('.menu-toggle');
const menuIcon = menuToggle.querySelector('.icon');

function updateHeader() {
  header.classList.toggle('is-floating', window.scrollY > 56);
}

updateHeader();
window.addEventListener('scroll', updateHeader, { passive: true });
window.addEventListener('pageshow', updateHeader);

function setMenuOpen(open) {
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  menuIcon.textContent = open ? 'close' : 'menu';
}

menuToggle.hidden = false;
menuToggle.addEventListener('click', () => setMenuOpen(menuToggle.getAttribute('aria-expanded') === 'false'));
header.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenuOpen(false);
});
document.addEventListener('pointerdown', (event) => {
  if (!header.contains(event.target) && menuToggle.getAttribute('aria-expanded') === 'true') setMenuOpen(false);
});
header.addEventListener('focusout', (event) => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenuOpen(false);
});
window.matchMedia('(max-width: 760px)').addEventListener('change', () => setMenuOpen(false));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
    setMenuOpen(false);
    menuToggle.focus();
  }
});

const application = document.querySelector('#application');
const submit = application.querySelector('button[type=submit]');
const status = document.querySelector('#application-status');

application.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.matches(':disabled')) return;
  submit.disabled = true;
  status.hidden = false;
  status.textContent = 'Submitting your application…';

  try {
    const response = await fetch(application.action, { method: 'POST', body: new URLSearchParams(new FormData(application)) });
    const result = await response.json();
    if (!response.ok) {
      status.textContent = result.error || 'Submission could not be confirmed.';
      return;
    }
    application.reset();
    status.textContent = 'Your application was submitted. Thank you!';
  } catch {
    status.textContent = 'Submission could not be confirmed. Contact the library for help.';
  } finally {
    submit.disabled = false;
    status.focus();
  }
});
