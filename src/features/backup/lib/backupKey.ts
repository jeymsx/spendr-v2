/**
 * meta: when a backup file was last saved on this device - for the reminder
 * in the bell when it is two weeks old (features/notifications/lib/notifications.ts).
 *
 * Its own module so the bell, which runs on every launch, can read it without
 * loading the whole backup writer (features/backup/lib/backup.ts re-exports it).
 */
export const LAST_BACKUP_KEY = 'lastBackup'
