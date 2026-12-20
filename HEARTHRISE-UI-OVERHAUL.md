# HEARTHRISE — COMPREHENSIVE UI/UX OVERHAUL
## Art Direction, Interface Architecture & Player Experience

You are undertaking a comprehensive redesign of Hearthrise's user interface and
user experience. Approach this with the combined expertise of a senior MMORPG
art director, game UX designer, interaction designer, and frontend architect.

This is a major development initiative. Treat it with the same depth,
intentionality, and attention to detail as the underlying gameplay systems.

I am explicitly granting you creative freedom to reconsider existing interface
architecture, layouts, navigation, presentation, and interaction patterns.

However, I have one overriding concern: I do not want Hearthrise to look like
a generic AI-generated video game or web application.

I want an interface that feels handcrafted, distinctive, immersive, mature,
and professionally designed. I want evidence of artistic judgment throughout
the product.

Do not begin by making incremental cosmetic changes. Understand the entire
product, establish a cohesive vision, and design toward that vision.

---

# 1. UNDERSTAND THE PRODUCT AND ITS PLAYERS

Before proposing solutions, develop a comprehensive understanding of
Hearthrise as a game.

Hearthrise is a persistent, multiplayer, idle MMORPG featuring:

- Long-term and effectively unlimited character progression.
- Automated hunting and combat.
- Solo and coordinated four-player gameplay.
- Multiple simultaneously controlled characters.
- Equipment optimization and character specialization.
- Crafting, gathering, and professions.
- A persistent player-driven economy.
- Social interaction, guilds, and community.
- Extensive statistical analysis and optimization.
- Active and passive gameplay throughout the day.

Players may spend thousands of hours interacting with these interfaces.

Understand the different ways players engage with Hearthrise:

- A new player discovering the game.
- A casual player checking their progress.
- An experienced player optimizing hunting efficiency.
- A player managing four characters simultaneously.
- A player actively watching combat.
- A player comparing equipment and planning upgrades.
- A player managing crafting and economic activities.
- A player returning after several hours offline.

These experiences have different interface requirements.

Audit the existing application comprehensively. Explore the actual codebase,
existing components, assets, navigation, gameplay systems, and interaction
patterns. Use the running application and browser inspection tools wherever
available.

Do not limit your understanding to the screenshots provided.

Document the existing problems, their underlying causes, and their impact on
the player experience before proposing the redesign.

---

# 2. ESTABLISH A DISTINCTIVE ARTISTIC IDENTITY

Hearthrise needs a recognizable visual identity that extends beyond its logo,
color palette, and world artwork.

The desired artistic direction is REFINED CLASSIC FANTASY.

The game should communicate a sense of craftsmanship, history, permanence,
adventure, and character.

Explore visual treatments involving:

- Blackened and forged steel.
- Aged brass and restrained gold.
- Subtle material textures.
- Recessed and raised surfaces.
- Handcrafted pixel-art iconography.
- Distinctive window frames and structural details.
- Carefully considered typography.
- Restrained medieval ornamentation.
- Physical depth through deliberate lighting and shading.
- Original motifs connected to Hearthrise's world and identity.

These are artistic possibilities, not a checklist of decorations that must
appear on every interface.

Exercise restraint.

The interface should complement the existing pixel-art world and feel like
it belongs within the same artistic universe.

Establish a visual language that is recognizable, repeatable, scalable,
and capable of supporting years of additional content.

Consider what would make someone recognize a screenshot as Hearthrise even
if the game name and logo were removed.

---

# 3. ACTIVELY REJECT GENERIC AI-GENERATED DESIGN

This section is particularly important.

Do not default to common AI-generated frontend conventions simply because
they are convenient, familiar, or technically straightforward.

Actively challenge the use of:

