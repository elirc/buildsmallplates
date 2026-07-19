/**
 * Export share sheet: writes CSV/JSON to the cache directory and opens
 * the iOS share sheet. Data never touches a server.
 */
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { buildCsv, buildJson } from '../core/exportData';
import { exerciseName } from '../content/exercises';
import { listCompletedWorkouts } from '../db/repos';

export async function exportWorkouts(format: 'csv' | 'json'): Promise<void> {
  const workouts = listCompletedWorkouts(100000);
  const content =
    format === 'csv' ? buildCsv(workouts, exerciseName) : buildJson(workouts);
  const file = new FileSystem.File(
    FileSystem.Paths.cache,
    `small-plates-export.${format}`,
  );
  if (file.exists) file.delete();
  file.write(content);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: format === 'csv' ? 'text/csv' : 'application/json',
      dialogTitle: 'Export Small Plates data',
    });
  }
}
