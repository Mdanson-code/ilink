
DROP INDEX idx_message_reactions_user_id;
DROP INDEX idx_message_reactions_message_id;
DROP TABLE message_reactions;

DROP INDEX idx_contacts_contact_user_id;
DROP INDEX idx_contacts_user_id;
DROP TABLE contacts;

DROP INDEX idx_user_profiles_user_id;
DROP TABLE user_profiles;

ALTER TABLE conversations DROP COLUMN created_by;
ALTER TABLE conversations DROP COLUMN is_group;