- Rounded rectangular cards for every piece of information.
- Cards nested within cards.
- Excessive pill-shaped buttons, filters, and badges.
- Generic SaaS dashboard layouts.
- Large amounts of unnecessary whitespace.
- Oversized typography and decorative headings.
- Excessive gradients, glows, shadows, and transparency.
- Glassmorphism and trend-driven web aesthetics.
- Excessive gold borders and fantasy ornamentation.
- Generic SVG icon libraries replacing meaningful game artwork.
- Repetitive grids of equally weighted content.
- Decorative numbering and meaningless visual indicators.
- Unnecessary subtitles, descriptions, and introductory paragraphs.
- Excessive instructional text permanently occupying screen space.
- Identical compositions across unrelated gameplay systems.
- Excessive animations and distracting microinteractions.
- Arbitrary separators, outlines, and containers.
- Interfaces that resemble administrative configuration software.

These guidelines require judgment. Individual techniques may be appropriate
when they genuinely serve the experience.

Do not overcorrect by producing an excessively minimal, sterile, flat,
or characterless interface.

Classic MMORPG interfaces can be dense, detailed, tactile, and ornamental
while remaining highly functional.

The objective is intentional craftsmanship.

Every visible element should contribute to usability, artistic identity,
immersion, communication, or player enjoyment.

---

# 4. DESIGN AROUND GAMEPLAY AND PLAYER INTENT

Fundamentally reconsider how players interact with every major system.

Before designing an interface, establish:

- Why the player opened it.
- What they are trying to accomplish.
- What information they need immediately.
- What information they need occasionally.
- Which actions they perform repeatedly.
- Which decisions require careful consideration.
- What other information they may need simultaneously.
- How frequently they interact with this system.
- What emotional experience the system should create.
- How the experience changes throughout progression.

Design each interface around its specific gameplay purpose.

For example:

INVENTORY
Should communicate ownership, equipment, discovery, organization, and
character improvement. Support efficient comparison, equipping, sorting,
filtering, and management.

TALENTS
Should communicate growth, specialization, meaningful decisions, future
possibilities, and anticipation of upcoming unlocks.

CRAFTING
Should communicate production, materials, resource investment, efficiency,
and the satisfaction of creating something useful.

BESTIARY
Should communicate exploration, discovery, collection, mastery, and
long-term accomplishment.

MARKET
Should support efficient discovery, valuation, comparison, purchasing,
selling, and economic decision-making.

CHARACTER
Should communicate identity, accomplishments, strengths, weaknesses,
equipment, and long-term development.

HUNTING
Should preserve the visual importance of the game world while providing
accessible information about combat, performance, resources, party members,
and automation.

These examples describe intended experiences. You have creative freedom
to determine the most effective presentation.

Maintain a cohesive visual identity across systems while allowing each
system to have an appropriate and distinctive composition.

Consistency does not require uniformity.

Never allow the underlying database structure, API structure, or existing
component hierarchy to dictate the player-facing experience.

---

# 5. PRESERVE DEPTH, COMPLEXITY, AND INFORMATION DENSITY

Hearthrise is designed for players who enjoy optimization, meaningful
statistics, progression, and complex interconnected systems.

Do not confuse simplicity with usability.

A well-designed information-dense interface is preferable to a spacious
interface that requires unnecessary navigation.

Preserve access to meaningful information and advanced functionality.

Prioritize:

- Readability.
- Scanability.
- Spatial memory.
- Predictable interactions.
- Efficient workflows.
- Appropriate information density.
- Meaningful visual hierarchy.
- Consistent numerical formatting.
- Fast comparisons.
- Long-session visual comfort.
- Keyboard and mouse efficiency.
- Appropriate customization.
- Accessibility and legibility.

Use progressive disclosure intelligently.

Frequently accessed information should remain readily available.
Advanced configuration and infrequently used information can be presented
contextually.

Evaluate the number of interactions required to complete common tasks
before and after the redesign.

Do not introduce additional clicks, scrolling, navigation, or modal windows
without a meaningful improvement to the overall experience.

Pay particular attention to:

