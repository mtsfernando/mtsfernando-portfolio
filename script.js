// Cheeky console message
console.log(
  "%c🏌️ Welcome to MTS Fernando's Clubhouse of Code!",
  "color: #10b981; font-size: 18px; font-weight: bold;"
);
console.log(
  "%cDebugging is like trying to find a golf ball in the rough. Keep hacking!",
  "color: #cbd5e1; font-size: 14px; font-style: italic;"
);

// Add scroll animation reveal
const cards = document.querySelectorAll('.glass-card');
const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.style.opacity = 1;
      entry.target.style.transform = 'translateY(0)';
    }
  });
}, { threshold: 0.1 });

cards.forEach(card => {
  card.style.opacity = 0;
  card.style.transform = 'translateY(20px)';
  card.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
  observer.observe(card);
});
