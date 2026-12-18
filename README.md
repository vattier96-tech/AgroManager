# Agro Pomocnik

Strona na GitHub Pages: mapa pól (OSM + ortofotomapa Geoportal), ewidencja pól, upraw i zabiegów. Dane w localStorage + eksport/import JSON.

## Uruchomienie
1. Wgraj zawartość do repozytorium.
2. Settings -> Pages -> Deploy from a branch -> main / root.
3. Lokalnie: `python -m http.server` i otwórz http://localhost:8000

## Agro AI
Zakładka AI działa przez własny klucz API (OpenAI-kompatybilny endpoint) wpisany w panelu. Klucz zostaje w localStorage i nie trafia do repozytorium.

## v3
Czat AI na każdej podstronie (przycisk 🤖), akcje AI: wydzielanie części pola na mapie (split_field), wpisy do ewidencji, raporty do druku/PDF (zakładka Raporty).