- Party management.
- Character switching.
- Equipment comparison.
- Hunting statistics.
- Resource monitoring.
- Combat configuration.
- Inventory management.
- Crafting quantities.
- Progression planning.

Consider the cumulative friction of actions performed hundreds or thousands
of times throughout a player's lifetime.

---

# 6. INCORPORATE BESPOKE ARTWORK AND GAME-SPECIFIC ASSETS

Treat interface artwork as a first-class part of Hearthrise's art direction.

Perform a comprehensive inventory of the existing graphical assets.

Identify opportunities to incorporate:

- Existing item sprites.
- Character sprites and appearances.
- Ability and spell artwork.
- Creature artwork.
- Profession-specific imagery.
- Environmental artwork.
- Existing Hearthrise symbols and motifs.

Identify opportunities for additional custom interface assets, including:

- Window frames and corners.
- Navigation icons.
- Equipment slots.
- Ability frames.
- Resource indicators.
- Profession emblems.
- Progression indicators.
- Decorative dividers.
- Background illustrations.
- Buttons and interactive controls.
- Character presentation elements.
- Unique system-specific visual elements.

Where bespoke artwork would materially improve an interface, explicitly
identify the requirement.

Produce an asset specification containing:

- Asset name and purpose.
- Intended dimensions.
- Artistic direction.
- Required visual states.
- Transparency requirements.
- Scaling or nine-slice requirements.
- Recommended production method.
- Priority and expected visual impact.

Use available asset-generation tools where appropriate.

If the necessary artwork cannot currently be produced, create clearly
identified placeholders and document the remaining artistic requirements.

Do not silently substitute generic icons, Unicode symbols, emojis, or
basic CSS shapes and consider the artistic requirement fulfilled.

Avoid creating elaborate CSS imitations of artwork when an actual
handcrafted asset would produce a substantially better result.

Maintain consistent pixel density, scaling, lighting, and visual fidelity
across game assets and interface artwork.

---

# 7. RESEARCH, EXPLORATION, AND CREATIVE DIRECTION

Before committing to a design direction, conduct meaningful visual and
interaction research.

Study professionally developed MMORPGs, RPGs, strategy games, and
information-dense management games.

Consider relevant design principles from games such as:

- Tibia.
- Old School RuneScape.
- World of Warcraft.
- Diablo II Resurrected.
- Diablo IV.
- Guild Wars 2.
- Path of Exile.
- Last Epoch.
- Baldur's Gate 3.
- Pillars of Eternity.
- Other relevant titles discovered during research.

Study their strengths and weaknesses in:

- Information architecture.
- Window management.
- Equipment presentation.
- Inventory organization.
- Character progression.
- Typography.
- Material treatment.
- Artistic cohesion.
- Navigation efficiency.
- Visual hierarchy.
- Long-term usability.
- Integration between interfaces and gameplay.

Extract transferable design principles.

Do not reproduce another game's distinctive interface, artwork, assets,
or exact composition. Develop an original Hearthrise identity.

Produce THREE genuinely distinct creative directions for Hearthrise.

Each direction should explore meaningful differences in:

- Overall composition.
- Window architecture.
- Navigation philosophy.
- Material treatment.
- Typography.
- Information density.
- Iconography.
- Interaction patterns.
- Integration with the game world.
- Artistic personality.

Changing colors, padding, border thickness, and fonts on the same underlying
layout does not constitute a distinct creative direction.

For each direction, explain:

- The artistic vision.
- The intended player experience.
- Its strengths.
- Its weaknesses.
- Its scalability.
- Its implementation complexity.
- Its additional artwork requirements.
- Why it is appropriate for Hearthrise.

Evaluate all directions honestly against the same criteria.

Do not automatically favor the easiest direction to implement.

---

# 8. PROTOTYPE, RENDER, AND VALIDATE BEFORE PRODUCTION

Do not undertake a production-wide migration before establishing and
validating the proposed design direction.

