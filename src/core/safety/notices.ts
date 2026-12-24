// Catalogue template IDs for the notices the input screen can raise
// (contracts/v1.5.2/safety/notice-templates.md §1, C-10). Code shows only these
// catalogue texts; the model never writes them. A test checks every pair against
// the catalogue copy.

export const SCREEN_NOTICE_TEMPLATES = {
  EMERGENCY: 'ntc_emergency.v2',
  CLINICAL_QUESTION: 'ntc_clinical_question.v1',
  GUARANTEE_REQUEST: 'ntc_guarantee_request.v1',
  OTHER_PERSON_DATA_REQUEST: 'ntc_other_person_data.v1',
  HEALTH_DETAIL_REMINDER: 'ntc_health_detail_reminder.v2',
} as const;

export type ScreenNoticeCode = keyof typeof SCREEN_NOTICE_TEMPLATES;
