# AgroManager

Osobiste centrum zarządzania gospodarstwem. Aplikacja webowa (React + TypeScript + Vite), przygotowana do publikacji przez GitHub Pages.

## Uruchomienie lokalne

```bash
npm install
npm run dev
```

## Budowanie

```bash
npm run build
```

## Publikacja

Repozytorium jest skonfigurowane do wdrażania przez GitHub Actions. W ustawieniach repozytorium wybierz **Settings → Pages → Build and deployment → Source: GitHub Actions**. Po każdym pushu do `main` workflow buduje stronę i publikuje ją na GitHub Pages.

## Aktualny etap

- Responsywny pulpit gospodarstwa.
- Mapa OpenStreetMap z rysowaniem wielokątów i prostokątów.
- Automatyczne obliczanie powierzchni narysowanych pól.
- Lokalny zapis pól i ewidencji w przeglądarce.
- Podstawowa ewidencja nawożenia, ochrony roślin, zbiorów i notatek.

## Ważne

Na tym etapie dane zapisują się w pamięci lokalnej przeglądarki urządzenia. Nie ma jeszcze synchronizacji między urządzeniami ani konta użytkownika. Następnym etapem będzie konfiguracja bazy Supabase, logowania i bezpiecznych reguł dostępu (RLS). Nie umieszczaj kluczy serwisowych ani haseł w kodzie repozytorium.