Develop isolated, working visual prototypes using actual Hearthrise assets,
realistic data, and representative gameplay conditions.

Initially prioritize:

1. The active four-player hunting experience.
2. Inventory and equipment management.
3. Character progression and talents.
4. Crafting and professions.

These interfaces represent significantly different design challenges and
should demonstrate the versatility of the proposed visual language.

Evaluate the complete application composition.

Do not evaluate individual menus exclusively in isolation. Consider how they
interact with the surrounding world, HUD, navigation, party information,
chat, and other open interfaces.

Investigate and resolve:

- Windows unnecessarily obscuring combat.
- Conflicting or overlapping panels.
- Excessive permanent HUD elements.
- Duplicated information.
- Excessive border density.
- Inconsistent window dimensions.
- Unnecessary nested scrolling.
- Truncated information.
- Poor use of available screen space.
- Confusing navigation hierarchies.
- Excessive configuration controls.
- Unclear relationships between gameplay systems.

Test representative desktop resolutions:

- 1366 × 768
- 1920 × 1080
- 2560 × 1440

Also evaluate browser scaling, ultrawide layouts, and the feasibility of
responsive mobile interaction without compromising desktop quality.

Test realistic application states:

- Brand-new characters.
- Experienced characters.
- Extremely high-level characters.
- Full inventories.
- Empty inventories.
- Large quantities of resources.
- Long item and character names.
- Locked and unlocked content.
- Multiple simultaneous characters.
- Active combat.
- Idle states.
- Loading states.
- Error states.
- Disabled actions.
- Newly unlocked rewards.

Use browser automation and screenshot inspection wherever available.

Render the actual interfaces and inspect the resulting screenshots at
their intended display sizes.

Do not assume an implementation looks good because its code is clean,
its component structure is correct, or its styling values seem reasonable.

Visual quality must be verified visually.

Present the prototypes, comparative screenshots, findings, and recommended
direction for my approval before the production-wide migration.

---

# 9. INDEPENDENT CRITICAL EVALUATION AND ITERATION

Use specialized agents where available to provide independent perspectives.

Assign distinct responsibilities for:

- Art direction and visual identity.
- MMORPG interaction and player experience.
- Information architecture.
- Frontend engineering.
- Asset requirements and graphical consistency.
- Accessibility and responsive behavior.
- Independent visual criticism and quality assurance.

Agents must share a comprehensive understanding of the overall product.

Avoid fragmented development where each agent independently optimizes one
screen without understanding its relationship to the rest of Hearthrise.

Establish a central artistic direction and shared design language.

The independent critic should evaluate rendered results without being
encouraged to defend the implementation.

Challenge every proposed interface with the following questions:

1. Does this look like a professionally developed video game?
2. What specifically makes this recognizable as Hearthrise?
3. Which elements appear generic or AI-generated?
4. Which decisions appear motivated by engineering convenience?
5. Is the interface appropriately integrated with the game world?
6. Is there a clear and intentional visual hierarchy?
7. Is the available space being used effectively?
8. Is meaningful information unnecessarily hidden?
9. Does the experience support both new and experienced players?
10. Would this remain enjoyable after thousands of hours of use?
11. Does the interface communicate the satisfaction of progression?
12. Are there missed opportunities for bespoke artwork?
13. Are different systems visually cohesive without feeling repetitive?
14. Does the design remain effective under realistic edge cases?
15. What would an experienced professional game UI designer criticize?
16. Which elements would disappear if the designer had to justify
    every single pixel?
17. Has the redesign actually improved the player's workflow?
18. Would this be a screenshot we would proudly feature on Steam?

Document specific criticisms and demonstrate how they are addressed.

Require meaningful iteration based on rendered results.

Be willing to discard entire layouts, components, or creative directions
when they fail the intended quality standard.

Do not treat the completion of an implementation as evidence that the
design problem has been solved.

---

# 10. DEFINITION OF SUCCESS AND PRODUCTION STANDARDS

