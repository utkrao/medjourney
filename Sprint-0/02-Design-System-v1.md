# MedJourney Design System v1 — "Clinical Calm"

Sprint 0 · 23 Dec 2026 · Implements PRD Part 3 §14.0 (professional-website quality bar).

> **Working name.** "MedJourney" stays a working name until the trademark check is done (Counsel Brief §8). Vaidam owns a company called "MediJourney". Until then:
> - the logo is a **wordmark placeholder only**;
> - no symbol, domain, or printed material.
>
> Everything else in this system is name-independent.

---

## 1. Brand direction

| | |
|---|---|
| **Promise** | We take care of everything except the medicine. |
| **Personality** | Calm · precise · warm · accountable. Never salesy, never clinical-cold. |
| **The look, in one line** | Deep-teal ink on warm white, generous space, one saffron accent used sparingly. It should feel like a well-run hospital's international office, not a travel deal site. |
| **What it must signal at first glance** | We're real and verified; prices are honest; a person is reachable; you are not alone abroad. |
| **What it must never look like** | Stock-photo handshakes and smiling doctors; gradients and glassmorphism; countdown timers or "only 2 left"; "No. 1 / best / world-class" claims; emoji as icons. |

## 2. Colour

All text pairs were checked for WCAG contrast, and every one passes AA (≥ 4.5:1). Saffron is **decorative only**, never used for text on white.

### 2.1 Light theme (default)

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `color.bg` | `#FAF8F4` | Page background (warm white) | — |
| `color.surface` | `#FFFFFF` | Cards, panels, inputs | — |
| `color.text` | `#17211F` | Body and headings | 15.5:1 on bg |
| `color.text-muted` | `#56625E` | Secondary text, labels | 6.0:1 on bg |
| `color.border` | `#D9D4CA` | Dividers (decorative) | — |
| `color.border-input` | `#8A938F` | Form-control borders | 3.2:1 on surface (non-text ≥ 3:1) |
| `color.primary-700` | `#0B5550` | Links, headings accent, hover | 8.2:1 on bg |
| `color.primary-600` | `#0E6B65` | Primary buttons (white text) | 6.4:1 |
| `color.primary-50` | `#E6F2F0` | Selected and info backgrounds | primary-700 on it 7.5:1 |
| `color.accent-500` | `#E39A2D` | Saffron: rules, small marks, illustration | Decorative only |
| `color.accent-700` | `#8A520C` | Accent text on `accent-50` | 5.7:1 |
| `color.accent-50` | `#FDF1E0` | Highlight backgrounds | — |
| `color.focus` | `#0E6B65` | 2px focus ring + 2px offset | — |

### 2.2 Status and confidence (always icon + text, never colour alone)

| Status | Foreground | Background | Icon | Plain-language label |
|---|---|---|---|---|
| `ESTIMATED` | `#34506E` | `#EDF1F6` | circle-dashed | Estimated |
| `REQUESTED` / `QUOTED` | `#85500B` / `#5A3B8A` | `#FCF1DF` / `#F1ECF8` | send / file-text | Pending: requested · quoted |
| `CONFIRMED` | `#1D6537` | `#E5F3EA` | circle-check | Confirmed |
| `CONFLICT` / danger | `#9E2A1E` | `#FBE9E6` | alert-triangle | Needs attention |

Every pair is ≥ 5.9:1.

| Confidence label (G-6) | Chip text shown to patients |
|---|---|
| `PROVIDER_QUOTED` | Written quote |
| `PROVIDER_INDICATIVE` | Provider's range |
| `PARTNER_RATE_CARD` | Partner rate |
| `RANGE_FROM_HISTORY` | Typical range |
| `PLATFORM_ESTIMATE` | Our estimate |
| `UNKNOWN` | Awaiting quote (excluded from totals) |

### 2.3 Dark theme

| Token | Hex | Contrast |
|---|---|---|
| `color.bg` | `#0E1413` | — |
| `color.surface` | `#151D1C` | — |
| `color.text` | `#E7EEEC` | 15.8:1 |
| `color.text-muted` | `#A0ADA9` | 7.4:1 on surface |
| `color.primary` (links, buttons with dark text) | `#5CC0B6` | 8.6:1 |
| `color.border-input` | `#6B7774` | 3.7:1 |
| Status fg/bg pairs | est `#A9C1DD/#1B2633` · req `#F0C27E/#2E2414` · quoted `#C9B4EC/#261F33` · confirmed `#8FD3A6/#16291D` · danger `#F2A196/#331A17` | all ≥ 7.9:1 |

