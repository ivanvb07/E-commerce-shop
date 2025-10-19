# E-commerce (Full-stack demo)

**Backend** : FastAPI (in-memory) — **Frontend** : Vite + React

## Démarrage rapide

1. **Backend**
   ```bash
   cd backend
   python -m venv .venv && source .venv/bin/activate  # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   ./run.sh  # ou: uvicorn main:app --reload --port 8000
   ```

2. **Frontend**
   ```bash
   cd ../frontend
   npm install
   npm run dev
   ```

3. Ouvrez http://localhost:5173 et connectez-vous avec `client@shop.test` / `secret`

> Variables :
> - `VITE_API_URL` (optionnel) peut pointer vers l'URL de l'API (défaut: http://localhost:8000).

## Ce qui est implémenté
- Auth simple par **token de session** (header `Authorization`).
- Catalogue produits, **panier**, **checkout**, **paiement mocké**, liste des commandes.
- Endpoints admin: validation, expédition, livraison (à appeler avec un token **admin**).
- Service client (threads & messages) — endpoints inclus.

## Limitations à connaître
- Données **en mémoire** (pas de BDD) → redémarrer efface tout.
- Hash de mot de passe et paiement **mock** (à remplacer en prod).
- Pas d’upload d’images produits, pas de gestion de TVA/expédition complexes.

##
Admin par défaut : admin@shop.test / admin (utilisez des endpoints /admin/* via un client HTTP)
Client par défaut : client@shop.test / secret