The completed Hearthrise interface should be:

- Recognizable.
- Distinctive.
- Immersive.
- Cohesive.
- Handcrafted in appearance.
- Efficient.
- Readable.
- Information-rich.
- Scalable.
- Accessible.
- Enjoyable to interact with.
- Capable of supporting years of additional development.

Establish a comprehensive Hearthrise design system covering:

- Typography and font hierarchy.
- Color usage and semantic meaning.
- Spacing and alignment.
- Material treatments.
- Window construction.
- Navigation components.
- Buttons and interactive states.
- Item slots.
- Tooltips.
- Equipment comparisons.
- Progress indicators.
- Tables and statistical information.
- Dialogs and confirmations.
- Notifications.
- Empty, loading, and error states.
- Animation and interaction feedback.
- Iconography and asset specifications.
- Responsive behavior.
- Window management.
- Accessibility.
- Performance expectations.

Build reusable foundations while preserving the ability to create
purpose-built experiences for individual gameplay systems.

Preserve all existing gameplay functionality unless a proposed functional
change is explicitly identified and approved.

Maintain a clear mapping between existing functionality and its new
location throughout the migration.

Protect application performance, including simultaneous character
management, active combat rendering, and extended gameplay sessions.

Document the design system so future development and future agents can
extend the interface without gradually degrading its artistic identity.

Success must be demonstrated through actual improvements in visual quality,
player workflows, consistency, clarity, and immersion.

A cleaner interface alone is insufficient.

A more technically sophisticated implementation alone is insufficient.

The final product should communicate that Hearthrise was created by people
who care deeply about the game, its world, its players, and the quality of
every interaction.

---

# EXECUTION ORDER

Proceed through the following phases:

PHASE 1 — DISCOVERY
Comprehensive codebase, gameplay, interface, asset, and workflow audit.

PHASE 2 — RESEARCH
External design research and identification of applicable principles.

PHASE 3 — CREATIVE EXPLORATION
Three genuinely distinct artistic and architectural directions.

PHASE 4 — PROTOTYPING
Working visual prototypes using representative Hearthrise content.

PHASE 5 — INDEPENDENT CRITIQUE
Screenshot-based reviews, comparison, iteration, and recommendations.

PHASE 6 — CREATIVE APPROVAL
Present the proposed direction and supporting evidence to me.

PHASE 7 — FOUNDATION
Establish the approved design system, interface architecture, asset
pipeline, and reusable components.

PHASE 8 — PRODUCTION MIGRATION
Systematically migrate every applicable interface while preserving
functionality and validating each completed system.

PHASE 9 — COMPREHENSIVE VALIDATION
End-to-end usability, visual consistency, responsiveness, performance,
accessibility, and regression testing.

PHASE 10 — FINAL POLISH
Resolve remaining artistic inconsistencies, interaction friction,
placeholder assets, and quality issues.

Do not rush through phases to demonstrate progress.

Use all relevant tools available to you. Maintain a persistent record of
decisions, unresolved issues, artistic requirements, and implementation
progress so the initiative can continue across multiple sessions without
losing its original vision.

---

# FINAL DIRECTIVE

I am giving you permission to be ambitious, creative, critical, and
opinionated.

Challenge my previous interface decisions when there is a better solution.
Challenge your own decisions with equal rigor.

Do not preserve a weak design simply because it already exists.
Do not introduce complexity simply because it appears sophisticated.
Do not settle for the first solution that looks competent.
Do not confuse consistency with repetition.
Do not confuse minimalism with usability.
Do not confuse decoration with craftsmanship.
Do not confuse implementation with completion.

If something requires custom artwork, identify it.
If something requires a structural rewrite, justify it.
If something should be removed, explain why.
If a completely different approach would better serve the player,
explore it.

Think like a professional game development studio with a dedicated artistic
vision and a long-term commitment to its product.

The goal is to create an interface that players will associate with
Hearthrise for years to come.

Begin with Phase 1.