## 3. Typography

| Script | Family [R] | Why |
|---|---|---|
| Latin, Cyrillic | **Inter** (variable, self-hosted, subset) | Highly legible UI face; wide language coverage; neutral, professional |
| Bengali | **Noto Sans Bengali** | Matches Inter's weight and texture; reliable conjuncts |
| Arabic (later) | Noto Sans Arabic | RTL; same family logic |
| Ethiopic, others (later) | Noto Sans (script) | Same family logic |

One family across scripts keeps pages consistent and fast. Bengali needs **+10–15% line height** and must never be set in all-caps styles or letter-spaced.

| Token | Size / line height (px) | Weight | Use |
|---|---|---|---|
| `type.display` | 56 / 64 (mobile 36 / 44) | 650 | Home hero only |
| `type.h1` | 40 / 48 (mobile 30 / 38) | 650 | Page titles |
| `type.h2` | 30 / 38 | 600 | Section titles |
| `type.h3` | 22 / 30 | 600 | Card titles |
| `type.h4` | 18 / 26 | 600 | Sub-sections |
| `type.body-lg` | 18 / 28 | 400 | Lead paragraphs |
| `type.body` | 16 / 24 | 400 | Default |
| `type.small` | 14 / 20 | 400/500 | Meta, table cells |
| `type.caption` | 12 / 16 | 500 | Chips, labels (never below 12) |
| `type.figure` | tabular numerals (`font-variant-numeric: tabular-nums`) | — | All prices and dates |

## 4. Space, shape, depth, motion

| Token group | Values |
|---|---|
| Spacing (4-pt) | 0, 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 |
| Layout | Max content width 1200 px; 12-column grid, 24 px gutters; 16 px side gutters on mobile |
| Radius | `sm` 6 · `md` 10 · `lg` 16 · `pill` 999 |
| Elevation | `1` 0 1px 2px rgba(23,33,31,.06) · `2` 0 4px 12px rgba(23,33,31,.08) · `3` 0 12px 32px rgba(23,33,31,.12) |
| Motion | 120 ms (hover), 200 ms (open/close), 320 ms (page/plan reveal); ease `cubic-bezier(.2,.7,.2,1)`; everything off under `prefers-reduced-motion` |
| Touch targets | ≥ 44 × 44 px |

## 5. Iconography and imagery

- **Icons:** Lucide (open-source, ISC licence) [VERIFY licence at adoption]. Stroke 1.75, 20/24 px, `currentColor`. Icon-only buttons need `aria-label`.
- **Photography:** real hub-city and partner photography only, with written permission. People shown as patients and families, never as "doctors" posing. Warm, natural light; no staged handshakes.
- **Illustration:** simple line diagrams (journey steps, maps) in primary + saffron. No 3D blobs, gradients or mascots.
- **Maps:** static, desaturated, with route lines in primary.

## 6. Components v1 (each with every state: default, hover, focus, active, disabled, loading, error, empty)

| Component | Notes |
|---|---|
| Button | Primary (primary-600), secondary (outline), ghost, danger; 44 px min height |
| Text input, select, textarea | Visible label above; helper and error text below; never placeholder-as-label |
| Country / airport combobox | Search by name in English and Bengali; flags are optional and decorative |
| Date-window picker | Exact / window / not sure yet |
| Traveller stepper | Patient + attendants; mobility toggles |
| **Status chip** | Icon + label + colour (§2.2) |
| **Confidence chip** | Plain-language label (§2.2) with a tooltip "How we know this" |
| **Option card** | Hospital, accreditation (verified date), dates, total excluding hospital, hospital range, chips, "View plan" |
| **Timeline item** | Day, title, provider, status chip, "Why this?", warning row |
| Cost table | Component · range · confidence · paid to; tabular figures; totals row; "excluded" note |
| **Progress stages** | Planner's staged progress: checklist with live step, cancel |
| Banner | Conflict (danger), warning (accent), info (primary-50) |
| **Emergency panel** | Fixed-access sheet: hotline, hospital, ambulance, embassy |
| Chat panel | Planner chat; refusal and emergency message styles |
| Navigation, footer | Footer always shows grievance officer, privacy, terms |
| Modal / drawer, toast, skeleton, empty state | Standard patterns |

