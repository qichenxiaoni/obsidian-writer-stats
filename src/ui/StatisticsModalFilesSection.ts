import type { DailyFileActivity } from "../domain/DailyFileActivity";
import { formatSigned } from "./StatsPresentation";

export interface StatisticsModalFilesOptions {
    hasActiveFile: boolean;
    currentActivity: DailyFileActivity | undefined;
    activities: readonly DailyFileActivity[];
    resolveOpenFile: (filePath: string) => (() => void) | undefined;
}

// 渲染当前文件与今日文件；查询、排序和打开文件由调用方负责
export function renderStatisticsModalFilesSection(
    container: HTMLElement,
    options: StatisticsModalFilesOptions
): void {
    const { hasActiveFile, currentActivity, activities, resolveOpenFile } = options;

    if (hasActiveFile) {
        const currentSection = createSection(container, "当前文件");

        if (currentActivity) {
            const list = currentSection.createDiv({
                cls: "writer-stats-modal__files"
            });

            renderActivityRow(list, currentActivity, true, resolveOpenFile);
        } else {
            currentSection.createDiv({
                cls: "writer-stats-modal__empty writer-stats-modal__empty--compact",
                text: "当前文件今天暂无写作活动"
            });
        }
    }

    const section = createSection(container,"今日文件");

    if (activities.length === 0) {
        section.createDiv({
            cls: "writer-stats-modal__empty",
            text: "今天还没有记录到写作活动"
        });

        return;
    }

    const list = section.createDiv({
        cls: "writer-stats-modal__files"
    });

    for (const activity of activities) {
        renderActivityRow(list, activity, false, resolveOpenFile);
    }
}

function createSection(
    container: HTMLElement,
    title: string
): HTMLElement {
    const section = container.createDiv({
        cls: "writer-stats-modal__section"
    });

    section.createEl("h3", { text: title });
    
    return section;
}

function renderActivityRow(
    container: HTMLElement,
    activity: DailyFileActivity,
    isCurrentFile: boolean,
    resolveOpenFile: StatisticsModalFilesOptions["resolveOpenFile"]
): void {
    const row = container.createDiv({
        cls: "writer-stats-modal__file"
    });

    if (isCurrentFile) {
        row.addClass("writer-stats-modal__file-current");
    }

    const main = row.createDiv({
        cls: "writer-stats-modal__file-main"
    });

    const openFile = resolveOpenFile(activity.filePath);

    if (openFile) {
        const name = main.createEl("button", {
            cls: "writer-stats-modal__file-name writer-stats-modal__file-link",
            text: activity.filePath
        });

        name.addEventListener("click", openFile);
    } else {
        const nameRow = main.createDiv({
            cls: "writer-stats-modal__file-name-row"
        });

        nameRow.createSpan({
            cls: "writer-stats-modal__file-name",
            text: activity.filePath
        });

        nameRow.createSpan({
            cls: "writer-stats-modal__file-missing",
            text: "已删除"
        });
    }

    const stats = row.createDiv({
        cls: "writer-stats-modal__file-stats"
    });

    createSmallStat(stats,"新增", `+${activity.added.total}`);
    createSmallStat(
        stats,
        "删除",
        activity.deleted.total > 0 ? `-${activity.deleted.total}` : "0"
    );
    createSmallStat(stats,"净增长",formatSigned(activity.net.total));
}

function createSmallStat(
    container: HTMLElement,
    label: string,
    value: string
): void {
    const item = container.createDiv({
        cls: "writer-stats-modal__file-stat"
    });

    item.createSpan({
        cls: "writer-stats-modal__file-stat-label",
        text: label
    });

    item.createSpan({
        cls: "writer-stats-modal__file-stat-value",
        text: value
    });
}