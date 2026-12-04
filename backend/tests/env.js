// Les tests utilisent TOUJOURS la base de test : jamais la base réelle.
// (dotenv ne remplace pas une variable déjà définie : cette valeur l'emporte sur .env)
process.env.DB_NAME = 'inventaire_kablem_test';
process.env.DOTENV_CONFIG_QUIET = 'true';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'secret-des-tests';
