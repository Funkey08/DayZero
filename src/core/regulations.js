// Regulation text quoted inside the app. Every quote is checked word for word
// against the eCFR copies in docs/regulations by test/regulations.test.js, so
// the panel never paraphrases the law it relies on.

export const REGULATIONS = {
  becomeAware: {
    section: '803.3',
    cite: '21 CFR 803.3',
    title: 'Become aware',
    quote:
      'If you are a manufacturer, you are considered to have become aware of an event when any of your employees becomes aware of a reportable event that is required to be reported within 30 calendar days',
  },
  reportableEvent: {
    section: '803.3',
    cite: '21 CFR 803.3',
    title: 'MDR reportable event',
    quote:
      'An event that manufacturers or importers become aware of that reasonably suggests that one of their marketed devices: (i) May have caused or contributed to a death or serious injury, or (ii) Has malfunctioned and that the device or a similar device marketed by the manufacturer or importer would be likely to cause or contribute to a death or serious injury if the malfunction were to recur.',
  },
  seriousInjury: {
    section: '803.3',
    cite: '21 CFR 803.3',
    title: 'Serious injury',
    quote:
      'Serious injury means an injury or illness that: (1) Is life-threatening, (2) Results in permanent impairment of a body function or permanent damage to a body structure, or (3) Necessitates medical or surgical intervention to preclude permanent impairment of a body function or permanent damage to a body structure.',
  },
  malfunction: {
    section: '803.3',
    cite: '21 CFR 803.3',
    title: 'Malfunction',
    quote:
      'Malfunction means the failure of a device to meet its performance specifications or otherwise perform as intended.',
  },
  causedOrContributed: {
    section: '803.3',
    cite: '21 CFR 803.3',
    title: 'Caused or contributed',
    quote:
      'Caused or contributed means that a death or serious injury was or may have been attributed to a medical device, or that a medical device was or may have been a factor in a death or serious injury, including events occurring as a result of: (1) Failure, (2) Malfunction, (3) Improper or inadequate design, (4) Manufacture, (5) Labeling, or (6) User error.',
  },
  adverseDrugExperience: {
    section: '314.80',
    cite: '21 CFR 314.80(a)',
    title: 'Adverse drug experience',
    quote:
      'Any adverse event associated with the use of a drug in humans, whether or not considered drug related, including the following: An adverse event occurring in the course of the use of a drug product in professional practice; an adverse event occurring from drug overdose whether accidental or intentional; an adverse event occurring from drug abuse; an adverse event occurring from drug withdrawal; and any failure of expected pharmacological action.',
  },
  workDay: {
    section: '803.3',
    cite: '21 CFR 803.3',
    title: 'Work day',
    quote: 'Work day means Monday through Friday, except Federal holidays.',
  },
  decisionRecord: {
    section: '803.20',
    cite: '21 CFR 803.20(c)(2)',
    title: 'Keep the basis for a "not reportable" decision',
    quote:
      'You must keep in your MDR event files (described in § 803.18) the information that the qualified person used to determine whether or not a device-related event was reportable.',
  },
  qualifiedPersons: {
    section: '803.20',
    cite: '21 CFR 803.20(c)(2)',
    title: 'Who may make the medical judgment',
    quote: 'Persons qualified to make a medical judgment include physicians, nurses, risk managers, and biomedical engineers.',
  },
  complaintRecord: {
    section: '820.35',
    cite: '21 CFR 820.35(a)',
    title: 'Complaint record contents',
    quote:
      'For complaints that must be reported to FDA under part 803 of this chapter, complaints that a manufacturer determines must be investigated, and complaints that the manufacturer investigated regardless of those requirements, the manufacturer must record the following information:',
  },
  seriousDrugExperience: {
    section: '314.80',
    cite: '21 CFR 314.80(a)',
    title: 'Serious adverse drug experience',
    quote:
      'Any adverse drug experience occurring at any dose that results in any of the following outcomes: Death, a life-threatening adverse drug experience, inpatient hospitalization or prolongation of existing hospitalization, a persistent or significant disability/incapacity, or a congenital anomaly/birth defect.',
  },
  unexpectedDrugExperience: {
    section: '314.80',
    cite: '21 CFR 314.80(a)',
    title: 'Unexpected adverse drug experience',
    quote: 'Any adverse drug experience that is not listed in the current labeling for the drug product.',
  },
};

// The seven items 21 CFR 820.35(a) requires in a complaint record.
export const COMPLAINT_FIELDS = [
  { key: 'deviceName', label: 'Name of the device', cite: '820.35(a)(1)' },
  { key: 'dateReceived', label: 'Date the complaint was received', cite: '820.35(a)(2)' },
  { key: 'deviceIdentifier', label: 'UDI or UPC, and any other device identification', cite: '820.35(a)(3)' },
  { key: 'complainant', label: 'Name, address, and phone number of the complainant', cite: '820.35(a)(4)' },
  { key: 'nature', label: 'Nature and details of the complaint', cite: '820.35(a)(5)' },
  { key: 'correctiveAction', label: 'Any correction or corrective action taken', cite: '820.35(a)(6)' },
  { key: 'reply', label: 'Any reply to the complainant', cite: '820.35(a)(7)' },
];
