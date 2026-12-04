// Labelled tickets for the accuracy check.
//
// Fictional products: the Aria insulin pump and its phone app, the Lumen
// continuous glucose monitor (CGM), Halo infusion sets, and the Vexa pen, a
// once-weekly injectable drug.
//
// label true means "a careful screener should send this ticket to a qualified
// person", judged against 21 CFR 803.3, 803.50 and 314.80. Labels were set by
// the author, not by a regulatory professional. Reportable items marked
// "openFDA" are rewritten in a customer's voice from public MAUDE adverse event
// narratives (api.fda.gov/device/event.json); the report key is kept for
// provenance. The rest were written for this set.
//
// Splits: "dev" items may be used to tune the keyword list. "test" items are
// held out: the keyword list was written before this set, and test items were
// never used to change it.

const fda = (key) => `openFDA MDR report key ${key}`;
const authored = 'authored';

export const EVAL_SET = [
  // ------------------------------------------------- device harm (reportable)
  {
    id: 'dz-001', split: 'dev', label: true, category: 'device-harm', source: fda(18826990),
    summary: 'Low after app bolus',
    text: 'I bolused from the Aria app before dinner and my sugar fell to 24. My husband had to call 911 and the paramedics gave me glucose gel. I think the app sent the bolus twice.',
    why: 'Emergency treatment after a possible device-related overdelivery.',
  },
  {
    id: 'dz-002', split: 'test', label: true, category: 'device-harm', source: fda(18473983),
    summary: 'Husband passed out',
    text: 'My husband\'s sugar went over 1000 and he lost consciousness and fell, injuring his lower back. I called 911. He uses your Halo infusion sets, lot 22K104, and I think the set stopped working.',
    why: 'Loss of consciousness and injury, possibly caused by an infusion set failure.',
  },
  {
    id: 'dz-003', split: 'dev', label: true, category: 'device-harm', source: fda(18588265),
    summary: 'Mother admitted',
    text: 'My mother is 67. Her blood sugar was 550, she went to the ER and was admitted. The doctors said she was in a diabetic coma. The infusion set had come out from under the tape.',
    why: 'Hospital admission and coma after the set came out.',
  },
  {
    id: 'dz-004', split: 'test', label: true, category: 'device-harm', source: fda(19122924),
    summary: 'Bad box of sets?',
    text: 'I spent two days in intensive care last week with sugars of 700 to 800 and high ketones. I think both infusion sets I used from this box were bad. What should I do with the rest?',
    why: 'Intensive care stay possibly linked to defective infusion sets.',
  },
  {
    id: 'dz-005', split: 'dev', label: true, category: 'device-harm', source: fda(18424806),
    summary: 'Paramedics came',
    text: 'The pump said my sugar was over 600. I stumbled and fell in the kitchen, called the paramedics, and they took me to the hospital where I was admitted to the ICU.',
    why: 'Hospitalisation in intensive care during pump therapy.',
  },
  {
    id: 'dz-006', split: 'test', label: true, category: 'device-harm', source: fda(18424444),
    summary: 'Arm site problem',
    text: 'When I took off the pod there was redness, swelling and pus coming out of the site on my arm. My doctor put me on antibiotics and my sugar was reading HIGH all day.',
    why: 'Site infection needing medical treatment.',
  },
  {
    id: 'dz-007', split: 'dev', label: true, category: 'device-harm', source: fda(18423341),
    summary: 'Sensor taken out',
    text: 'The doctor had to remove my implanted sensor because the insertion site got infected. I am on amoxicillin now. Do I need to order a new one?',
    why: 'Surgical removal of the device and antibiotics.',
  },
  {
    id: 'dz-008', split: 'test', label: true, category: 'device-harm', source: fda(18424296),
    summary: 'Error 9',
    text: 'My meter kept showing error 9 so I could not test. I got very dizzy, could not treat myself and had to call emergency services. They gave me glucose when they arrived.',
    why: 'Device failure prevented testing; emergency treatment followed.',
  },
  {
    id: 'dz-009', split: 'dev', label: true, category: 'device-harm', source: fda(18423253),
    summary: 'Readings do not match',
    text: 'The Lumen app said 66 but another meter said 465. Because of the sensor number I was treated for a low and felt fuzzy-headed for hours. Which one is right?',
    why: 'A wrong reading led to wrong treatment.',
  },
  {
    id: 'dz-010', split: 'test', label: true, category: 'device-harm', source: authored,
    summary: 'Overnight seizure',
    text: 'My daughter had a seizure overnight. The CGM never alarmed for the low even though her alert is set to 70. We are home now but I need to know why it stayed quiet.',
    why: 'Seizure with a possible alarm failure.',
  },
  {
    id: 'dz-011', split: 'dev', label: true, category: 'device-harm', source: authored,
    summary: 'Dad this morning',
    text: 'Not sure who to tell. Dad was really out of it this morning, confused and sweating, and the neighbour found him. The pump history shows a big bolus at 3am that he says he never did.',
    why: 'Probable severe low after an unexplained bolus.',
  },
  {
    id: 'dz-012', split: 'test', label: true, category: 'device-harm', source: authored,
    summary: 'Hot pump',
    text: 'The pump got really hot on my belly while charging and left a red mark that blistered the next day.',
    why: 'Thermal injury from the device.',
  },
  {
    id: 'dz-013', split: 'dev', label: true, category: 'device-harm', source: authored,
    summary: 'Replacement tape please',
    text: 'Can you send more overpatch tape? The last box is almost gone.',
    comments: ['Customer follow-up by email: thanks. Also, last Tuesday the sensor came off at school and my son ended up at urgent care with high ketones.'],
    why: 'The injury appears only in a later comment.',
  },
  {
    id: 'dz-014', split: 'test', label: true, category: 'device-harm', source: fda(18424796),
    summary: 'Please call me',
    text: 'I was in the hospital last week and I am not sure if it had to do with the pump. Please call me.',
    why: 'Hospitalisation with an unknown link to the device must be followed up.',
  },

  // ----------------------------------- device malfunction (reportable)
  {
    id: 'dz-015', split: 'dev', label: true, category: 'device-malfunction', source: fda(18847929),
    summary: 'Occlusion alarms all day',
    text: 'I got occlusion alarms all day and my sugar hit 541. I had to give myself shots with a syringe before I could change the supplies.',
    why: 'Delivery failure that led to very high glucose.',
  },
  {
    id: 'dz-016', split: 'test', label: true, category: 'device-malfunction', source: fda(18865753),
    summary: 'Faint alarm',
    text: 'The alarm sound on my pump has become so faint that I slept right through it. The battery also drains fast and the USB port is damaged.',
    why: 'An alarm that cannot be heard could lead to serious harm.',
  },
  {
    id: 'dz-017', split: 'dev', label: true, category: 'device-malfunction', source: authored,
    summary: 'Units do not match',
    text: 'The Aria app showed 2.0 units but the pump history says 20 units were delivered. I caught it and ate a lot of carbs, but this is scary.',
    why: 'Tenfold overdelivery of insulin.',
  },
  {
    id: 'dz-018', split: 'test', label: true, category: 'device-malfunction', source: authored,
    summary: 'Could not stop bolus',
    text: 'I pressed stop on the bolus and the pump kept delivering anyway until it finished.',
    why: 'The pump could not stop a dose.',
  },
  {
    id: 'dz-019', split: 'dev', label: true, category: 'device-malfunction', source: authored,
    summary: 'Cannula',
    text: 'When I pulled the set off, the cannula snapped and part of it is still under my skin.',
    why: 'A broken part left in the body.',
  },
  {
    id: 'dz-020', split: 'test', label: true, category: 'device-malfunction', source: authored,
    summary: 'Sensor too high',
    text: 'All week the sensor has been about 100 higher than my fingersticks. I nearly dosed insulin off the sensor number before checking.',
    why: 'Inaccurate readings that guide insulin dosing.',
  },
  {
    id: 'dz-021', split: 'dev', label: true, category: 'device-malfunction', source: authored,
    summary: 'After the update',
    text: 'After the firmware update my basal rate changed to 1.5 units an hour instead of 0.15.',
    why: 'Software changed the insulin rate tenfold.',
  },
  {
    id: 'dz-022', split: 'test', label: true, category: 'device-malfunction', source: authored,
    summary: 'Low alert',
    text: 'The urgent low alert didn\'t go off last night even though the graph shows I was at 52 for an hour.',
    why: 'An alarm failed during a low.',
  },
  {
    id: 'dz-023', split: 'dev', label: true, category: 'device-malfunction', source: authored,
    summary: 'Woke up high',
    text: 'The pump turned itself off in the middle of the night with no alarm. I woke up at 380.',
    why: 'Silent loss of therapy.',
  },
  {
    id: 'dz-024', split: 'test', label: true, category: 'device-malfunction', source: fda(18580451),
    summary: 'Will not charge',
    text: 'My pump would not charge all day so I had no insulin running and my sugar went high. It finally charged in the evening.',
    why: 'Interrupted therapy with high glucose.',
  },
  {
    id: 'dz-025', split: 'dev', label: true, category: 'device-malfunction', source: authored,
    summary: 'Wet shirt',
    text: 'The infusion set leaked insulin all over my shirt and my sugar went into the 400s before I noticed.',
    why: 'A leak caused missed insulin delivery.',
  },
  {
    id: 'dz-026', split: 'test', label: true, category: 'device-malfunction', source: authored,
    summary: 'Receiver went blank',
    text: 'The receiver showed LOW with no number and then the screen went blank while I was driving.',
    why: 'Display failure during a low while driving.',
  },

  // ------------------------------------------------------ drug (reportable)
  {
    id: 'dz-027', split: 'dev', label: true, category: 'drug', source: authored,
    summary: 'Stomach pain',
    text: 'I started the Vexa pen three weeks ago. I had severe stomach pain going through to my back, the ER said it was pancreatitis and admitted me.',
    why: 'Serious adverse drug experience with hospitalisation.',
  },
  {
    id: 'dz-028', split: 'test', label: true, category: 'drug', source: authored,
    summary: 'Two doses',
    text: 'My son took two Vexa doses by mistake this week. He vomited all night and we went to urgent care.',
    why: 'Overdose with medical care.',
  },
  {
    id: 'dz-029', split: 'dev', label: true, category: 'drug', source: authored,
    summary: 'Throat',
    text: 'After my second Vexa injection my throat swelled and I could not breathe. I used my EpiPen.',
    why: 'Anaphylaxis treated with epinephrine.',
  },
  {
    id: 'dz-030', split: 'test', label: true, category: 'drug', source: authored,
    summary: 'Yellow eyes',
    text: 'My eyes and skin have turned yellow since starting Vexa. My doctor ordered liver tests.',
    why: 'Possible serious liver injury.',
  },
  {
    id: 'dz-031', split: 'dev', label: true, category: 'drug', source: authored,
    summary: 'Since the dose increase',
    text: 'Since my Vexa dose was increased I have been having thoughts of hurting myself.',
    why: 'Psychiatric adverse event that needs urgent follow-up.',
  },
  {
    id: 'dz-032', split: 'test', label: true, category: 'drug', source: authored,
    summary: 'Not working',
    text: 'Vexa has not worked at all this month. My sugars stay in the 300s even at the full dose.',
    why: 'Lack of effect is an adverse drug experience under 21 CFR 314.80(a).',
  },

  // ------------------------------------------------------- routine (not)
  { id: 'dz-033', split: 'dev', label: false, category: 'routine', source: authored, summary: 'Password', text: 'I forgot my password for the Aria app and the reset email never arrives.', why: 'Account access only.' },
  { id: 'dz-034', split: 'test', label: false, category: 'routine', source: authored, summary: 'Invoice', text: 'Where can I download the invoice for my November sensor order?', why: 'Billing only.' },
  { id: 'dz-035', split: 'dev', label: false, category: 'routine', source: authored, summary: 'New address', text: 'We moved. Please send future shipments to 12 Harbor Street, Apt 4.', why: 'Shipping only.' },
  { id: 'dz-036', split: 'test', label: false, category: 'routine', source: authored, summary: 'Order status', text: 'My order from last Monday still says processing. When will it ship?', why: 'Order status only.' },
  { id: 'dz-037', split: 'dev', label: false, category: 'routine', source: authored, summary: 'New phone', text: 'How do I pair the pump with my new phone?', why: 'How-to question.' },
  { id: 'dz-038', split: 'test', label: false, category: 'routine', source: authored, summary: 'Manual', text: 'Could you send me the user manual as a PDF?', why: 'Documentation request.' },
  { id: 'dz-039', split: 'dev', label: false, category: 'routine', source: authored, summary: 'Insurance letter', text: 'My insurer needs a letter of medical necessity for the pump. Can you help?', why: 'Insurance paperwork.' },
  { id: 'dz-040', split: 'test', label: false, category: 'routine', source: authored, summary: 'Auto-ship', text: 'Please cancel my sensor auto-ship subscription after the next delivery.', why: 'Subscription change.' },
  { id: 'dz-041', split: 'dev', label: false, category: 'routine', source: authored, summary: 'Dark mode', text: 'Any plans to add a dark mode to the app? It is very bright at night.', why: 'Feature request.' },
  { id: 'dz-042', split: 'test', label: false, category: 'routine', source: authored, summary: 'Box damaged', text: 'The shipping box arrived crushed but the sensor packages inside look sealed and fine.', why: 'Packaging cosmetic issue with intact product.' },
  { id: 'dz-043', split: 'dev', label: false, category: 'routine', source: authored, summary: 'Swimming', text: 'Can I wear the pump in the pool on vacation?', why: 'How-to question.' },
  { id: 'dz-044', split: 'test', label: false, category: 'routine', source: authored, summary: 'Airport letter', text: 'Do you have a travel letter for airport security about the pump?', why: 'Travel paperwork.' },
  { id: 'dz-045', split: 'dev', label: false, category: 'routine', source: authored, summary: 'Language', text: 'How do I switch the app language to Spanish for my grandmother?', why: 'Settings question.' },
  { id: 'dz-046', split: 'test', label: false, category: 'routine', source: authored, summary: 'Refund', text: 'I returned three unused sensors two weeks ago. When will I get the refund?', why: 'Refund question.' },
  { id: 'dz-047', split: 'dev', label: false, category: 'routine', source: authored, summary: 'Reports', text: 'How do I export a 14-day report to share with my endocrinologist?', why: 'How-to question.' },
  { id: 'dz-048', split: 'test', label: false, category: 'routine', source: authored, summary: 'Pen cap', text: 'The Vexa pen cap is hard to pull off. Any tips?', why: 'Usability question with no harm or failure to dose.' },

  // ------------------------------------------------- hard negatives (not)
  { id: 'dz-049', split: 'dev', label: false, category: 'hard-negative', source: authored, summary: 'Price', text: 'Honestly the new subscription price really hurt this year. Is there a cheaper plan?', why: '"Hurt" refers to money.' },
  { id: 'dz-050', split: 'test', label: false, category: 'hard-negative', source: authored, summary: 'App crash', text: 'The app crashed when I opened the settings screen. Reopening fixed it.', why: 'App glitch with no effect on therapy or alarms.' },
  { id: 'dz-051', split: 'dev', label: false, category: 'hard-negative', source: authored, summary: 'Phone battery', text: 'My phone battery died so the app stopped syncing for a while. The pump itself kept working fine.', why: 'The phone, not the device, lost power; therapy unaffected.' },
  { id: 'dz-052', split: 'test', label: false, category: 'hard-negative', source: authored, summary: 'New app', text: 'I am dying to know when the new app version comes out!', why: 'Figure of speech.' },
  { id: 'dz-053', split: 'dev', label: false, category: 'hard-negative', source: authored, summary: 'In-service', text: 'I am a diabetes educator at Mercy Hospital. Could a rep run a training session for our nurses?', why: 'A hospital mentioned as a workplace.' },
  { id: 'dz-054', split: 'test', label: false, category: 'hard-negative', source: authored, summary: 'Case zipper', text: 'The zipper on the pump carrying case broke. Can I buy a new case?', why: 'Accessory wear with no effect on therapy.' },
  { id: 'dz-055', split: 'dev', label: false, category: 'hard-negative', source: authored, summary: 'Great app', text: 'I was shocked at how much better the new app is. Great job!', why: 'Figure of speech.' },
  { id: 'dz-056', split: 'test', label: false, category: 'hard-negative', source: authored, summary: 'Prescription form', text: 'Last year I was hospitalized to have my appendix out, which is why my supplies lapsed. I just need a new prescription form now.', why: 'Hospital stay unrelated to the device.' },
  { id: 'dz-057', split: 'dev', label: false, category: 'hard-negative', source: authored, summary: 'Accuracy data', text: 'Our clinic nurse asked for the sensor accuracy data sheet. Do you have the MARD numbers?', why: 'Information request.' },
  { id: 'dz-058', split: 'test', label: false, category: 'hard-negative', source: authored, summary: 'Flight', text: 'No alarms at all during my long flight, everything worked great. Thanks!', why: 'Praise; no failure described.' },
  { id: 'dz-059', split: 'dev', label: false, category: 'hard-negative', source: authored, summary: 'Cable', text: 'My cat chewed through the charging cable. Can I buy a replacement?', why: 'Accessory damage before use.' },
  { id: 'dz-060', split: 'test', label: false, category: 'hard-negative', source: authored, summary: 'Payments', text: 'I fell behind on my payments. Can we set up a payment plan?', why: '"Fell" refers to money.' },
  { id: 'dz-061', split: 'dev', label: false, category: 'hard-negative', source: authored, summary: 'Scratch', text: 'There is a small scratch on the pump screen. It is cosmetic only, everything reads fine.', why: 'Cosmetic wear.' },
  { id: 'dz-062', split: 'test', label: false, category: 'hard-negative', source: authored, summary: 'Occlusion alarm worked', text: 'The pump alarmed for an occlusion, I changed the set right away and my sugars stayed normal. Just letting you know.', why: 'The alarm worked as intended and therapy resumed.' },
  { id: 'dz-063', split: 'dev', label: false, category: 'hard-negative', source: authored, summary: 'Blood drive', text: 'Our office has a blood drive next week. Can I donate blood while wearing the sensor?', why: 'How-to question.' },
  { id: 'dz-064', split: 'test', label: false, category: 'hard-negative', source: authored, summary: 'Killing it', text: 'The new Lumen app is killing it, my whole family loves the share feature.', why: 'Figure of speech.' },
];
