// Foto und Ausschnitt über jedem Monatsblatt im Kalender.
const MONTH_PHOTOS = [
  ['winterabend', '50% 82%'], ['garten-schnee', '60% 55%'], ['waldrand-frost', '80% 60%'], ['rapsfeld', '20% 70%'],
  ['rapsfeld', '90% 62%'], ['waldteich', '70% 45%'], ['waldteich', '30% 85%'], ['waldteich', '90% 65%'],
  ['waldteich', '20% 45%'], ['waldrand-frost', '50% 45%'], ['waldrand-frost', '20% 65%'], ['garten-schnee', '30% 65%'],
];

export function photoForMonth(month) {
  const [name, focus] = MONTH_PHOTOS[month - 1];
  return { name, focus };
}
