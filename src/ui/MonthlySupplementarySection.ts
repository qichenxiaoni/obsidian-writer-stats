import type { App } from "obsidian";
import type { MonthlyWritingSummary } from "../core/MonthlyStatsService";
import type { FileRankingService, FileRankingSort } from "../core/FileRankingService";
import type { FileWritingDetailService } from "../core/FileWritingDetailService";
import type { WritingTimeAnalysisService } from "../core/WritingTimeAnalysisService";
import { renderWritingTimeSection } from "./WritingTimeSection";
import { renderFileRankingSection } from "./FileRankingSection";
import { renderFolderStatsSection } from "./FolderStatsSection";
import { FileWritingDetailModal } from "./FileWritingDetailModal";

export interface MonthlySupplementaryOptions {
    app: App;
    writingTimeAnalysisService: Pick<WritingTimeAnalysisService, "getSummary">;
    fileRankingService: Pick<FileRankingService, "getRanking">;
    fileWritingDetailService: FileWritingDetailService;
    folderPath: string;
    folderSort: FileRankingSort;
    rankingSort: FileRankingSort;
    onFolderPathChange: (path: string) => void;
    onFolderSortChange: (sort: FileRankingSort) => void;
    onRankingSortChange: (sort: FileRankingSort) => void;
}

/**
 * 月度主统计下方的附属区域。
 *
 * 月度控制器通过 isCurrent 管理请求失效；
 * 这里不重复创建请求版本号。
 *
 * 写作时间与排行榜分别加载，互不影响。
 */

export function renderMonthlySupplementaryContent (
    container: HTMLElement,
    summary: MonthlyWritingSummary,
    isCurrent: () => boolean,
    options: MonthlySupplementaryOptions
): void {
    // 写作时间分析

    const timeHost = container.createDiv({
        cls: "writer-stats-dashboard__writing-time-host",
        text: "正在加载写作时间分析...."
    });

    void options.writingTimeAnalysisService.getSummary(
        summary.startDate,
        summary.endDate
    ).then(result => {
        if (!isCurrent() || !timeHost.isConnected) {
            return;
        }

        timeHost.empty();

        renderWritingTimeSection(
            timeHost,
            result
        );
    }).catch(error => {
        if (!isCurrent() || !timeHost.isConnected) {
            return;
        }

        console.error(
            "[Writer Stats] 写作时间分析加载失败",
            error
        );

        timeHost.setText(
            "写作时间分析加载失败，请切换月份重试"
        );
    });

    // 文件夹统计与文件写作排行榜
    const rankingHost = container.createDiv({
        cls: "writer-stats-dashboard__ranking-host"
    });

    rankingHost.createDiv({
        cls: "writer-stats-dashboard__history-loading",
        text: "正在加载文件夹统计文件排行榜"
    });

    // 文件夹与文件排行榜共用一次查询及其结果
    void options.fileRankingService.getRanking(
        summary.startDate,
        summary.endDate
    ).then(ranking => {
        if (!isCurrent() || !rankingHost.isConnected) {
            return;
        }

        rankingHost.empty();

        const folderHost = rankingHost.createDiv({
            cls: "writer-stats-dashboard__folders-host"
        });

        const filesHost = rankingHost.createDiv({
            cls: "writer-stats-dashboard__files-host"
        });

        // 组件内部维护当前状态，通过回调同步给主视图，供刷新后恢复
        let folderPath = options.folderPath;
        let folderSort = options.folderSort;

        const drawFolders = (): void => {
            if (!isCurrent() || !folderHost.isConnected) {
                return;
            }

            folderHost.empty();

            renderFolderStatsSection(
                folderHost,
                ranking,
                folderPath,
                folderSort,
                path => {
                    folderPath = path;
                    options.onFolderPathChange(path);
                    drawFolders();
                },
                sort => {
                    folderSort = sort;
                    options.onFolderSortChange(sort);
                    drawFolders();
                }
            );
        };

        // 首次渲染文件夹统计
        drawFolders();

        // 文件排行榜继续复用当前当前月的数据
        renderFileRankingSection(
            filesHost,
            options.app,
            ranking,
            options.rankingSort,
            options.onRankingSortChange,
            filePath => {
                if (!isCurrent() || !filesHost.isConnected) {
                    return;
                }

                new FileWritingDetailModal(
                    options.app,
                    options.fileWritingDetailService,
                    filePath,
                    ranking.startDate,
                    ranking.endDate
                ).open();
            }
        );
    }).catch(error => {
        if (!isCurrent() || !rankingHost.isConnected) {
            return;
        }

        console.error(
            "[Writer Stats] 文件夹/排行榜加载失败",
            error
        );

        rankingHost.empty();

        rankingHost.createDiv({
            cls: "writer-stats-dashboard__history-error",
            text: 
                "文件夹统计与文件排行榜加载失败。" +
                "请切换月份重试"
        });
    });
}