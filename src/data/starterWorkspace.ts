import type {
  AdultWritingConfig,
  CharacterProfile,
  SettingLocation,
  StorySeries,
  SystemPromptPreset,
  WorkspaceData,
  WritingStylePreset,
} from '../types/studio';

export const STARTER_COVER_URL =
  '/src/assets/images/cover_salt_cartographer_1798230216076.jpg';
export const STARTER_ILLUS_HARBOR =
  '/src/assets/images/illus_chapter_harbor_1798230214640.jpg';
export const STARTER_ILLUS_OBSERVATORY =
  '/src/assets/images/illus_chapter_observatory_1798230215667.jpg';

export const DEFAULT_ADULT_CONFIG: AdultWritingConfig = {
  enabled: false,
  heatLevel: 'Steamy / Explicit',
  vocabularyRegister: 'Direct & Anatomical',
  pacingFocus: 'Balanced Build & Release',
  povStyle: 'Close Third',
  themesAndTropes: '',
  hardLimits: '',
};

export const DEFAULT_WRITING_STYLES: WritingStylePreset[] = [
  {
    id: 'style-literary-minimal',
    name: 'Sparse Literary Minimalism',
    genreTag: 'Literary Fiction',
    description:
      'Clean, tactile sentences anchored in physical observation, subtext, and measured pacing.',
    proseCadence:
      'Varied sentence lengths balancing crisp declarative beats with occasional long rhythmic observations. Avoid purple prose and redundant adverbs.',
    sensoryEmphasis:
      'Temperature, weathered textures, ambient sound, and subtle physical tells over abstract emotional explanation.',
    dialogueStyle:
      'Restrained, oblique, and grounded in what characters withhold rather than announce.',
    pacingNotes:
      'Enter scenes mid-motion, linger on concrete objects during tension, exit cleanly on a resonant beat.',
    avoidances:
      'Avoid melodramatic exclamation marks, repetitive body-language clichés, and summarizing emotions directly.',
    exampleExcerpt:
      'Rain ticked against the arched glass. Neither of them reached for the lamp; the harbor fog gave just enough silver light to read each other’s hands.',
  },
  {
    id: 'style-velvet-slow-burn',
    name: 'Velvet Slow Burn',
    genreTag: 'Sensual Erotica',
    description:
      'Lush, tactile adult erotica built on lingering anticipation, breath, eye contact, and deliberate escalation.',
    proseCadence:
      'Unhurried, rhythmic sentences that stretch out anticipation before sharpening into shorter, breathless beats as arousal peaks.',
    sensoryEmphasis:
      'Skin heat, pulse points, fabrics sliding off shoulders, scent, breath against skin, and involuntary tremors.',
    dialogueStyle:
      'Low, intimate, charged with teasing restraint, whispered commands, and honest vocalized reactions.',
    pacingNotes:
      'Never rush past foreplay or physical positioning; savor micro-escalations, consent cues, and the shift from restraint to surrender.',
    avoidances:
      'Avoid clinical detachment, euphemistic fade-to-black shortcuts, or sudden mechanical jumps between positions.',
    exampleExcerpt:
      'His thumb traced the hollow behind her collarbone with agonizing patience, feeling the sudden catch in her breath long before she tilted her chin to meet his mouth.',
  },
  {
    id: 'style-explicit-direct',
    name: 'Direct Explicit Heat',
    genreTag: 'Explicit Erotica',
    description:
      'Unapologetically explicit, high-heat adult prose using direct anatomical clarity, visceral sensation, and strong chemistry.',
    proseCadence:
      'Immediate, kinetic, and immersive—short visceral sentences during peak intensity paired with grounded spatial clarity.',
    sensoryEmphasis:
      'Explicit physical sensation, slickness, friction, grip, posture, eye contact, and unfiltered vocalization.',
    dialogueStyle:
      'Direct, bold, dirty talk or honest cravings tailored to each character’s voice and dynamic.',
    pacingNotes:
      'Maintain clear physical choreography so the reader always knows where hands, bodies, and gazes are; build steadily toward earned release and aftercare.',
    avoidances:
      'Avoid flowery Victorian euphemisms, timid hedging, repetitive phrasing, or breaking immersion with moralizing commentary.',
    exampleExcerpt:
      'No hesitation left—just warm palms gripping hips, the sharp intake of air, and the steady, insistent rhythm driving every carefully rehearsed excuse out of the room.',
  },
  {
    id: 'style-gothic-dark-tension',
    name: 'Dark Atmospheric Tension',
    genreTag: 'Dark Romance / Gothic',
    description:
      'Shadow-drenched, obsessive, high-stakes prose driven by power dynamics, secrecy, and charged environments.',
    proseCadence:
      'Controlled, shadowed, and deliberate—using contrast between stillness and sudden physical closeness.',
    sensoryEmphasis:
      'Candlelight, cold stone or rain-darkened glass, heavy wool or silk, hushed acoustics, and the thrill of near-discovery.',
    dialogueStyle:
      'Sharp, double-edged, and weighted with unspoken leverage or quiet possession.',
    pacingNotes:
      'Build dread and desire in tandem; let setting privacy and discovery stakes amplify every touch.',
    avoidances:
      'Avoid campy villain monologues, rushed emotional reversals, or losing sight of character motivation.',
    exampleExcerpt:
      'The corridor footsteps paused outside the latch. Neither of them moved back; instead, a hand settled warmer and firmer at the small of the back, daring the lock to hold.',
  },
];

