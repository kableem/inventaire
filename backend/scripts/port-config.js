// Affiche le port choisi dans backend/.env (PORT, 3000 par défaut). Utilisé par « Serveur Inventaire Kablem.bat ».
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env'), quiet: true });
console.log(process.env.PORT || 3000);
