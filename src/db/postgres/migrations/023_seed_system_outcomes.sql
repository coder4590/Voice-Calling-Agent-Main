INSERT INTO outcome_definitions (
  organization_id,
  key,
  name,
  description,
  category,
  is_system
)
VALUES
  (
    NULL,
    'completed',
    'Completed',
    'The call completed successfully.',
    'generic',
    TRUE
  ),
  (
    NULL,
    'failed',
    'Failed',
    'The call failed during execution.',
    'generic',
    TRUE
  ),
  (
    NULL,
    'abandoned',
    'Abandoned',
    'The caller abandoned the interaction.',
    'generic',
    TRUE
  ),
  (
    NULL,
    'transferred',
    'Transferred',
    'The call was transferred.',
    'generic',
    TRUE
  ),
  (
    NULL,
    'voicemail',
    'Voicemail',
    'The interaction ended in voicemail.',
    'generic',
    TRUE
  ),
  (
    NULL,
    'unresolved',
    'Unresolved',
    'The interaction ended without a resolved business result.',
    'generic',
    TRUE
  ),
  (
    NULL,
    'order_completed',
    'Order Completed',
    'A restaurant order was successfully created.',
    'business',
    TRUE
  ),
  (
    NULL,
    'order_updated',
    'Order Updated',
    'An existing restaurant order was updated.',
    'business',
    TRUE
  )
ON CONFLICT DO NOTHING;
