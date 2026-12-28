// Läuft vor dem ersten Zeichnen, damit nur das Titelfoto der aktuellen Jahreszeit geladen wird.
document.documentElement.dataset.season = ['winter', 'spring', 'summer', 'autumn'][Math.floor(((new Date().getMonth() + 1) % 12) / 3)];
