# ZimonAI content and localisation rules

These rules are part of the website implementation, not optional writing advice.

## Truth before volume

- Add operational detail only when it is supported by ZimonAI's real service scope.
- Never create client counts, testimonials, cases, credentials, partners, team members, office photos, addresses or business registrations.
- Do not use a fictional supplier, client or case as homepage proof or visual decoration. A demonstration may be used only when the owner explicitly requests it and it remains unmistakably labelled as a demonstration.
- A real case may be published only after the owner supplies it, approves publication and defines what may be disclosed.
- Registration details may be published only from a supplied, verified source. A complete licence image may be published only after the owner explicitly approves full public display; the current ZimonAI licence has that approval.
- The full unified social credit code may be published only after explicit owner approval. The current code and footer placement have that approval.
- A registered address may be described as a reception address only after the owner explicitly confirms that use. The current Shenzhen address has that approval.
- Office address and photographs are published only through `src/brand-profile.mjs` after the owner supplies and approves them. Address approval does not automatically approve photographs.
- Public contact methods are published only through `src/brand-profile.mjs`. WhatsApp uses the owner-approved Taiwan number and must link to the corresponding `wa.me` address.

## Information density

Every commercial page should answer concrete buyer questions: who the service is for, what the buyer sends, what is checked, what the buyer receives, how long it takes, what it costs and where the conclusion stops. Large headlines and interaction cannot substitute for these answers.

## Approved category and service architecture

- Public positioning is limited to chargers, power adapters, power banks, GaN fast chargers and their upstream components.
- Use `shared/service-facts.mjs` for the public names, prices, limits and timing, and `src/positioning-copy.mjs` for scope. Only T2 includes T1. T3–T6 are separately quoted assignments; their IDs imply no inherited work. Confirm the scope in writing.
- Every tier must visibly state what it excludes and whether supplier consent is required.
- Review suppliers already identified by the buyer. Do not offer supplier sourcing, referrals, product quality inspection, product certification or bank verification of account ownership. Distinguish an agreed evidence review from a guarantee of safety, quality or delivery.
- Taipei and Shenzhen are the operating bases. Do not publish a fixed list of serviceable cities or imply that all work is limited to South China.

## Chinese is independently written

- Traditional and Simplified Chinese are separate editorial versions, not character conversions of one another.
- Do not inherit Chinese content objects across locales and do not use `replaceAll`, machine translation or browser translation to produce publishable copy.
- Preserve meaning and commercial facts, but rewrite sentence order, rhythm and terminology for the target reader.
- Interface labels must also be localised; do not leave English labels inside Chinese layouts unless the term is a proper name or recognised technical standard.

## Chinese typography

- CJK pages use language-specific font stacks, tighter title scale, larger paragraph line-height and a shorter reading measure.
- Public interface text has a 12px minimum. Section eyebrows and field labels use the shared 13–14px type tokens; the evidence aesthetic must come from typeface, weight and rules, not unreadably small text.
- Do not use negative tracking on Chinese headings.
- Use `text-autospace`, strict line breaking and natural word breaking where supported.
- Build Chinese pages through the shared semantic line-break protector. It combines browser phrase analysis with neutral inline spans around recognised words, approved compound terms, model names and ordinals; the visible and copyable text must remain unchanged.
- Maintain Traditional and Simplified Chinese protection terms independently in `src/cjk-linebreak.mjs`. Add a term there when a new service, technical or regulatory phrase must never split.
- Important headlines may define short punctuation-aware semantic phrases, but each phrase must still fit the narrowest supported viewport. Do not replace this mechanism with mass `<br>`, non-breaking spaces or global `word-break: keep-all`.
- Before release, run the reusable Playwright browser matrix in `scripts/cjk-browser-check.playwright.js` against both Chinese locales at 320, 360, 375, 390, 430, 768, 1024, 1280 and 1440px.
- Avoid single-character orphan lines in final visual review.

`npm run check` enforces the structural parts of this policy. A human language review is still required because natural writing cannot be guaranteed by code alone.

## Knowledge desk publishing

- Knowledge articles answer a real pre-purchase question within Chinese supplier verification, chargers, power adapters, power banks, GaN products or their relevant documentation.
- Every article begins with a self-contained reader overview, then separates official-source facts, practical interpretation and evidence limitations. The overview must let a reader understand the complete issue without reading the headline or body: what the document, record or event is, the decisive facts, the central limitation, the buyer or industry consequence and a useful ZIMONAI editorial interpretation.
- A knowledge overview is not a binary-answer field. Do not begin it—or any sentence within it—with “No,” “Yes,” “It depends,” “Not necessarily,” “不能,” “可以,” “不一定” or equivalent verdict wording. Preserve necessary evidence boundaries in natural prose instead of stacking negative claims or disclaimers.
- Do not substitute formula compliance for editorial quality. Length, sentence-count and phrase checks are release gates, but the reviewer must still read all three locale versions and confirm that each one is accurate, complete, natural and genuinely useful on its own.
- Current-affairs articles are a different editorial format: the opening is a real news summary, not a buyer-verification verdict. Tell readers what happened and why it matters before adding ZIMONAI's supply-chain or buyer interpretation.
- The business objective of current affairs is qualified organic traffic and brand exposure through useful reporting. Do not force a sales message into the headline, opening or every section; strong, readable reporting is itself the marketing.
- Current-affairs headlines and descriptions must be specific, timely and inviting without clickbait. The body follows a news rhythm—confirmed event, context, significance, implications, what to watch and what remains unknown—instead of repeating “what this proves” throughout.
- Prefer primary sources: regulators, statutory registries, standards bodies and certification owners. Commercial summaries may help locate a source, but do not become the factual foundation when the original is available.
- Traditional Chinese, Simplified Chinese and English are three editorial versions. Technical names and legal meanings must remain consistent, while sentence structure and terminology are rewritten for each readership.
- Editorial photographs must have a traceable commercial-use licence, be stored locally and be recorded in `THIRD_PARTY_ASSETS.md`. They must never be presented as ZimonAI case evidence, client work, personnel or facilities.
- Current-affairs imagery must be directly related to the reported subject whenever rights-cleared event-specific material exists. Prefer a traceable official press-kit image or a licensed real photograph over a generic category image; unclear rights, AI generation or a misleading look-alike are publication blockers.
- Every article ends with the shared, visible locale-specific ZIMONAI／智蒙灣科技 editorial credit. Do not omit it or invent a personal author identity.
- A scheduled article is not published when its sources, image licence, translated meaning, build checks or production deployment cannot be verified.