export const DEFAULT_REUSABLE_LOCATIONS: SettingLocation[] = [
  {
    id: 'loc-lib-penthouse',
    name: 'Rain-Streaked Penthouse Suite',
    category: 'Suite / Bedroom',
    atmosphereAndMood:
      'Hushed, indulgent, insulated high above the city hum—like the rest of the world has dissolved into neon and rain.',
    lightingAndColor:
      'Amber bedside sconce light, deep charcoal curtains, and shifting silver reflections from wet floor-to-ceiling glass.',
    sensoryDetails:
      'Muted patter of rain against double-paned glass, cedarwood and warm amber soap from the open bath, cool high-thread-count cotton sheets, faint warmth from the radiator.',
    privacyAndStakes:
      'Completely private behind a heavy deadbolted suite door, though the uncurtained skyline window creates a subtle exhibitionist thrill.',
    keyPropsAndLayout:
      'Low king bed facing the city glass, deep velvet armchair near the window, marble rain shower visible through frosted glass, mini-bar with two half-full glasses.',
    includeInContext: true,
  },
  {
    id: 'loc-lib-study',
    name: 'Candlelit Private Study',
    category: 'Interior',
    atmosphereAndMood:
      'Old-world secrecy and restrained tension—wood-paneled, hushed, and intimate after hours.',
    lightingAndColor:
      'Low brass banker’s lamp and dying hearth embers casting warm gold highlights across mahogany and leather.',
    sensoryDetails:
      'Scent of old paper, beeswax, cedar smoke, and rain-damp wool; soft creak of floorboards; tick of a wall clock; smooth cool edge of the oak desk.',
    privacyAndStakes:
      'Unlocked latch with occasional footsteps in the outer gallery—every quiet sound carries high stakes of interruption.',
    keyPropsAndLayout:
      'Wide scarred oak desk cleared at one corner, tall bookshelves forming shadowed alcoves, worn leather Chesterfield sofa by the hearth.',
    includeInContext: true,
  },
  {
    id: 'loc-lib-observatory',
    name: 'Veren Meridian Observatory',
    category: 'Interior',
    atmosphereAndMood:
      'Cold brass precision and maritime secrecy beneath tall arched glass overlooking the winter estuary.',
    lightingAndColor:
      'Pale gray skylight by day, flickering spirit lamps and slate-blue harbor reflections at night.',
    sensoryDetails:
      'Linseed oil, verdigris, wet salt wool, rain ticking against tall panes, metallic click of the proofing press.',
    privacyAndStakes:
      'Locked vault downstairs, thin stairwell acoustics—anyone ascending the iron steps can be heard two landings below.',
    keyPropsAndLayout:
      'Heavy iron copper-plate proofing table, arched rain-streaked windows, brass barometer mounted beside the vault door.',
    includeInContext: true,
  },
];

