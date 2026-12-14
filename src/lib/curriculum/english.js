// Use of English curriculum nodes (syllabus-aligned, NOT an official JAMB
// document). Sections follow the UTME Use of English syllabus —
// A. Comprehension and Summary, B. Lexis and Structure, C. Oral Forms —
// as reproduced from JAMB's syllabus at
// jambsmartprep.com/jamb-syllabus-for-use-of-english/ and
// jambsyllabus.com/english-language/, accessed 2026-12-14. Note: the
// prescribed/approved reading text changes by exam year (sources consulted
// named different titles for different years), so the novel nodes are
// deliberately title-agnostic: verify the current year's text with JAMB
// before teaching a specific title. Summary is retained as a study skill
// even though some recent syllabus revisions reallocate its questions.
// Tuple format: [id, name, prerequisiteIds, examWeight?]

export const ENGLISH_TOPICS = [
  {
    name: 'Foundation: Sentences & Grammar Basics',
    tier: 'foundation',
    concepts: [
      ['eng.f-sentence-construction', 'Sentence construction basics', [], 0],
      ['eng.f-word-classes', 'Word classes basics', ['eng.f-sentence-construction'], 0],
      ['eng.f-verbs-tenses', 'Verbs & basic tenses', ['eng.f-word-classes'], 0],
      ['eng.f-subject-verb', 'Subject–verb agreement basics', ['eng.f-verbs-tenses'], 0],
      ['eng.f-pronouns-determiners', 'Pronouns & determiners basics', ['eng.f-word-classes'], 0],
      ['eng.f-adjectives-adverbs', 'Adjectives & adverbs basics', ['eng.f-word-classes'], 0],
      ['eng.f-punctuation', 'Punctuation basics', ['eng.f-sentence-construction'], 0],
      ['eng.f-spelling', 'Spelling basics', ['eng.f-word-classes'], 0],
      ['eng.f-vocabulary', 'Vocabulary building basics', [], 0],
      ['eng.f-reading-meaning', 'Reading for meaning basics', ['eng.f-vocabulary'], 0],
    ],
  },
  {
    name: 'Comprehension & Summary',
    concepts: [
      ['eng.reading-comprehension', 'Reading comprehension', ['eng.f-reading-meaning'], 3],
      ['eng.main-idea', 'Main ideas & topic sentences', ['eng.reading-comprehension'], 2],
      ['eng.inference-interpretation', 'Inference & interpretation', ['eng.reading-comprehension'], 3],
      ['eng.vocabulary-in-context', 'Vocabulary in context', ['eng.reading-comprehension', 'eng.f-vocabulary'], 3],
      ['eng.figurative-in-passage', 'Figures of speech & idioms in passages', ['eng.vocabulary-in-context'], 2],
      ['eng.writer-attitude', 'Writer’s intention, mood & attitude', ['eng.inference-interpretation'], 2],
      ['eng.passage-types', 'Passage types (description, narration, exposition, argument)', ['eng.reading-comprehension'], 1],
      ['eng.coherence-logic', 'Coherence & logical reasoning in passages', ['eng.inference-interpretation', 'eng.main-idea'], 2],
      ['eng.cloze', 'Cloze passage', ['eng.vocabulary-in-context', 'eng.subject-verb-agreement'], 3],
      ['eng.summary', 'Summary (synthesis of ideas)', ['eng.main-idea', 'eng.inference-interpretation'], 2],
      ['eng.reading-strategy', 'Reading speed & comprehension question strategy', ['eng.reading-comprehension'], 2],
      ['eng.prescribed-novel', 'Prescribed novel (approved reading text)', ['eng.reading-comprehension'], 3],
      ['eng.novel-themes-characters', 'Novel: plot, themes & characters', ['eng.prescribed-novel'], 2],
      ['eng.novel-devices-style', 'Novel: literary devices & style', ['eng.novel-themes-characters', 'eng.figurative-in-passage'], 1],
    ],
  },
  {
    name: 'Lexis & Structure',
    concepts: [
      ['eng.parts-of-speech', 'Parts of speech', ['eng.f-word-classes'], 2],
      ['eng.synonyms', 'Synonyms', ['eng.f-vocabulary'], 3],
      ['eng.antonyms', 'Antonyms', ['eng.synonyms'], 3],
      ['eng.near-synonyms-connotation', 'Near-synonyms & connotation', ['eng.synonyms', 'eng.antonyms'], 2],
      ['eng.homonyms', 'Homonyms & homophones (lexis)', ['eng.synonyms'], 1],
      ['eng.idioms', 'Idioms & figurative language', ['eng.synonyms'], 2],
      ['eng.registers', 'Registers (vocabulary of fields & professions)', ['eng.synonyms', 'eng.vocabulary-in-context'], 2],
      ['eng.word-formation', 'Word formation (prefixes, suffixes & compounding)', ['eng.parts-of-speech', 'eng.f-spelling'], 2],
      ['eng.nominalisation', 'Nominalisation & word-class conversion', ['eng.word-formation'], 1],
      ['eng.phrasal-verbs', 'Phrasal verbs', ['eng.parts-of-speech'], 2],
      ['eng.prepositions', 'Prepositions', ['eng.parts-of-speech'], 2],
      ['eng.collocations', 'Collocations & fixed expressions', ['eng.prepositions', 'eng.phrasal-verbs'], 2],
      ['eng.articles', 'Articles (a, an, the)', ['eng.f-pronouns-determiners'], 2],
      ['eng.tenses', 'Tenses', ['eng.f-verbs-tenses'], 3],
      ['eng.aspect-mood', 'Aspect & mood (modals)', ['eng.tenses'], 2],
      ['eng.subject-verb-agreement', 'Subject-verb agreement', ['eng.f-subject-verb', 'eng.parts-of-speech'], 3],
      ['eng.concord-tricky', 'Concord: tricky cases (proximity & notional agreement)', ['eng.subject-verb-agreement'], 2],
      ['eng.pronouns-determiners', 'Pronouns & determiners', ['eng.f-pronouns-determiners', 'eng.parts-of-speech'], 2],
      ['eng.degree-comparison', 'Adjectives, adverbs & degree of comparison', ['eng.f-adjectives-adverbs', 'eng.parts-of-speech'], 2],
      ['eng.clause-sentence-patterns', 'Clause & sentence patterns', ['eng.f-sentence-construction', 'eng.parts-of-speech'], 2],
      ['eng.sentence-types', 'Sentence types & functions', ['eng.clause-sentence-patterns'], 1],
      ['eng.linking-cohesion', 'Linking words & cohesion', ['eng.clause-sentence-patterns'], 2],
      ['eng.active-passive', 'Active & passive voice', ['eng.tenses'], 2],
      ['eng.direct-reported-speech', 'Direct & reported speech', ['eng.tenses', 'eng.pronouns-determiners'], 2],
      ['eng.question-tags', 'Question tags', ['eng.aspect-mood', 'eng.subject-verb-agreement'], 2],
      ['eng.conditionals', 'Conditional sentences', ['eng.tenses', 'eng.aspect-mood'], 2],
      ['eng.relative-clauses', 'Relative clauses', ['eng.clause-sentence-patterns', 'eng.pronouns-determiners'], 2],
      ['eng.sentence-interpretation', 'Sentence interpretation', ['eng.idioms', 'eng.clause-sentence-patterns'], 3],
      ['eng.paraphrasing', 'Paraphrasing sentences', ['eng.sentence-interpretation'], 2],
      ['eng.sentence-completion', 'Sentence completion', ['eng.collocations', 'eng.subject-verb-agreement'], 3],
      ['eng.punctuation-mechanics', 'Punctuation & mechanics', ['eng.f-punctuation', 'eng.clause-sentence-patterns'], 1],
      ['eng.british-american-usage', 'British & American spelling and usage', ['eng.f-spelling'], 1],
      ['eng.spelling-mechanics', 'Spelling (mechanics)', ['eng.f-spelling', 'eng.word-formation'], 1],
    ],
  },
  {
    name: 'Oral Forms',
    concepts: [
      ['eng.vowel-monophthongs', 'Vowel sounds: monophthongs', [], 2],
      ['eng.diphthongs', 'Diphthongs & triphthongs', ['eng.vowel-monophthongs'], 2],
      ['eng.consonant-sounds', 'Consonant sounds', [], 2],
      ['eng.consonant-clusters', 'Consonant clusters', ['eng.consonant-sounds'], 2],
      ['eng.silent-letters', 'Silent letters & pronunciation traps', ['eng.consonant-sounds', 'eng.vowel-monophthongs'], 1],
      ['eng.rhymes-homophones', 'Rhymes & homophones (oral)', ['eng.vowel-monophthongs', 'eng.consonant-sounds'], 2],
      ['eng.stress-patterns', 'Stress patterns', ['eng.vowel-monophthongs'], 2],
      ['eng.emphatic-stress', 'Emphatic stress', ['eng.stress-patterns'], 2],
      ['eng.weak-forms', 'Weak forms & connected speech', ['eng.emphatic-stress'], 1],
      ['eng.intonation', 'Intonation', ['eng.emphatic-stress'], 1],
    ],
  },
];
