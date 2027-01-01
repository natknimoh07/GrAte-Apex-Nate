// Runs before the page is drawn: the background of the theme chosen last time, so it never flashes another colour.
try { const color = localStorage.getItem('nate-page'); if (/^#[0-9a-f]{6}$/i.test(color ?? '')) document.documentElement.style.background = color; } catch { /* storage is off */ }
