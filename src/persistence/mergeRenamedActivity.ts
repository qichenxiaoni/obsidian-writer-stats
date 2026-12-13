import { addCounts } from "../core/CountMath";
import type { DailyFileActivity } from "../domain/DailyFileActivity";

export function mergeRenamedActivity(
    source: DailyFileActivity,
    newPath: string,
    target?: DailyFileActivity
): DailyFileActivity {
    const renamed = { ...source, filePath: newPath };

    if (!target) return renamed;

    const time = source.time || target.time
        ? {
            activeMs: (source.time?.activeMs ?? 0) + (target.time?.activeMs ?? 0),
            hourlyMs: Array.from({ length: 24 }, (_, hour) =>
                (source.time?.hourlyMs[hour] ?? 0) +
                (target.time?.hourlyMs[hour] ?? 0)
            )
        }
        : undefined;

    return {
        ...renamed,
        added: addCounts(source.added, target.added),
        deleted: addCounts(source.deleted, target.deleted),
        net: addCounts(source.net, target.net),
        ...(time ? { time } : {})
    };
}