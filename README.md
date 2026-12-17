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
4. Primijenite Supabase migraciju i postavite varijable iz `.env.example` u **Environment Variables** za okruženje **Production**. GitHub push na produkcijsku granu pokreće novi Vercel deploy ako je repozitorij povezan s projektom. Vercel Web Analytics i Speed Insights ostavite isključene kako bi izjava o privatnosti odgovarala radu stranice.

Vercelov besplatni paket Hobby predviđen je za osobnu nekomercijalnu upotrebu. [Dokumentacija za Next.js na Vercelu](https://vercel.com/docs/frameworks/full-stack/nextjs) · [Vercelovi uvjeti korištenja paketa Hobby](https://vercel.com/docs/plans/hobby)

## WhatsApp Cloud API

Za lokalni rad webhooka kopirajte `.env.example` u `.env.local` i unesite stvarne vrijednosti. Varijable ostaju na serveru. Početna stranica i produkcijski build rade i bez tih vrijednosti.

| Varijabla | Vrijednost |
| --- | --- |
| `WHATSAPP_VERIFY_TOKEN` | Nasumičan niz koji sami odaberete i unesete i u polje **Verify token** u Meti. |
| `WHATSAPP_ACCESS_TOKEN` | Rezervni Metin token s dopuštenjem `whatsapp_business_messaging` kad klijent nema `tenants.whatsapp_access_token`. |
| `WHATSAPP_APP_SECRET` | Tajni ključ Meta aplikacije iz **App settings → Basic**, koji služi za provjeru potpisa dolaznih dojava. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | URL Supabase projekta i serverski ključ `service_role`. |
| `QSTASH_URL`, `QSTASH_TOKEN` | URL i token za zakazivanje. Standardni URL je `https://qstash.upstash.io`. |
| `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` | Trenutni i sljedeći ključ za provjeru QStash potpisa. |
| `OPENAI_API_KEY` | Serverski OpenAI API ključ za `gpt-4o-mini`. |

Na postojećem projektu Klik do weba, koji već ima tablice `tenants`, `conversations` i `messages`, u Supabase SQL Editoru pokrenite cijelu [migraciju za postojeću shemu](supabase/migrations/20261216000000_whatsapp_existing_schema.sql). Za praznu bazu primijenite [početnu migraciju](supabase/migrations/20261215000000_whatsapp_replies.sql) pa migraciju za postojeću shemu.

U tablici `tenants` provjerite da je zapis za poslovni broj aktivan i da `whatsapp_phone_number_id` odgovara Metinu `phone_number_id`. `system_prompt` i `knowledge_base` daju kontekst odgovoru, a `ai_delay_seconds` određuje odgodu po klijentu, sa zadanih 300 sekundi.

U WhatsApp postavkama Meta aplikacije postavite **Callback URL** na `https://www.klikdoweba.eu/api/webhooks/whatsapp`. Unesite `WHATSAPP_VERIFY_TOKEN` u **Verify token** i pretplatite se na `messages`. Za brojeve s uključenim Coexistenceom pretplatite se i na `smb_message_echoes` kako bi se odgovori s mobitela upisivali u razgovor. [Verifikacija Metina webhooka](https://developers.facebook.com/docs/graph-api/webhooks/getting-started) · [Dojave Coexistencea](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/smb_message_echoes)

Webhook potvrđuje svaki Meta `POST` s HTTP `200`. Potpisani QStash zadatak stiže na `https://www.klikdoweba.eu/api/jobs/check-reply`. Provjerava stanje razgovora prije generiranja i neposredno prije slanja. Zaustavlja se ako je AI pauziran, kupac je poslao noviju poruku ili je odgovor već poslan. QStash dobiva HTTP `503` za pogreške obrade. Kada ishod slanja nije poznat, zapis rezervacije ostaje u bazi kako ponovljeni zadatak ne bi poslao drugi odgovor. [QStash provjera potpisa](https://upstash.com/docs/qstash/howto/signature)

## Telnyx WhatsApp Coexistence

| Varijabla | Vrijednost |
| --- | --- |
| `TELNYX_API_KEY` | Aktivira slanje kroz Telnyx. Prazna vrijednost ostavlja Meta Graph API kao pružatelja slanja. |
| `TELNYX_PUBLIC_KEY` | Javni ključ za potpis webhooka, u Base64 formatu iz Telnyx Portala. |
| `TELNYX_MESSAGING_PROFILE_ID` | ID Telnyx profila za slanje s broja koji nije na Telnyx mreži. |
| `TEST_WHITELIST_PHONE` | Broj koji smije primiti AI odgovor tijekom testiranja. Uspoređuju se znamenke, pa su `+` i razmaci dopušteni. |

Na **Messaging Profile** dodijeljenom WhatsApp broju postavite webhook na `https://www.klikdoweba.eu/api/webhooks/telnyx`. Taj profil isporučuje dolazne poruke i Coexistence odjeke iz WhatsApp Business aplikacije. U `tenants.whatsapp_phone_number_id` upišite znamenke Telnyx WhatsApp poslovnog broja, primjerice `385998439311`, kako bi ga postojeći Supabase RPC mogao pronaći. [Coexistence webhookovi](https://developers.telnyx.com/docs/messaging/whatsapp/coexistence/webhooks)

Kad postavite `TEST_WHITELIST_PHONE`, Meta i Telnyx webhookovi zapisuju dolazne poruke kupaca samo s tog broja. QStash provjerava isti broj prije poziva OpenAI-ju, uključujući ranije zakazane zadatke. Telnyx webhook bilježi vrstu i smjer događaja nakon provjere potpisa. [Telnyx provjera potpisa](https://developers.telnyx.com/docs/development/api-fundamentals/webhooks/receiving-webhooks)

## Slika u uvodnoj sekciji

Ilustracija je izrađena ugrađenim alatom ImageGen. Datoteke [manje slike](public/primjer-web-stranice-mali.webp), [veće slike](public/primjer-web-stranice.webp) i [slike za dijeljenje](public/klik-do-weba-og.jpg) pohranjene su u mapi `public`.

<details>
<summary>Izvorna uputa za generiranje slike</summary>

> Use case: product-mockup. Make one photorealistic editorial hero image for a Croatian independent web studio landing page. Near-square landscape composition (about 5:4). A slim high-end dark midnight graphite laptop, open, on a matte deep cobalt blue rectangular studio plinth in an immersive blue architectural studio. Exceptional modern design magazine product photography, highly realistic materials. Arrange the laptop to fill the center about 74% of the image with the entire computer in frame, resting on the plinth. Camera at a slightly elevated frontal three-quarter angle from the left with minimal perspective distortion, straight geometry. The laptop display shows a remarkably polished light off-white editorial website mockup, a photo of a minimalist pale concrete Mediterranean coastal house and dark blue Adriatic sea on the right, and restrained simple navy abstract line blocks at left to suggest UI typography; no legible letters, no pseudo-text, no logos, no watermark. A tiny electric blue rectangle within the display suggests one primary button. Background deep royal blue with a single lighter blue architectural wall plane from the right and naturally directional cool light, soft realistic shadow. Moody ink blue at the edges but the laptop and image clearly readable. The lighting should come from studio photography, not a digitally applied obvious gradient. Sophisticated, timeless, tactile, clean, simple, modern. No plants, no human subjects, no extra devices, no loose elements, no floating component cards, no line overlays, no graphic decorations. This is a standalone image for a website with its actual heading already outside of the frame.

</details>
