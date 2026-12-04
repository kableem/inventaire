// Options de connexion à MySQL, lues dans backend/.env (dotenv doit déjà être chargé).
// MySQL 8 (caching_sha2_password) envoie sa clé publique à la première connexion d'un PC.
// On l'accepte seulement quand MySQL est sur ce même PC : aucun réseau à traverser, donc aucun risque.
const LOCAL = ['localhost', '127.0.0.1', '::1'];

module.exports = function optionsMysql(plus = {}) {
  const host = process.env.DB_HOST || 'localhost';
  return {
    host,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    allowPublicKeyRetrieval: LOCAL.includes(host),
    ...plus,
  };
};
