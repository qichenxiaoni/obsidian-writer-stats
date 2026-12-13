
import { DailyStatsService } from "../src/core/DailyStatsService";
import { createEmptyCount } from "../src/core/CountMath";
import type { DailyFileActivity } from "../src/domain/DailyFileActivity";
import { JsonStatsRepository } from "../src/persistence/JsonStatsRepository";
import { MemoryPluginDataStore } from "../src/persistence/MemoryPluginDataStore";
import { MemoryStatsRepository } from "../src/persistence/MemoryStatsRepository";

const date = "2026-12-10";
const oldPath = "Old.md";
const newPath = "New.md";

function counts(total: number) {
    return { ...createEmptyCount(), chinese: total, total };
}

function time(hour: number, ms: number) {
    return {
        activeMs: ms,
        hourlyMs: Array.from({ length: 24 }, (_, i) => i === hour ? ms : 0)
    };
}

function activity(
    filePath: string,
    added: number,
    deleted: number,
    timeValue?: DailyFileActivity["time"]
): DailyFileActivity {
    return {
        date, filePath,
        start: counts(100),
        added: counts(added),
        deleted: counts(deleted),
        net: counts(added - deleted),
        ...(timeValue ? { time: timeValue } : {})
    };
}

const repositories = [
    { name: "JsonStatsRepository", create: () => new JsonStatsRepository(new MemoryPluginDataStore()) },
    { name: "MemoryStatsRepository", create: () => new MemoryStatsRepository() }
];

for (const { name, create } of repositories) {
    describe(`${name} 重命名历史完整性`, () => {
        test("目标路径存在已删除文件历史时合并字数与时长，保留其他日期", async () => {
            const repository = create();
            await repository.saveActivity(activity(newPath, 30, 5, time(9, 2000)));
            await repository.removeSnapshot(newPath);
            await repository.saveActivity({ ...activity(newPath, 7, 0), date: "2026-12-09" });
            await repository.saveSnapshot({ path: oldPath, modifiedAt: 1234, counts: counts(90) });
            await repository.saveActivity(activity(oldPath, 10, 20, time(10, 3000)));
            await repository.saveActivity({ ...activity(oldPath, 4, 1), date: "2026-12-08" });
            const stats = new DailyStatsService(repository);
            const before = await stats.getSummary(date);

            await repository.renameFile(oldPath, newPath);

            const merged = await repository.getActivity(date, newPath);
            expect(merged?.added).toEqual(counts(40));
            expect(merged?.deleted).toEqual(counts(25));
            expect(merged?.net).toEqual(counts(15));
            expect(merged?.time?.activeMs).toBe(5000);
            expect(merged?.time?.hourlyMs).toEqual(Array.from({ length: 24 }, (_, i) => i === 9 ? 2000 : i === 10 ? 3000 : 0));
            expect(await repository.getActivity(date, oldPath)).toBeUndefined();
            expect(await repository.getActivitiesForDate(date)).toHaveLength(1);
            expect(await repository.getActivity("2026-12-09", newPath)).toEqual({ ...activity(newPath, 7, 0), date: "2026-12-09" });
            expect(await repository.getActivity("2026-12-08", newPath)).toEqual({ ...activity(newPath, 4, 1), date: "2026-12-08" });
            expect(await repository.getSnapshot(oldPath)).toBeUndefined();
            expect(await repository.getSnapshot(newPath)).toEqual({ path: newPath, modifiedAt: 1234, counts: counts(90) });
            const after = await stats.getSummary(date);
            expect(after.added).toEqual(before.added);
            expect(after.deleted).toEqual(before.deleted);
            expect(after.net).toEqual(before.net);
            expect(after.activeFiles).toBe(1);
        });

        test("仅目标历史含时长时保留时长", async () => {
            const repository = create();
            await repository.saveActivity(activity(newPath, 10, 0, time(8, 1000)));
            await repository.saveActivity(activity(oldPath, 5, 0));
            await repository.renameFile(oldPath, newPath);
            expect((await repository.getActivity(date, newPath))?.time).toEqual(time(8, 1000));
        });

        test("仅源历史含时长时保留时长", async () => {
            const repository = create();
            await repository.saveActivity(activity(newPath, 10, 0));
            await repository.saveActivity(activity(oldPath, 5, 0, time(8, 1000)));
            await repository.renameFile(oldPath, newPath);
            expect((await repository.getActivity(date, newPath))?.time).toEqual(time(8, 1000));
        });

        test("双方无时长时不凭空生成时长，并保留源基线", async () => {
            const repository = create();
            await repository.saveActivity({ ...activity(newPath, 1, 3), start: counts(20) });
            await repository.saveActivity(activity(oldPath, 2, 5));
            await repository.renameFile(oldPath, newPath);
            const merged = await repository.getActivity(date, newPath);
            expect(merged).toEqual(activity(newPath, 3, 8));
            expect(merged).not.toHaveProperty("time");
        });

        test("相同路径重命名不重复累计历史", async () => {
            const repository = create();
            const original = activity(oldPath, 10, 5, time(9, 1000));
            await repository.saveActivity(original);
            await repository.renameFile(oldPath, oldPath);
            expect(await repository.getActivity(date, oldPath)).toEqual(original);
        });
    });
}
