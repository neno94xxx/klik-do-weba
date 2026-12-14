# Klik do weba

Jednostranična web-stranica za samostalni projekt Nedjeljka Miloslavića. Izrađena je uz Next.js, TypeScript, Tailwind CSS i Lucide. Next.js App Router poslužuje stranicu i serversku rutu za WhatsApp Cloud API webhook.

## Lokalno pokretanje

Potreban je Node.js 24 i npm. U korijenu projekta pokrenite:

```bash
npm ci
npm run dev
```

Otvorite [http://localhost:3000](http://localhost:3000). `npm run typecheck` provjerava TypeScript. Za lokalni pregled produkcijske verzije pokrenite `npm run build` pa `npm start`.

## Objava na Vercelu

1. Pošaljite sadržaj projekta u Git repozitorij i u Vercelu odaberite **Add New → Project** pa uvezite repozitorij.
2. Odaberite **Next.js** kao **Framework Preset** i zadržite zadane postavke za build i izlaznu mapu, kako bi Vercel objavio API rutu kao funkciju.
3. Vercelova varijabla `VERCEL_PROJECT_PRODUCTION_URL` služi za kanonski URL i Open Graph. Ako želite izričito odrediti javnu adresu, postavite `SITE_URL` na puni HTTPS URL.
4. U **Environment Variables** postavite WhatsApp varijable iz sljedećeg odjeljka za okruženje **Production**, pa odaberite **Deploy**. Vercel Web Analytics i Speed Insights ostavite isključene kako bi izjava o privatnosti odgovarala radu stranice.

Vercelov besplatni paket Hobby predviđen je za osobnu nekomercijalnu upotrebu. [Dokumentacija za Next.js na Vercelu](https://vercel.com/docs/frameworks/full-stack/nextjs) · [Vercelovi uvjeti korištenja paketa Hobby](https://vercel.com/docs/plans/hobby)

## WhatsApp Cloud API

Za lokalni rad webhooka kopirajte `.env.example` u `.env.local` i unesite stvarne vrijednosti. Varijable ostaju na serveru. Početna stranica i produkcijski build rade i bez tih vrijednosti.

| Varijabla | Vrijednost |
| --- | --- |
| `WHATSAPP_VERIFY_TOKEN` | Nasumičan niz koji sami odaberete i unesete i u polje **Verify token** u Meti. |
| `WHATSAPP_ACCESS_TOKEN` | Metin pristupni token s dopuštenjem `whatsapp_business_messaging` za slanje poruka. |
| `WHATSAPP_PHONE_NUMBER_ID` | Metin **Phone number ID** koji pripada WhatsApp poslovnom broju. |
| `WHATSAPP_APP_SECRET` | Tajni ključ Meta aplikacije iz **App settings → Basic**, koji služi za provjeru potpisa dolaznih dojava. |

U WhatsApp postavkama Meta aplikacije postavite **Callback URL** na `https://vasa-domena.example/api/webhooks/whatsapp` uz svoju produkcijsku domenu. Unesite isti **Verify token** kao u `WHATSAPP_VERIFY_TOKEN` i pretplatite se na polje `messages`. Pošaljite tekstualnu poruku na poslovni broj da provjerite automatski testni odgovor. [Metina dokumentacija za verifikaciju i potpis webhooka](https://developers.facebook.com/docs/graph-api/webhooks/getting-started)

Webhook obrađuje prvu poruku iz prve promjene prvog unosa (`entry[0].changes[0]`). Svaki `POST` dobiva odgovor `200`, uključujući nevaljane dojave i pogreške pri slanju. Webhook bilježi pogreške bez tokena, brojeva pošiljatelja i sadržaja poruka.

## Slika u uvodnoj sekciji

Ilustracija je izrađena ugrađenim alatom ImageGen. Datoteke [manje slike](public/primjer-web-stranice-mali.webp), [veće slike](public/primjer-web-stranice.webp) i [slike za dijeljenje](public/klik-do-weba-og.jpg) pohranjene su u mapi `public`.

<details>
<summary>Izvorna uputa za generiranje slike</summary>

> Use case: product-mockup. Make one photorealistic editorial hero image for a Croatian independent web studio landing page. Near-square landscape composition (about 5:4). A slim high-end dark midnight graphite laptop, open, on a matte deep cobalt blue rectangular studio plinth in an immersive blue architectural studio. Exceptional modern design magazine product photography, highly realistic materials. Arrange the laptop to fill the center about 74% of the image with the entire computer in frame, resting on the plinth. Camera at a slightly elevated frontal three-quarter angle from the left with minimal perspective distortion, straight geometry. The laptop display shows a remarkably polished light off-white editorial website mockup, a photo of a minimalist pale concrete Mediterranean coastal house and dark blue Adriatic sea on the right, and restrained simple navy abstract line blocks at left to suggest UI typography; no legible letters, no pseudo-text, no logos, no watermark. A tiny electric blue rectangle within the display suggests one primary button. Background deep royal blue with a single lighter blue architectural wall plane from the right and naturally directional cool light, soft realistic shadow. Moody ink blue at the edges but the laptop and image clearly readable. The lighting should come from studio photography, not a digitally applied obvious gradient. Sophisticated, timeless, tactile, clean, simple, modern. No plants, no human subjects, no extra devices, no loose elements, no floating component cards, no line overlays, no graphic decorations. This is a standalone image for a website with its actual heading already outside of the frame.

</details>
