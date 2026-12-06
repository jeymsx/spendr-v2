/**
 * meta: when a backup file was last saved on this device - for the reminder
 * in the bell when it is two weeks old (lib/notifications.js).
 *
 * Its own module so the bell, which runs on every launch, can read it without
 * loading the whole backup writer (lib/backup.js re-exports it).
 */
export const LAST_BACKUP_KEY = 'lastBackup'
