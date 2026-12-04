// Day Zero keyword lexicon.
//
// The pre-filter is the cheap first stage of a two-stage screen: it decides
// which small AI checks run on a ticket. It is tuned for recall, because a
// missed signal here means the AI never looks. Precision comes from the AI
// check and, always, from a human decision.
//
// Each entry has:
//   id        stable identifier, shown in the evidence list
//   category  harm | malfunction | drug
//   pattern   regular expression source (matched case-insensitively unless
//             caseSensitive is set)
//   weight    how strongly the phrase alone suggests a reportable event (0-1)
//
// Categories map to the regulations:
//   harm         21 CFR 803.50(a)(1): may have caused or contributed to a death
//                or serious injury
//   malfunction  21 CFR 803.50(a)(2): malfunction likely to cause or contribute
//                to a death or serious injury if it recurred
//   drug         21 CFR 314.80: adverse drug experience

const W = { strong: 0.9, medium: 0.6, weak: 0.3 };

export const LEXICON = [
  // ---------------------------------------------------------------- harm
  { id: 'death', category: 'harm', weight: W.strong, pattern: String.raw`\b((?<!(?:battery|phone|sensor|pump|device|screen|app|charger|transmitter|receiver|meter|it|everything) )died|dies|dying|death|deceased|passed away|fatal(?:ity)?|killed|stillborn)\b` },
  { id: 'emergency-care', category: 'harm', weight: W.strong, pattern: String.raw`\b(emergency room|emergency department|urgent care|ambulance|paramedics?|911|intensive care|icu|hospitali[sz](?:ed|ation)|admitted to (?:the )?hospital|hospital|life[- ]threatening)\b` },
  { id: 'er', category: 'harm', weight: W.strong, caseSensitive: true, pattern: String.raw`\b(ER|E\.R\.|A&E|ED)\b` },
  { id: 'consciousness', category: 'harm', weight: W.strong, pattern: String.raw`\b(passed out|pass(?:es|ing)? out|faint(?:ed|ing)?|unconscious|unresponsive|collapsed|seizures?|convuls(?:ion|ions|ing|ed)|coma|stroke|heart attack|cardiac arrest|stopped breathing)\b` },
  { id: 'injury', category: 'harm', weight: W.medium, pattern: String.raw`\b(injur(?:y|ies|ed|ing)|hurt(?:s|ing)?|harm(?:ed)?|wound(?:ed|s)?|burn(?:s|ed|t)?|blister(?:s|ed)?|bleed(?:ing)?|bled|blood loss|lacerat(?:ion|ed)|fractur(?:e|ed)|broken (?:arm|leg|hip|wrist|bone)|stitches|sutures?)\b` },
  { id: 'fall', category: 'harm', weight: W.weak, pattern: String.raw`\b(fell|fall(?:en)?|tripped)\b` },
  { id: 'glycaemia', category: 'harm', weight: W.medium, pattern: String.raw`\b(hypo(?:glyc(?:a)?emi(?:a|c))?|hyper(?:glyc(?:a)?emi(?:a|c))?|low blood sugar|high blood sugar|dka|ketoacidosis|ketones?|(?:blood )?sugar (?:crashed|dropped|plummeted|tanked|spiked|went (?:way )?(?:up|down|low|high)))\b` },
  { id: 'symptoms', category: 'harm', weight: W.weak, pattern: String.raw`\b(shaky|shaking|confused|confusion|disoriented|sweating|clammy|vomit(?:ing|ed)?|throwing up|chest pain|severe pain|excruciating|numb(?:ness)?|paraly[sz](?:ed|is)|blind(?:ness)?|vision loss|lost (?:his|her|my|their) vision)\b` },
  { id: 'breathing', category: 'harm', weight: W.medium, pattern: String.raw`\b((?:could(?:n't| not)|can(?:'t|not)|trouble|difficulty|hard to) breath(?:e|ing)|short(?:ness)? of breath|chok(?:e|ed|ing)|anaphyla(?:xis|ctic)|swollen (?:throat|tongue|lips|face))\b` },
  { id: 'electrical', category: 'harm', weight: W.medium, pattern: String.raw`\b(electric(?:al)? shock|electrocuted|shocked (?:me|him|her|them|the patient))\b` },
  { id: 'infection', category: 'harm', weight: W.medium, pattern: String.raw`\b(infection|infected|sepsis|septic|abscess|cellulitis)\b` },
  { id: 'intervention', category: 'harm', weight: W.medium, pattern: String.raw`\b(surgery|surgical(?:ly)?|operat(?:ed|ion) on|explant(?:ed)?|had (?:it|the device|the sensor|the lead) removed|glucagon|epipen|epinephrine|naloxone|iv fluids|transfusion)\b` },
  { id: 'clinician-visit', category: 'harm', weight: W.weak, pattern: String.raw`\b((?:saw|see|seeing|called|went to|visit(?:ed)?|rushed to) (?:a|the|my|his|her|our|their) (?:doctor|physician|gp|endocrinologist|cardiologist|pediatrician|surgeon|nurse|clinic))\b` },
  { id: 'overdose', category: 'harm', weight: W.strong, pattern: String.raw`\b(overdos(?:e|ed|es|ing)|too much (?:insulin|medication|medicine|drug|dose))\b` },

  // --------------------------------------------------------- malfunction
  { id: 'dose-error', category: 'malfunction', weight: W.strong, pattern: String.raw`\b((?:wrong|incorrect|double|extra|duplicate|missed|partial|unexpected|unintended|unrequested) (?:dose|doses|bolus|boluses|delivery|amount|units?)|deliver(?:ed|ing)? (?:twice|two times|double|extra|too much|too little|the wrong)|over[- ]?deliver(?:ed|y|ing|s)?|under[- ]?deliver(?:ed|y|ing|s)?|free[- ]?flow|kept (?:pumping|delivering|infusing|dosing))\b` },
  { id: 'no-delivery', category: 'malfunction', weight: W.strong, pattern: String.raw`\b((?:stopped|stops|failed to|didn't|did not|wouldn't|would not|doesn't|does not|never) (?:deliver(?:ing)?|infus(?:e|ing)|pump(?:ing)?|dispens(?:e|ing)|inject(?:ing)?)|occlu(?:sion|ded)|no delivery|blockage|(?:line|tubing|cannula|catheter|infusion set|set|needle|port|filter)s? (?:was |were |got |is |are |kept getting |became )?(?:blocked|clogged|kinked|occluded|obstructed))\b` },
  { id: 'alarm-failure', category: 'malfunction', weight: W.strong, pattern: String.raw`\b((?:alarm|alert|warning|alarm sound|notification|vibration)s? (?:didn't|did not|never|failed to|doesn't|does not|wouldn't|would not|won't|isn't|is not|wasn't|was not) (?:go(?:es)? off|going off|gone off|went off|sound(?:ed|s)?|trigger(?:ed|s)?|fire(?:d|s)?|r[ai]ng|rings|show(?:ed|n|s)?|appear(?:ed|s)?|work(?:ed|s)?|come on|came on)|(?:didn't|did not|never|failed to) (?:alarm|alert|warn|beep|vibrate)|no (?:alarm|alert|warning)s?|silent(?:ly)? fail(?:ed|ure|s)?|alarm (?:was )?silenced)\b` },
  { id: 'reading-error', category: 'malfunction', weight: W.strong, pattern: String.raw`\b((?:wrong|incorrect|inaccurate|false|bad|erratic|bogus|unreliable|impossible) (?:reading|readings|value|values|result|results|number|numbers|glucose|levels?)|readings? (?:was|were|is|are|kept being) (?:way )?(?:off|wrong|inaccurate|different)|(?:said|read|showed|displayed|shows|reads|says) (?:\d+(?:\.\d+)?|normal|fine|ok|high|low)[^\n]{0,40}?\b(?:but|while|when|whereas)\b|(?:compression|false) lows?)\b` },
  { id: 'stopped-during-use', category: 'malfunction', weight: W.strong, pattern: String.raw`\b((?:shut|turned|switched|powered) (?:off|down)|stopped|quit|froze|freezes|frozen|crashed|crashes|rebooted|restarted|reset|went blank|died)\b[^.\n]{0,40}\b(?:during|while|in the middle of|mid[- ])\b` },
  { id: 'battery-during-use', category: 'malfunction', weight: W.medium, pattern: String.raw`\bbattery (?:died|dead|drained|failed|ran out|swelled|swollen|bulg(?:ed|ing))\b` },
  { id: 'thermal', category: 'malfunction', weight: W.strong, pattern: String.raw`\b(overheat(?:ed|ing|s)?|(?:too|very|really|extremely) hot|got hot|became hot|smok(?:e|ed|ing|y)|spark(?:s|ed|ing)?|melt(?:ed|ing)?|caught fire|on fire|flames?|scorch(?:ed)?|burning smell|smelled (?:like )?burning)\b` },
  { id: 'physical-failure', category: 'malfunction', weight: W.medium, pattern: String.raw`\b(leak(?:s|ed|ing|age)?|crack(?:s|ed)?|broke off|snapped|came apart|fell apart|detached|dislodged|(?:needle|cannula|catheter|tip|lead|wire|tubing|connector|cap|plunger) (?:broke|bent|kinked|snapped|came out|fell out|separated|migrated|stuck))\b` },
  { id: 'therapy-shock', category: 'malfunction', weight: W.strong, pattern: String.raw`\b((?:inappropriate|unexpected|random|unwanted) shocks?|(?:didn't|did not|failed to) (?:shock|pace|defibrillate|capture))\b` },
  { id: 'software-dose', category: 'malfunction', weight: W.strong, pattern: String.raw`\b(miscalculat(?:ed|ion|es)|calculation error|calculated (?:the )?wrong|wrong (?:units|unit|carb ratio|correction factor|basal rate|rate|time zone)|(?:units|mg|ml|mcg) instead of|instead of \d+(?:\.\d+)?|decimal (?:point|place)|(?:basal|bolus|rate|dose|settings?|ratio)s? (?:changed|reset|switched|jumped) (?:itself |on its own |by itself )?(?:to|after|when))\b` },
  { id: 'malfunction-word', category: 'malfunction', weight: W.medium, pattern: String.raw`\b(malfunction(?:ed|ing|s)?|defective|faulty|failed (?:during|while|on (?:the )?patient))\b` },

  // ---------------------------------------------------------------- drug
  { id: 'adverse-reaction', category: 'drug', weight: W.strong, pattern: String.raw`\b(side[- ]effects?|adverse (?:event|reaction|effect|drug)s?|(?:bad |allergic |severe )?reaction (?:to|after|from)|allergic|anaphyla(?:xis|ctic))\b` },
  { id: 'skin-reaction', category: 'drug', weight: W.medium, pattern: String.raw`\b(rash(?:es)?|hives|itch(?:y|ing)|swelling|swollen|blistering|peeling skin)\b` },
  { id: 'systemic-symptom', category: 'drug', weight: W.medium, pattern: String.raw`\b(nause(?:a|ous)|vomit(?:ing|ed)?|diarrh(?:o)?ea|dizz(?:y|iness)|headaches?|migraines?|palpitations|racing heart|heart racing|chest pain|tremors?|tingling|blurr(?:y|ed) vision|hair loss|bruis(?:ing|es)|nosebleeds?|bleeding gums|insomnia)\b` },
  { id: 'organ-signal', category: 'drug', weight: W.strong, pattern: String.raw`\b(jaundice|yellow (?:skin|eyes)|liver (?:damage|failure|problems?|enzymes|injury)|kidney (?:damage|failure|problems?|injury)|pancreatitis|gallbladder|blood clots?|thrombo(?:sis|embolism)|pulmonary embolism|stevens[- ]johnson)\b` },
  { id: 'psychiatric', category: 'drug', weight: W.strong, pattern: String.raw`\b(hallucinat(?:e|ed|ing|ions?)|suicid(?:e|al)|self[- ]harm|(?:hurt|harm|kill|cut)(?:ing)? (?:myself|himself|herself|themselves)|psychosis|depress(?:ed|ion)|mood (?:changes?|swings))\b` },
  { id: 'exposure', category: 'drug', weight: W.weak, pattern: String.raw`\b(after (?:taking|starting|injecting|using) (?:the |my |his |her )?(?:new )?(?:dose|tablets?|pills?|medication|medicine|pen|shot|injection)|(?:started|stopped|took|taking) (?:the |my |his |her )?(?:new )?(?:medication|medicine|tablets?|pills?|pen|injections?)|pregnan(?:t|cy)|miscarriage|birth defect|breastfeeding|expired (?:medication|pen|vial|insulin))\b` },
];

export const CATEGORY_INFO = {
  harm: {
    label: 'Possible death or serious injury',
    short: 'Injury',
    regulation: '21 CFR 803.50(a)(1)',
  },
  malfunction: {
    label: 'Malfunction that could cause serious harm if it recurred',
    short: 'Malfunction',
    regulation: '21 CFR 803.50(a)(2)',
  },
  drug: {
    label: 'Adverse drug experience',
    short: 'Drug reaction',
    regulation: '21 CFR 314.80',
  },
};