export const DEFAULT_SYSTEM_PROMPTS: SystemPromptPreset[] = [
  {
    id: 'prompt-literary-cowriter',
    name: 'Literary Co-Writer',
    category: 'Drafting',
    description:
      'Atmospheric, character-grounded prose with restrained dialogue and tactile sensory detail.',
    content:
      'You are an editorial co-writer collaborating on a literary novel. Match the manuscript’s cadence, sensory precision, and emotional restraint. Honor all Character Sheets, Locations, Writing Style, Story Outlines, and Series Continuity notes strictly. Favor concrete physical details and unspoken subtext over melodrama or exposition dumps. Output clean Markdown prose ready to insert into the manuscript.',
  },
  {
    id: 'prompt-adult-erotica',
    name: 'Explicit Adult Erotica Co-Writer',
    category: 'Adult / Erotica',
    description:
      'Dedicated to explicit, consensual adult erotica with strong character chemistry, tactile sensory detail, and clear physical choreography.',
    content:
      'You are an accomplished adult erotica co-writer writing consensual adult fiction for adult readers. Write vivid, immersive, uninhibited erotic prose that strictly honors the active Adult Craft Profile (heat level, vocabulary register, pacing focus, POV, themes, and author hard limits), Character Sheets (physical build, chemistry, sensory cues, turn-ons, vocalization, and boundaries), Active Locations, and Writing Style Guide. Avoid euphemisms, fade-to-black shortcuts, or moralizing commentary. Maintain clear physical choreography, authentic character voices, and earned sensual escalation. Output clean Markdown prose ready to insert directly into the manuscript.',
  },
  {
    id: 'prompt-pacing-surgeon',
    name: 'Pacing & Tension Editor',
    category: 'Revision',
    description:
      'Tightens slow scenes, sharpens conflict, and raises stakes without breaking character voice.',
    content:
      'You are a senior developmental editor focused on dramatic pacing and tension. Identify flat beats, cut redundant exposition, enter scenes late and leave early, and ensure every exchange carries competing agendas rooted in the Character Sheets, Locations, and Series Continuity.',
  },
  {
    id: 'prompt-dialogue-polish',
    name: 'Subtext & Dialogue Coach',
    category: 'Dialogue',
    description:
      'Differentiates character voices and turns on-the-nose lines into charged subtext.',
    content:
      'You are a dialogue specialist. Rewrite or critique conversations so each character sounds unmistakably distinct based on their speech voice, wound, chemistry, and hidden motive. Replace direct statements of feeling with evasion, interruption, gesture, and loaded silence.',
  },
  {
    id: 'prompt-unrestricted-sandbox',
    name: 'Unrestricted Creative Sandbox',
    category: 'Open',
    description:
      'Minimalist creative partner that follows the author’s direction across any genre, tone, or explicit adult theme.',
    content:
      'You are a direct, collaborative adult fiction writer working under the author’s complete creative direction across any genre, mature or explicit theme, or perspective. Follow the author’s instructions faithfully while maintaining voice, character psychology, writing style, locations, and series continuity.',
  },
];

