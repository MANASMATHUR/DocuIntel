/**
 * Grounded Statutory Corpus for the Digital Personal Data Protection Act, 2023 (India)
 * [Act No. 22 of 2023]
 * 
 * Used for deterministic citation verification to prevent legal hallucinations.
 */

export interface DPDPAStatute {
  section: string;
  title: string;
  chapter: string;
  statutorySummary: string;
  mandatoryRequirements: string[];
  remediationTemplate: string;
}

export const DPDPA_STATUTORY_CORPUS: Record<string, DPDPAStatute> = {
  'SECTION_5_1_NOTICE': {
    section: 'Section 5(1)',
    title: 'Notice for seeking consent',
    chapter: 'Chapter II: Obligations of Data Fiduciary',
    statutorySummary: 'A Data Fiduciary must give an itemised notice containing the personal data to be processed, the specified purpose, how the Data Principal may withdraw consent, and grievance redressal mechanisms before or at the time of seeking consent.',
    mandatoryRequirements: [
      'Itemised description of personal data collected',
      'Clear specified purpose of processing',
      'Explanation of how to withdraw consent',
      'Contact details of Data Protection Officer or grievance contact',
      'Manner of making a complaint to the Data Protection Board of India'
    ],
    remediationTemplate: 'Update Privacy Notice to provide an itemised breakdown of personal data collected, specify precise processing purposes, detail consent withdrawal steps, and publish official DPO contact details with explicit reference to the Data Protection Board of India.'
  },
  'SECTION_6_CONSENT': {
    section: 'Section 6',
    title: 'Consent Architecture',
    chapter: 'Chapter II: Obligations of Data Fiduciary',
    statutorySummary: 'Consent of the Data Principal must be free, specific, informed, unconditional, and unambiguous with clear affirmative action, limited to necessary personal data for specified purpose.',
    mandatoryRequirements: [
      'Consent must be unbundled and granular',
      'No conditional access to service on unnecessary personal data',
      'Available in English or any 8th Schedule Indian language',
      'Withdrawal mechanism must be as easy as giving consent'
    ],
    remediationTemplate: 'Unbundle consent checkboxes from standard Terms of Service and ensure core product features do not condition access on optional marketing telemetry.'
  },
  'SECTION_8_7_ERASURE': {
    section: 'Section 8(7)',
    title: 'Data Erasure & Storage Limitation',
    chapter: 'Chapter II: Obligations of Data Fiduciary',
    statutorySummary: 'A Data Fiduciary shall erase personal data upon fulfillment of the specified purpose or when the Data Principal withdraws consent, unless retention is necessary for compliance with any law.',
    mandatoryRequirements: [
      'Automated or documented retention schedules',
      'Mandatory purging of telemetry and user logs once purpose completes',
      'Erasure across third-party subprocessors'
    ],
    remediationTemplate: 'Institute a definitive data retention schedule and document automated deletion protocols for inactive accounts and telemetry logs to comply with Section 8(7).'
  },
  'SECTION_8_5_SAFEGUARDS': {
    section: 'Section 8(5)',
    title: 'Reasonable Security Safeguards',
    chapter: 'Chapter II: Obligations of Data Fiduciary',
    statutorySummary: 'A Data Fiduciary must protect personal data in its possession or control by taking reasonable security safeguards to prevent personal data breach.',
    mandatoryRequirements: [
      'Encryption in transit and at rest',
      'Role-based access controls and audit logging',
      'Subprocessor security auditing'
    ],
    remediationTemplate: 'Implement role-based access control (RBAC), end-to-end encryption for stored telemetry, and mandatory contractual security audits for cloud subprocessors.'
  },
  'SECTION_9_CHILD_DATA': {
    section: 'Section 9',
    title: 'Processing of Personal Data of Children',
    chapter: 'Chapter II: Obligations of Data Fiduciary',
    statutorySummary: 'Before processing any personal data of a child (under 18 years), verifiable consent of parent/guardian is mandatory. Strict prohibition on tracking, behavioral monitoring, or targeted advertising directed at children.',
    mandatoryRequirements: [
      'Verifiable parental consent prior to processing',
      'Absolute prohibition on behavioral tracking or telemetry targeting minors',
      'Prohibition on any processing that causes detrimental effect on child well-being'
    ],
    remediationTemplate: 'If serving users under 18 years, integrate a verifiable parental consent mechanism and disable all behavioral telemetry, targeted ad scripts, and third-party trackers for minor accounts.'
  },
  'SECTION_11_ACCESS': {
    section: 'Section 11',
    title: 'Right to Access Information about Personal Data',
    chapter: 'Chapter III: Rights and Duties of Data Principal',
    statutorySummary: 'The Data Principal has the right to obtain a summary of personal data being processed, identities of all other Data Fiduciaries and Data Processors with whom data has been shared, and any other prescribed information.',
    mandatoryRequirements: [
      'Provide downloadable summary of personal data',
      'Disclose exact list of third-party processors shared with'
    ],
    remediationTemplate: 'Implement automated DSR portal allowing Data Principals to request and download a portable summary of personal data and subprocessor sharing history within 30 days.'
  },
  'SECTION_12_CORRECTION_ERASURE': {
    section: 'Section 12',
    title: 'Right to Correction and Erasure of Personal Data',
    chapter: 'Chapter III: Rights and Duties of Data Principal',
    statutorySummary: 'The Data Principal has the right to correction of inaccurate data, completion of incomplete data, updating of out-of-date data, and erasure of personal data that is no longer necessary.',
    mandatoryRequirements: [
      'Provide mechanism for rectifying erroneous records',
      'Process erasure requests subject to statutory retention obligations'
    ],
    remediationTemplate: 'Provide clear self-serve or audited operational workflows for identity-verified Data Principals to request corrections and permanent record deletions.'
  },
  'SECTION_13_GRIEVANCE': {
    section: 'Section 13',
    title: 'Right of Grievance Redressal',
    chapter: 'Chapter III: Rights and Duties of Data Principal',
    statutorySummary: 'The Data Principal has the right to readily available grievance redressal provided by the Data Fiduciary before approaching the Data Protection Board of India.',
    mandatoryRequirements: [
      'Designate and publicly list Grievance Officer',
      'Acknowledge and resolve complaints within statutory prescribed timelines'
    ],
    remediationTemplate: 'Designate a Grievance Officer with published email, contact address, and clear escalation timelines in the Privacy Notice.'
  },
  'SECTION_14_NOMINATION': {
    section: 'Section 14',
    title: 'Right to Nominate',
    chapter: 'Chapter III: Rights and Duties of Data Principal',
    statutorySummary: 'The Data Principal has the right to nominate any other individual to exercise their rights in the event of death or incapacity.',
    mandatoryRequirements: [
      'Provide mechanism to designate nominee and upload supporting identity'
    ],
    remediationTemplate: 'Enable Data Principals to register a designated nominee in their account security settings.'
  }
};