## 7. Voice and tone

| Do | Don't |
|---|---|
| "Your hospital decides when it's safe to fly. We'll book your return once they confirm." | "You'll be ready to fly in 10 days!" |
| "Estimated: we'll confirm this price before you pay." | "Unbeatable prices!" |
| "We couldn't find a verified hospital for this yet. We'll reply by email within 2 business days." | "Oops! Something went wrong 😅" |
| "Accredited by JCI, verified on 12 Feb 2027." | "India's best hospitals." |

Write at reading grade ≤ 8, using short sentences, active voice and second person. Format dates like 12 Feb 2027 and money like US$1,240 or ৳1,48,800.

## 8. Website sitemap and homepage copy (draft, English)

**Sitemap:** Home · Plan my journey · Treatments · Destinations (Kolkata, Mumbai) · Hospitals · Pricing · How it works · Trust & safety · Country guides · About · Help · Contact · Legal.

**Homepage (draft copy):**
- **Hero H1:** Treatment in India, without the uncertainty.
- **Sub:** We take care of everything except the medicine: flights, visa support, your stay, every conversation with the hospital, and care after you go home. See your whole journey and its real cost before you commit.
- **Planner start:** *From* [country] · *Treatment* [procedure / not sure] · *Who's travelling* [patient + attendants] · *When* [month / not sure] → **Plan my journey**. Below it: "Free. No sign-up needed. A person is one tap away."
- **How it works:** 1 Plan in minutes → 2 We get written hospital estimates → 3 One quote for everything → 4 We book and look after you → 5 Care continues at home.
- **Responsibility promise:** two columns, *Your hospital is responsible for* vs *We are responsible for* (Plan v2 §2.2).
- **Honest pricing:** Free consultation · Journey Essential from [US$ PRICE] · Journey Complete from [US$ PRICE]. "Hospital bills are paid to the hospital directly. Our margins are shown on every line."
- **Verification:** "Every hospital we list is checked at the source. Here's how."
- **Footer:** grievance officer, privacy, terms, refund policy.

## 9. Tokens (for engineers)

```json
{
  "color": {
    "light": {"bg":"#FAF8F4","surface":"#FFFFFF","text":"#17211F","textMuted":"#56625E","border":"#D9D4CA","borderInput":"#8A938F",
              "primary700":"#0B5550","primary600":"#0E6B65","primary50":"#E6F2F0","accent500":"#E39A2D","accent700":"#8A520C","accent50":"#FDF1E0",
              "status":{"estimated":["#34506E","#EDF1F6"],"requested":["#85500B","#FCF1DF"],"quoted":["#5A3B8A","#F1ECF8"],"confirmed":["#1D6537","#E5F3EA"],"danger":["#9E2A1E","#FBE9E6"]}},
    "dark":  {"bg":"#0E1413","surface":"#151D1C","text":"#E7EEEC","textMuted":"#A0ADA9","borderInput":"#6B7774","primary":"#5CC0B6",
              "status":{"estimated":["#A9C1DD","#1B2633"],"requested":["#F0C27E","#2E2414"],"quoted":["#C9B4EC","#261F33"],"confirmed":["#8FD3A6","#16291D"],"danger":["#F2A196","#331A17"]}}
  },
  "font": {"latin":"Inter","bengali":"Noto Sans Bengali","arabic":"Noto Sans Arabic"},
  "type": {"display":[56,64,650],"h1":[40,48,650],"h2":[30,38,600],"h3":[22,30,600],"h4":[18,26,600],"bodyLg":[18,28,400],"body":[16,24,400],"small":[14,20,400],"caption":[12,16,500]},
  "space": [0,4,8,12,16,24,32,48,64,96,128],
  "radius": {"sm":6,"md":10,"lg":16,"pill":999},
  "shadow": {"1":"0 1px 2px rgba(23,33,31,.06)","2":"0 4px 12px rgba(23,33,31,.08)","3":"0 12px 32px rgba(23,33,31,.12)"},
  "motion": {"fast":120,"base":200,"slow":320,"ease":"cubic-bezier(.2,.7,.2,1)"}
}
```

**Next (designer, once hired):** validate the direction with 5 users per flow; produce the Figma library from these tokens; finalise the logo after the name is cleared; commission permitted photography.