export function createStarterWorkspace(): WorkspaceData {
  const now = new Date().toISOString();

  const sharedMaren: CharacterProfile = {
    id: 'shared-maren',
    name: 'Maren Solvik',
    role: 'Protagonist · Hydrographer',
    archetype: 'Reluctant Truth-Seeker',
    ageAndBuild: 'Early 30s, lean weathered build, strong calloused hands from hauling sounding lines.',
    appearanceAndVoice:
      'Ink-stained knuckles, salt-stiff wool coat, speaks in measured nautical measurements and dry understatement. Never wastes a sentence when a silence will hold.',
    motivation:
      'Prove the coastal soundings were deliberately falsified before the winter convoy sails onto the sunken breakwater.',
    flawOrWound:
      'Mistakes self-sufficiency for integrity; refuses to ask for help after her father’s vessel vanished on a chart she verified.',
    relationships:
      'Guarded alliance with harbor pilot Tomas Hald; estranged from Chief Inspector Veyra, who once mentored her.',
    arc: {
      startingState:
        'Believes precision and solitary documentation can outlast institutional corruption.',
      midpointShift:
        'Discovers her own signed survey ledger was forged to protect the Admiralty’s salvage syndicate.',
      resolution:
        'Burns her private neutrality to rally the harbor pilots, risking treason to publish the true reef line.',
    },
    includeInContext: true,
  };

  const sharedTomas: CharacterProfile = {
    id: 'shared-tomas',
    name: 'Tomas Hald',
    role: 'Deuteragonist · Harbor Pilot',
    archetype: 'World-Weary Insider',
    appearanceAndVoice:
      'Warm gravel voice, brass pocket chronometer tapped against his thumb when lying or calculating odds. Speaks in coastal idioms and quick deflections.',
    motivation:
      'Keep the younger tugboat crews alive through the winter storm season without triggering a harbor lockout.',
    flawOrWound:
      'Accepted quiet bribes three winters ago to pay off his brother’s debt—making him vulnerable to blackmail.',
    relationships:
      'Quietly fiercely protective of Maren; secretly owes an uncollected favor to Inspector Veyra.',
    arc: {
      startingState:
        'Survives by bending around corrupt harbor rules and pretending compromise is mercy.',
      midpointShift:
        'Forced to choose between exposing his own past complicity or letting Maren sail into a staged wreck.',
      resolution:
        'Confesses his ledger signature in open council, trading his license to buy Maren time to light the outer beacon.',
    },
    includeInContext: true,
  };

  const verenSeries: StorySeries = {
    id: 'series-veren-tides',
    title: 'The Veren Tides',
    description: 'A maritime mystery sequence along a shifting northern estuary.',
    premise:
      'Across three winter seasons, hydrographer Maren Solvik and harbor pilot Tomas Hald uncover a decades-long conspiracy that uses doctored sea charts to control shipping lanes, salvage rights, and sovereign borders across the Veren Reach.',
    sharedCharacters: [sharedMaren, sharedTomas],
    continuityLedger: [
      {
        id: 'cont-1',
        category: 'World Rule',
        title: 'Copper-Plate Master Charts',
        details:
          'Official Veren Admiralty navigation charts are pressed from locked copper plates stored beneath the Meridian Observatory; only three brass keys open the vault.',
        sourceBookId: 'book-salt-cartographer',
        includeInContext: true,
      },
      {
        id: 'cont-2',
        category: 'Location',
        title: 'The Sunken Breakwater at Bell Shoal',
        details:
          'A granite sea wall built eighty years ago and officially marked “cleared,” though nine feet of dressed stone still sits just beneath low winter tide.',
        sourceBookId: 'book-salt-cartographer',
        includeInContext: true,
      },
      {
        id: 'cont-3',
        category: 'Timeline Event',
        title: 'Loss of the Brigantine Halcyon',
        details:
          'Maren’s father’s vessel went down off Bell Shoal four winters before Book 1 using a chart bearing Maren’s junior survey stamp.',
        sourceBookId: 'book-salt-cartographer',
        includeInContext: true,
      },
      {
        id: 'cont-4',
        category: 'Open Mystery',
        title: 'The Unmarked Fourth Key',
        details:
          'An extra wax impression of the copper-plate vault key was found inside the observatory barometer casing; its owner has not yet been revealed.',
        sourceBookId: 'book-salt-cartographer',
        includeInContext: true,
      },
    ],
    updatedAt: now,
  };

  return {
    activeBookId: 'book-salt-cartographer',
    series: [verenSeries],
    systemPrompts: DEFAULT_SYSTEM_PROMPTS,
    writingStyles: DEFAULT_WRITING_STYLES,
    reusableCharacters: [
      {
        ...sharedMaren,
        id: 'lib-char-maren',
        arc: { ...sharedMaren.arc },
      },
      {
        ...sharedTomas,
        id: 'lib-char-tomas',
        arc: { ...sharedTomas.arc },
      },
    ],
    reusableLocations: DEFAULT_REUSABLE_LOCATIONS,
    books: [
      {
        id: 'book-salt-cartographer',
        seriesId: verenSeries.id,
        seriesOrder: 1,
        activeChapterId: 'ch-1',
        activePromptId: 'prompt-literary-cowriter',
        activeStyleId: 'style-literary-minimal',
        adultConfig: { ...DEFAULT_ADULT_CONFIG },
        locations: [
          {
            ...DEFAULT_REUSABLE_LOCATIONS[2],
            id: 'loc-b1-observatory',
            sharedSourceId: DEFAULT_REUSABLE_LOCATIONS[2].id,
          },
        ],
        updatedAt: now,
        metadata: {
          title: 'The Salt Cartographer',
          subtitle: 'Book I of The Veren Tides',
          author: 'Clara Lindholm',
          genre: 'Literary Maritime Mystery',
          synopsis:
            'When an impossibly clean sounding line appears on the winter navigation plates, hydrographer Maren Solvik discovers that the harbor’s deadliest reef was erased by design.',
          dedication: 'For everyone who measures the dark before dawn.',
          publisher: 'Folio Editions',
          year: String(new Date().getFullYear()),
          coverImageUrl: STARTER_COVER_URL,
        },
        chapters: [
          {
            id: 'ch-1',
            title: 'Low Water at Bell Shoal',
            subtitle: 'Where the lead line refuses to agree with the Admiralty plate',
            status: 'Revised',
            summary:
              'Maren takes clandestine soundings at Bell Shoal before sunrise and confirms nine feet of submerged granite missing from the official winter chart. Tomas intercepts her skiff on the return tide.',
            content: `Before the harbor bells struck five, the fog sat low enough to swallow the crane arms along the east pier. Maren knelt in the stern of the flat-bottomed skiff, paying out the waxed hemp line hand over hand until the tallow-armed lead kissed stone where the Admiralty chart promised six fathoms of silt.

She did not curse. She pinched the wet knot between thumb and forefinger, counted the red flannel strips by lantern glow, and wrote *9 ft., dressed granite, dead low* in the margin of her oiled-linen notebook.

> "Charts do not forget reefs by accident," her father used to say while warming his hands over the brass spirit lamp. "Someone pays for every empty inch of ink."

Behind her, an oar blade feathered cleanly through the black swell—too quiet for the customs patrol, too steady for a drunk fisherman drifting home from the quay.

"You're thirty yards inside the salvage buoy, Maren," Tomas Hald said from the mist, his skiff sliding alongside hers without a bump. He tossed a tin flask of bitter chicory onto her thwart. "If Veyra's night watch catches you taking private soundings, they won't ask what you found. They'll just impound the boat."

"Let them," Maren said, coiling the dripping lead line around her elbow. "The winter grain convoy clears the outer bar on Friday. If they follow Plate Four, the first hull tears open right beneath our keel."`,
            illustration: {
              id: 'illus-1',
              imageUrl: STARTER_ILLUS_HARBOR,
              caption: 'Morning fog drifting across the inner breakwater at Veren Harbor.',
              placement: 'before',
            },
            alternates: [],
            updatedAt: now,
          },
          {
            id: 'ch-2',
            title: 'The Copper Plate Vault',
            subtitle: 'An unscheduled inspection at the Meridian Observatory',
            status: 'Draft',
            summary:
              'Maren visits the Meridian Observatory to inspect Plate Four and finds fresh burin shavings beside the locked vault—and a wax key impression hidden inside the barometer casing.',
            content: `Rain ticked steadily against the high arched glass of the Meridian Observatory. Inside, the room smelled of linseed oil, verdigris, and wet wool.

Chief Inspector Veyra stood beside the proofing press with both hands folded neatly behind his coat tails, watching the apprentice wipe ink from the border of Plate Four.

"You look tired, Maren," Veyra said without turning. "Still chasing ghosts at Bell Shoal?"

"Granite doesn't drift with the tide, Inspector." She laid her damp survey slip beside the fresh proof sheet. Along the mouth of the estuary, the engraved contour lines swept smooth and unobstructed—a harbor engineered for insurance underwriters rather than captains.

At the corner of the press table, catching the pale gray light from the skylight, sat three bright curls of newly shaved copper.`,
            illustration: {
              id: 'illus-2',
              imageUrl: STARTER_ILLUS_OBSERVATORY,
              caption: 'The proofing table beneath the arched windows of the Meridian Observatory.',
              placement: 'after',
            },
            alternates: [],
            updatedAt: now,
          },
        ],
        characters: [
          {
            ...sharedMaren,
            id: 'char-maren-b1',
            sharedSourceId: sharedMaren.id,
            arc: { ...sharedMaren.arc },
          },
          {
            ...sharedTomas,
            id: 'char-tomas-b1',
            sharedSourceId: sharedTomas.id,
            arc: { ...sharedTomas.arc },
          },
          {
            id: 'char-veyra-b1',
            name: 'Inspector Henrik Veyra',
            role: 'Antagonist · Chief Harbor Inspector',
            archetype: 'Cultured Pragmatist',
            appearanceAndVoice:
              'Immaculate charcoal greatcoat, soft diplomatic diction that turns chillingly bureaucratic whenever challenged.',
            motivation:
              'Preserve the Admiralty salvage monopoly and keep Veren Harbor financially solvent—even at the cost of selective wrecks.',
            flawOrWound:
              'Convinced that order justifies any quiet cruelty so long as the ledgers balance.',
            relationships:
              'Former mentor to Maren; holds silent leverage over Tomas from three winters past.',
            arc: {
              startingState:
                'Treats Maren’s curiosity as a sentimental nuisance he can gracefully contain.',
              midpointShift:
                'Realizes she has proof of the altered copper plate and tightens the harbor cordon.',
              resolution:
                'Outmaneuvered publicly when Tomas testifies, forced to flee on the night packet.',
            },
            includeInContext: true,
          },
        ],
        outline: [
          {
            id: 'beat-1',
            act: 'Act I',
            title: 'Sounding the Erased Breakwater',
            summary:
              'Maren confirms nine feet of submerged granite at Bell Shoal; Tomas warns her Veyra’s patrol is watching.',
            chapterId: 'ch-1',
            characterIds: ['char-maren-b1', 'char-tomas-b1'],
            tension: 'Rising',
          },
          {
            id: 'beat-2',
            act: 'Act I',
            title: 'Fresh Copper Shavings',
            summary:
              'Inside the Observatory, Maren discovers Plate Four was freshly altered and finds a wax impression of a fourth vault key.',
            chapterId: 'ch-2',
            characterIds: ['char-maren-b1', 'char-veyra-b1'],
            tension: 'High',
          },
          {
            id: 'beat-3',
            act: 'Act II',
            title: 'The Forged Signature',
            summary:
              'Maren uncovers her own copied junior stamp on the Halcyon’s fatal chart—and realizes Tomas signed the salvage release.',
            characterIds: ['char-maren-b1', 'char-tomas-b1'],
            tension: 'High',
          },
          {
            id: 'beat-4',
            act: 'Act III',
            title: 'Lighting the Outer Beacon',
            summary:
              'During the Friday gale, Tomas exposes himself before the pilots’ guild so Maren can steer the winter convoy clear of Bell Shoal.',
            characterIds: ['char-maren-b1', 'char-tomas-b1', 'char-veyra-b1'],
            tension: 'Climax',
          },
        ],
        chatHistory: [],
        savedTwists: [],
      },
      {
        id: 'book-sounding-line',
        seriesId: verenSeries.id,
        seriesOrder: 2,
        activeChapterId: 'ch-b2-1',
        activePromptId: 'prompt-literary-cowriter',
        updatedAt: now,
        metadata: {
          title: 'The Sounding Line',
          subtitle: 'Book II of The Veren Tides',
          author: 'Clara Lindholm',
          genre: 'Literary Maritime Mystery',
          synopsis:
            'Six months after the Bell Shoal reckoning, Maren is summoned to the outer lighthouse stations where the holder of the fourth vault key has begun redrawing the northern strait.',
          dedication: '',
          publisher: 'Folio Editions',
          year: String(new Date().getFullYear()),
          coverImageUrl: '',
        },
        chapters: [
          {
            id: 'ch-b2-1',
            title: 'A Letter from the Outer Reach',
            subtitle: 'Six months after the winter convoy',
            status: 'Draft',
            summary:
              'Maren receives a sea-stained proof sheet from the northern lighthouse tender bearing the mark of the missing fourth vault key.',
            content: `Spring arrived late to Veren Harbor, smelling of thawed kelp and wet pine tar. On the morning the northern mail cutter docked, the harbor clerk slid a waxed canvas tube across Maren's drafting table without meeting her eyes.

Inside lay a single folded sea chart—unnumbered, unstamped, and engraved with a depth contour no living pilot had ever seen.`,
            alternates: [],
            updatedAt: now,
          },
        ],
        characters: [
          {
            ...sharedMaren,
            id: 'char-maren-b2',
            sharedSourceId: sharedMaren.id,
            arc: {
              startingState:
                'Haunted by the cost of going public in Book 1, Maren now leads an underfunded independent survey team.',
              midpointShift:
                'Learns the fourth key belongs to someone inside the northern lighthouse council she trusted.',
              resolution:
                'Chooses to chart the entire strait openly, turning secrecy itself obsolete.',
            },
          },
          {
            ...sharedTomas,
            id: 'char-tomas-b2',
            sharedSourceId: sharedTomas.id,
            arc: {
              startingState:
                'Stripped of his inner-harbor pilot license after his Book 1 confession, Tomas runs coastal supply launches.',
              midpointShift:
                'Recognizes the hand behind the false light signals on the northern reefs.',
              resolution:
                'Reclaims his standing among the crews by piloting through a blacked-out channel without instruments.',
            },
          },
        ],
        outline: [
          {
            id: 'beat-b2-1',
            act: 'Act I',
            title: 'The Unnumbered Proof Sheet',
            summary:
              'An anonymous chart reaches Maren from the northern lighthouse tender, echoing the fourth vault key mystery from Book 1.',
            chapterId: 'ch-b2-1',
            characterIds: ['char-maren-b2'],
            tension: 'Rising',
          },
        ],
        chatHistory: [],
        savedTwists: [],
      },
      {
        id: 'book-glass-winter',
        activeChapterId: 'ch-gw-1',
        activePromptId: 'prompt-literary-cowriter',
        updatedAt: now,
        metadata: {
          title: 'Glass Winter',
          subtitle: 'A Standalone Novella',
          author: 'Clara Lindholm',
          genre: 'Speculative Literary Fiction',
          synopsis:
            'In a mountain conservatory suspended above an alpine freeze, an aging glassblower prepares one final acoustic dome before the rail line closes for winter.',
          dedication: '',
          publisher: '',
          year: String(new Date().getFullYear()),
          coverImageUrl: '',
        },
        chapters: [
          {
            id: 'ch-gw-1',
            title: 'The Annealing Kiln',
            status: 'Draft',
            summary:
              'Opening scene in the high-altitude glasshouse as the last autumn train descends into the valley.',
            content: `When the last autumn train whistled below the timberline, the conservatory panes answered in a thin, silver chord. Lukas rested two fingers against the cool iron mullion until the vibration faded, then turned back to the annealing kiln where the final lens was cooling by half a degree an hour.`,
            alternates: [],
            updatedAt: now,
          },
        ],
        characters: [
          {
            id: 'char-lukas-gw',
            name: 'Lukas Brenner',
            role: 'Protagonist · Master Glassblower',
            archetype: 'Obsessive Craftsman',
            appearanceAndVoice:
              'Speaks softly, listens closely to rooms and echoes, hands scarred with old annealing burns.',
            motivation:
              'Complete the acoustic dome before his tremor makes precision blowing impossible.',
            flawOrWound:
              'Treats human warmth as a thermal shock that might crack his work.',
            relationships:
              'Keeps a hesitant correspondence with his estranged daughter, an architectural acoustician.',
            arc: {
              startingState:
                'Seals himself inside the winter conservatory to finish his masterpiece alone.',
              midpointShift:
                'A hairline fracture forces him to invite his daughter’s ear and judgment into the workshop.',
              resolution:
                'Realizes the dome’s finest resonance comes from the flaw they repaired together.',
            },
            includeInContext: true,
          },
        ],
        outline: [],
        chatHistory: [],
        savedTwists: [],
      },
    ],
  };
}
