# Klik do weba

Statična jednostranična web-stranica za samostalni projekt Nedjeljka Miloslavića. Izrađena je uz Next.js, TypeScript, Tailwind CSS i Lucide. Slike i font poslužuju se iz samog projekta, a kontaktne poveznice koriste e-poštu, telefon i Facebook.

## Lokalno pokretanje

Potreban je Node.js 24 i npm. U korijenu projekta pokrenite:

```bash
npm ci
npm run dev
```

Otvorite [http://localhost:3000](http://localhost:3000). `npm run typecheck` provjerava TypeScript, a `npm run build` izrađuje produkcijsku verziju u mapi `out`. Za lokalni pregled gotovog izvoza pokrenite `npx --yes serve out` nakon builda.

## Objava na Vercelu

1. Pošaljite sadržaj projekta u Git repozitorij i u Vercelu odaberite **Add New → Project** pa uvezite repozitorij.
2. Ostavite **Framework Preset** na **Next.js**, korijensku mapu na korijenu projekta i zadržite zadane postavke za build i izlaznu mapu. Projekt je konfiguriran za statički izvoz.
3. Vercelova varijabla `VERCEL_PROJECT_PRODUCTION_URL` služi za kanonski URL i Open Graph. Ako želite izričito odrediti javnu adresu, postavite `SITE_URL` na puni HTTPS URL i ponovno pokrenite build. Ta je postavka korisna i ako mapu `out` objavljujete na drugom statičkom hostingu.
4. Odaberite **Deploy**. Vercel Web Analytics i Speed Insights ostavite isključene kako bi izjava o privatnosti odgovarala radu stranice.

Projektu za rad nisu potrebni API ključevi ni plaćene integracije. Vercelov besplatni paket Hobby predviđen je za osobnu nekomercijalnu upotrebu. [Dokumentacija za Next.js na Vercelu](https://vercel.com/docs/frameworks/full-stack/nextjs) · [Vercelovi uvjeti korištenja paketa Hobby](https://vercel.com/docs/plans/hobby)

## Slika u uvodnoj sekciji

Ilustracija je izrađena ugrađenim alatom ImageGen. Datoteke [manje slike](public/primjer-web-stranice-mali.webp), [veće slike](public/primjer-web-stranice.webp) i [slike za dijeljenje](public/klik-do-weba-og.jpg) pohranjene su u mapi `public`.

<details>
<summary>Izvorna uputa za generiranje slike</summary>

> Use case: product-mockup. Make one photorealistic editorial hero image for a Croatian independent web studio landing page. Near-square landscape composition (about 5:4). A slim high-end dark midnight graphite laptop, open, on a matte deep cobalt blue rectangular studio plinth in an immersive blue architectural studio. Exceptional modern design magazine product photography, highly realistic materials. Arrange the laptop to fill the center about 74% of the image with the entire computer in frame, resting on the plinth. Camera at a slightly elevated frontal three-quarter angle from the left with minimal perspective distortion, straight geometry. The laptop display shows a remarkably polished light off-white editorial website mockup, a photo of a minimalist pale concrete Mediterranean coastal house and dark blue Adriatic sea on the right, and restrained simple navy abstract line blocks at left to suggest UI typography; no legible letters, no pseudo-text, no logos, no watermark. A tiny electric blue rectangle within the display suggests one primary button. Background deep royal blue with a single lighter blue architectural wall plane from the right and naturally directional cool light, soft realistic shadow. Moody ink blue at the edges but the laptop and image clearly readable. The lighting should come from studio photography, not a digitally applied obvious gradient. Sophisticated, timeless, tactile, clean, simple, modern. No plants, no human subjects, no extra devices, no loose elements, no floating component cards, no line overlays, no graphic decorations. This is a standalone image for a website with its actual heading already outside of the frame.

</details>
